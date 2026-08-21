"""Discount & Grace Period Engine — triple-gated logic with audit trail."""
import uuid
from datetime import datetime


def evaluate_discount(segment, subscriber, subscription, merchant, risk_score):
    decision = {
        "id": str(uuid.uuid4()), "subscriber_id": subscriber["id"],
        "subscription_id": subscription["id"],
        "discount_pct": 0, "grace_days": 0, "approved": False,
        "reasoning": [], "factors": {}, "created_at": datetime.now().isoformat(),
    }

    if not segment.get("discountEligible"):
        decision["reasoning"].append(f'Segment "{segment["label"]}" not discount-eligible.')
        return decision

    risk_threshold = (merchant or {}).get("discount_risk_threshold", 70)
    score = (risk_score or {}).get("score", 0)
    if score < risk_threshold:
        decision["reasoning"].append(f"Risk {score} < threshold {risk_threshold}. No discount.")
        decision["factors"]["risk_gate"] = {"score": score, "threshold": risk_threshold, "passed": False}
        return decision
    decision["factors"]["risk_gate"] = {"score": score, "threshold": risk_threshold, "passed": True}
    decision["reasoning"].append(f"Risk {score} ≥ {risk_threshold} ✓")

    ltv_threshold = (merchant or {}).get("discount_ltv_threshold", 5000)
    ltv = subscriber.get("ltv", 0)
    if ltv < ltv_threshold:
        decision["reasoning"].append(f"LTV ₹{ltv:.0f} < ₹{ltv_threshold}. No discount.")
        decision["factors"]["ltv_gate"] = {"ltv": ltv, "threshold": ltv_threshold, "passed": False}
        return decision
    decision["factors"]["ltv_gate"] = {"ltv": ltv, "threshold": ltv_threshold, "passed": True}
    decision["reasoning"].append(f"LTV ₹{ltv:.0f} ≥ ₹{ltv_threshold} ✓")

    max_disc = (merchant or {}).get("max_discount_pct", 15)
    max_grace = (merchant or {}).get("max_grace_period_days", 7)
    stage = segment.get("failureStage", 1)

    if stage >= 4:
        disc, grace = max_disc, max_grace
        decision["reasoning"].append(f"{stage} failures — max discount {max_disc}% + {max_grace}d grace")
    elif stage == 3:
        disc, grace = round(max_disc * 0.6), min(max_grace, 5)
        decision["reasoning"].append(f"3rd failure — moderate {disc}% + {grace}d grace")
    else:
        disc, grace = 0, min(max_grace, 3)
        decision["reasoning"].append(f"2nd failure — grace period only ({grace}d)")

    if subscriber.get("engagement_score", 50) < 30 and disc > 0:
        disc = min(max_disc, disc + 5)
        decision["reasoning"].append(f"Low engagement — bumped to {disc}%")

    monthly = subscription["plan_amount"]
    remaining = max(1, 12 - subscription.get("current_cycle", 1))
    cust_value = monthly * remaining
    disc_cost = monthly * (disc / 100)
    if disc_cost > cust_value * 0.1:
        disc = round((cust_value * 0.1 / monthly) * 100)
        decision["reasoning"].append(f"Cost-benefit cap → {disc}%")

    decision["discount_pct"] = disc
    decision["grace_days"] = grace
    decision["approved"] = disc > 0 or grace > 0
    decision["factors"]["calc"] = {"discount": disc, "grace": grace, "monthly": monthly,
                                    "remaining_months": remaining, "cost": disc_cost, "value": cust_value}
    if decision["approved"]:
        decision["reasoning"].append(f"✅ APPROVED: {disc}% + {grace}d grace. Cost ₹{disc_cost:.0f} vs value ₹{cust_value:.0f}")
    return decision
