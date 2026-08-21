"""Lifecycle-aware segmentation engine for dunning."""


def segment_subscriber(subscriber: dict, subscription: dict, failure_stage: int,
                       risk_score: dict | None, dunning_history: list[dict]) -> dict:
    """Segment a subscriber based on failure context and customer profile."""
    tenure = subscriber.get("tenure_months", 0)
    engagement = subscriber.get("engagement_score", 50)
    ltv = subscriber.get("ltv", 0)
    risk_tier = risk_score.get("tier", "unknown") if risk_score else "unknown"

    is_high_tenure = tenure > 12
    is_high_engagement = engagement > 50
    is_high_ltv = ltv > 5000
    profile = f"{'high' if is_high_tenure else 'low'}_tenure_{'high' if is_high_engagement else 'low'}_engagement"

    if failure_stage == 1:
        if is_high_tenure and is_high_engagement:
            return _seg("first_fail_loyal", "1st Failure — Loyal Customer", "light_touch", "low", False,
                        f"High-tenure ({tenure}mo), high-engagement ({engagement:.0f}). First failure — most self-resolve.",
                        profile, failure_stage)
        elif is_high_tenure:
            return _seg("first_fail_disengaging", "1st Failure — Disengaging Veteran", "moderate_nudge", "medium", False,
                        f"High-tenure ({tenure}mo) but low engagement ({engagement:.0f}). Firmer nudge with value reminder.",
                        profile, failure_stage)
        elif is_high_engagement:
            return _seg("first_fail_new_active", "1st Failure — New Active User", "helpful_nudge", "medium", False,
                        f"New subscriber ({tenure}mo) but engaged ({engagement:.0f}). Helpful nudge clarifying consequences.",
                        profile, failure_stage)
        else:
            return _seg("first_fail_at_risk", "1st Failure — At-Risk New User", "firm_nudge", "medium", False,
                        f"Low tenure ({tenure}mo), low engagement ({engagement:.0f}). Firm nudge.",
                        profile, failure_stage)

    elif 2 <= failure_stage <= 3:
        is_high_risk = risk_tier in ("high", "medium")
        suf = "nd" if failure_stage == 2 else "rd"
        if is_high_risk:
            return _seg("repeat_fail_high_risk", f"{failure_stage}{suf} Failure — High Churn Risk",
                        "escalated_recovery", "high", is_high_ltv,
                        f"{failure_stage} consecutive failures with {risk_tier} churn risk. "
                        + (f"Grace period eligible (LTV ₹{ltv:.0f})." if is_high_ltv else "No discount — LTV too low."),
                        profile, failure_stage)
        else:
            return _seg("repeat_fail_standard", f"{failure_stage}{suf} Failure — Standard Recovery",
                        "channel_escalation", "high", False,
                        f"{failure_stage} failures, manageable risk. Escalate channel without discount.",
                        profile, failure_stage)
    else:
        if is_high_ltv and (risk_tier == "high" or engagement < 30):
            return _seg("chronic_fail_high_value", "3+ Failures — High-Value At-Risk",
                        "personal_recovery", "critical", True,
                        f"{failure_stage} failures on high-LTV (₹{ltv:.0f}). Personal outreach with discount offer.",
                        profile, failure_stage)
        else:
            return _seg("chronic_fail_standard", "3+ Failures — Standard",
                        "standard_retry", "high", False,
                        f"{failure_stage}+ failures, {'moderate' if is_high_ltv else 'low'} LTV (₹{ltv:.0f}). Standard retry, no discount.",
                        profile, failure_stage)


def get_failure_stage(payment_history: list[dict]) -> int:
    non_retry = sorted([p for p in payment_history if not p.get("is_retry")],
                       key=lambda p: p["attempted_at"], reverse=True)
    count = 0
    for p in non_retry:
        if p["status"] == "failed":
            count += 1
        else:
            break
    return max(1, count)


def _seg(sid, label, strategy, urgency, disc, desc, profile, stage):
    return {"id": sid, "label": label, "strategy": strategy, "urgency": urgency,
            "discountEligible": disc, "description": desc, "profile": profile,
            "failureStage": stage}
