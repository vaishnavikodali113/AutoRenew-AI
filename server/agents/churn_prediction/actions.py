"""Churn Prediction Action Dispatcher — maps risk tiers to pre-emptive actions."""
import uuid
from datetime import datetime, timedelta

NUDGE_TEMPLATES = {
    "soft_single": dict(id="tmpl_soft_single", channel="email", tone="informational",
                        body="Hi {name}, your card ending {last4} expires soon. Update anytime to keep your {plan} subscription uninterrupted."),
    "pre_14d": dict(id="tmpl_pre_14d", channel="email", tone="friendly",
                    body="Hey {name}! Your card ending {last4} expires before your next renewal on {renewal_date}. Update now and we'll handle the rest. 😊"),
    "pre_7d": dict(id="tmpl_pre_7d", channel="sms", tone="friendly",
                   body="{name}, your {plan} subscription renews in 7 days but your card ending {last4} is expiring. Update here: {update_link}"),
    "pre_2d": dict(id="tmpl_pre_2d", channel="whatsapp", tone="urgent",
                   body="Hi {name}, your {plan} subscription renews in 2 days and your current card won't work. Tap below to update instantly — no app switch needed."),
}


def determine_actions(risk_result: dict, subscriber: dict, card: dict, subscription: dict) -> list[dict]:
    actions = []
    now = datetime.now()
    renewal = datetime.fromisoformat(subscription["next_renewal_date"])
    days_to_renewal = (renewal - now).days
    is_card_expiring = risk_result["factors"].get("card_expiry", {}).get("score", 0) >= 70

    def _top_factor():
        top_name, top_w = "", 0
        for name, f in risk_result["factors"].items():
            if f["weighted"] > top_w:
                top_name, top_w = name, f["weighted"]
        return f"{top_name} ({top_w:.1f})"

    def _fill(body):
        return (body
                .replace("{name}", subscriber["name"].split()[0])
                .replace("{last4}", card["last4"])
                .replace("{plan}", subscription["plan_name"])
                .replace("{renewal_date}", renewal.strftime("%d %b %Y"))
                .replace("{update_link}", "https://rzp.io/update/xxxx"))

    base = dict(agent_name="churn_prediction", subscriber_id=subscriber["id"],
                subscription_id=subscription["id"], risk_score=risk_result["score"],
                risk_tier=risk_result["tier"], created_at=now.isoformat())

    if risk_result["tier"] == "low":
        actions.append({**base, "id": str(uuid.uuid4()), "action_type": "no_action",
                        "action_detail": "Low risk — no pre-emptive action needed",
                        "reasoning": f"Score {risk_result['score']}/100 (low). All factors normal.",
                        "outcome": "skipped"})
    elif risk_result["tier"] == "medium":
        t = NUDGE_TEMPLATES["soft_single"]
        actions.append({**base, "id": str(uuid.uuid4()), "action_type": "pre_emptive_nudge",
                        "action_detail": f"Soft nudge via {t['channel']}",
                        "reasoning": f"Score {risk_result['score']}/100 (medium). Top: {_top_factor()}",
                        "outcome": "queued",
                        "nudge": {"template_id": t["id"], "channel": t["channel"],
                                  "tone": t["tone"], "message": _fill(t["body"]),
                                  "scheduled_for": now.isoformat()}})
    else:  # high
        sequence = []
        if days_to_renewal >= 14:
            sequence.append(("pre_14d", 14))
        if days_to_renewal >= 7:
            sequence.append(("pre_7d", 7))
        if days_to_renewal >= 2:
            sequence.append(("pre_2d", 2))
        if not sequence:
            sequence.append(("pre_2d", 0))

        for key, days_before in sequence:
            t = NUDGE_TEMPLATES[key]
            sched = renewal - timedelta(days=days_before)
            actions.append({
                **base, "id": str(uuid.uuid4()), "action_type": "pre_emptive_sequence",
                "action_detail": f"T-{days_before}d: {t['channel']} nudge",
                "reasoning": f"Score {risk_result['score']}/100 (high). {'Card expiry driver → card update flow. ' if is_card_expiring else ''}Top: {_top_factor()}",
                "outcome": "queued",
                "nudge": {"template_id": t["id"], "channel": t["channel"],
                          "tone": t["tone"], "message": _fill(t["body"]),
                          "scheduled_for": sched.isoformat()}})

        if is_card_expiring:
            actions.append({**base, "id": str(uuid.uuid4()),
                            "action_type": "route_to_card_update",
                            "action_detail": f"Routed to Card-Update-in-Chat — card ending {card['last4']} expiring",
                            "reasoning": f"Card {risk_result['factors']['card_expiry']['detail']}. In-chat update is highest-conversion path.",
                            "outcome": "routed"})
    return actions
