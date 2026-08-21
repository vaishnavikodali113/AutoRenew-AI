"""
Churn Prediction Scoring Engine (Tier 1 — Rule-based)

Produces a 0-100 risk score per subscriber per upcoming renewal.
Each factor contributes a weighted score component.
"""
import uuid
from datetime import datetime

WEIGHTS = {
    "card_expiry": 0.30,
    "historical_declines": 0.25,
    "engagement": 0.20,
    "tenure": 0.10,
    "amount_risk": 0.10,
    "bank_health": 0.05,
}

RISKY_BANKS = {"Yes Bank", "Punjab National Bank"}


def score_subscriber(subscriber: dict, card: dict, subscription: dict, payment_history: list[dict]) -> dict:
    """Score a single subscriber for upcoming renewal risk."""
    factors = {}
    total_score = 0.0
    now = datetime.now()

    # ── Factor 1: Card Expiry Proximity ──
    card_expiry = datetime(card["expiry_year"], card["expiry_month"], 28)
    renewal_date = datetime.fromisoformat(subscription["next_renewal_date"])
    days_to_expiry = (card_expiry - now).days
    days_to_renewal = (renewal_date - now).days

    if days_to_expiry < 0:
        card_score = 100
    elif days_to_expiry <= days_to_renewal:
        card_score = 95
    elif days_to_expiry <= 30:
        card_score = 70
    elif days_to_expiry <= 60:
        card_score = 40
    elif days_to_expiry <= 90:
        card_score = 15
    else:
        card_score = 0

    w = WEIGHTS["card_expiry"]
    factors["card_expiry"] = {
        "score": card_score, "weight": w, "weighted": round(card_score * w, 1),
        "detail": f"Card expired {abs(days_to_expiry)} days ago" if days_to_expiry < 0
                  else f"Card expires in {days_to_expiry} days (renewal in {days_to_renewal} days)",
    }
    total_score += card_score * w

    # ── Factor 2: Historical Decline Rate ──
    recent = [p for p in payment_history
              if (now - datetime.fromisoformat(p["attempted_at"])).days <= 180]
    failed = [p for p in recent if p["status"] == "failed"]
    fail_count = len(failed)
    consecutive = _consecutive_recent_failures(payment_history)

    if consecutive >= 3:
        decline_score = 95
    elif consecutive == 2:
        decline_score = 75
    elif fail_count >= 3:
        decline_score = 65
    elif fail_count == 2:
        decline_score = 45
    elif fail_count == 1:
        decline_score = 20
    else:
        decline_score = 0

    w = WEIGHTS["historical_declines"]
    factors["historical_declines"] = {
        "score": decline_score, "weight": w, "weighted": round(decline_score * w, 1),
        "detail": f"{fail_count} failures in last 6 cycles ({consecutive} consecutive recent)",
    }
    total_score += decline_score * w

    # ── Factor 3: Engagement ──
    engagement = subscriber.get("engagement_score", 50)
    if engagement < 20:
        eng_risk = 90
    elif engagement < 35:
        eng_risk = 65
    elif engagement < 50:
        eng_risk = 40
    elif engagement < 70:
        eng_risk = 15
    else:
        eng_risk = 0

    w = WEIGHTS["engagement"]
    label = "low" if engagement < 35 else ("medium" if engagement < 70 else "high")
    factors["engagement"] = {
        "score": eng_risk, "weight": w, "weighted": round(eng_risk * w, 1),
        "detail": f"Engagement score: {engagement:.0f}/100 ({label})",
    }
    total_score += eng_risk * w

    # ── Factor 4: Tenure (inverse risk) ──
    tenure = subscriber.get("tenure_months", 0)
    if tenure <= 1:
        tenure_risk = 60
    elif tenure <= 3:
        tenure_risk = 40
    elif tenure <= 6:
        tenure_risk = 20
    elif tenure <= 12:
        tenure_risk = 10
    else:
        tenure_risk = 0

    w = WEIGHTS["tenure"]
    t_label = "loyal" if tenure > 12 else ("established" if tenure > 6 else "new")
    factors["tenure"] = {
        "score": tenure_risk, "weight": w, "weighted": round(tenure_risk * w, 1),
        "detail": f"{tenure} months tenure ({t_label})",
    }
    total_score += tenure_risk * w

    # ── Factor 5: Amount Risk ──
    amount = subscription["plan_amount"]
    if amount >= 5000:
        amount_risk = 50
    elif amount >= 2000:
        amount_risk = 30
    elif amount >= 1000:
        amount_risk = 15
    else:
        amount_risk = 5

    w = WEIGHTS["amount_risk"]
    a_label = "high" if amount >= 5000 else ("medium" if amount >= 1000 else "low")
    factors["amount_risk"] = {
        "score": amount_risk, "weight": w, "weighted": round(amount_risk * w, 1),
        "detail": f"Plan amount: ₹{amount} ({a_label} value)",
    }
    total_score += amount_risk * w

    # ── Factor 6: Bank Health (simulated) ──
    bank = card.get("issuing_bank", "")
    bank_risk = 40 if bank in RISKY_BANKS else 5

    w = WEIGHTS["bank_health"]
    factors["bank_health"] = {
        "score": bank_risk, "weight": w, "weighted": round(bank_risk * w, 1),
        "detail": f"Issuer: {bank} ({'elevated decline rate' if bank in RISKY_BANKS else 'normal'})",
    }
    total_score += bank_risk * w

    # ── Final ──
    final_score = max(0, min(100, round(total_score)))
    tier = "high" if final_score >= 70 else ("medium" if final_score >= 40 else "low")

    return {
        "id": str(uuid.uuid4()),
        "subscriber_id": subscriber["id"],
        "subscription_id": subscription["id"],
        "score": final_score,
        "tier": tier,
        "factors": factors,
        "renewal_date": subscription["next_renewal_date"],
        "scored_at": datetime.now().isoformat(),
    }


def _consecutive_recent_failures(payments: list[dict]) -> int:
    non_retry = [p for p in payments if not p.get("is_retry")]
    sorted_p = sorted(non_retry, key=lambda p: p["attempted_at"], reverse=True)
    count = 0
    for p in sorted_p:
        if p["status"] == "failed":
            count += 1
        else:
            break
    return count
