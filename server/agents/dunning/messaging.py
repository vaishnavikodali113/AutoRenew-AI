"""Dunning messaging strategy engine with fatigue guardrails."""
import uuid
from datetime import datetime, timedelta

TEMPLATES = {
    "light_touch_email": dict(id="tmpl_light_email", channel="email", tone="informational",
        body="Hi {name},\n\nYour recent payment of ₹{amount} for {plan} could not be processed. Please update your payment method.\n\nBest regards,\n{merchant}"),
    "moderate_nudge_email": dict(id="tmpl_moderate_email", channel="email", tone="friendly",
        body="Hey {name},\n\nYour payment for {plan} (₹{amount}) didn't go through. We'd hate for you to lose access after {tenure} months!\n\nUpdate here: {update_link}\n\n{merchant}"),
    "helpful_nudge_email": dict(id="tmpl_helpful_email", channel="email", tone="friendly",
        body="Hi {name}! 👋\n\nYour ₹{amount} payment for {plan} wasn't successful.\n\n• We'll retry automatically\n• Update your card: {update_link}\n• Unresolved in 7 days = access paused\n\n{merchant}"),
    "firm_nudge_email": dict(id="tmpl_firm_email", channel="email", tone="informational",
        body="Hi {name},\n\nYour payment of ₹{amount} for {plan} has failed.\n\n1. Update payment: {update_link}\n2. Unresolved in 5 days = subscription paused\n\n{merchant}"),
    "escalated_sms": dict(id="tmpl_escalated_sms", channel="sms", tone="urgent",
        body="{name}, your {plan} payment failed again (₹{amount}). Update card now: {update_link}"),
    "escalated_whatsapp": dict(id="tmpl_escalated_wa", channel="whatsapp", tone="urgent",
        body="Hi {name}, payment for {plan} (₹{amount}) failed for the {ordinal} time. Subscription will be paused soon.\n\nTap below to update instantly ⬇️"),
    "channel_escalation_sms": dict(id="tmpl_channel_sms", channel="sms", tone="informational",
        body="{name}, your {plan} payment of ₹{amount} needs attention. Update: {update_link}"),
    "personal_whatsapp": dict(id="tmpl_personal_wa", channel="whatsapp", tone="personal",
        body="Hi {name}, personal note from {merchant}. We value your {tenure}-month journey.\n\nPayment of ₹{amount} has failed multiple times. We'd like to offer you {offer}.\n\nTap below to update your card. 💳"),
    "personal_email": dict(id="tmpl_personal_email", channel="email", tone="personal",
        body="Hi {name},\n\nI'm reaching out personally — you've been with {merchant} for {tenure} months.\n\nYour {plan} payment (₹{amount}) has failed {count} times. I'd like to offer:\n\n{offer}\n\nUpdate here: {update_link}\n\n{merchant}"),
    "standard_retry_email": dict(id="tmpl_standard_email", channel="email", tone="informational",
        body="Hi {name},\n\nYour payment of ₹{amount} for {plan} continues to fail. Update: {update_link}\n\n{merchant}"),
}

STRATEGY_MAP = {
    "light_touch": ["light_touch_email"],
    "moderate_nudge": ["moderate_nudge_email"],
    "helpful_nudge": ["helpful_nudge_email"],
    "firm_nudge": ["firm_nudge_email"],
    "escalated_recovery": ["escalated_sms", "escalated_whatsapp"],
    "channel_escalation": ["channel_escalation_sms"],
    "personal_recovery": ["personal_whatsapp", "personal_email"],
    "standard_retry": ["standard_retry_email"],
}


def select_message(segment, subscriber, subscription, card, merchant, dunning_history, discount_offer):
    max_touches = (merchant or {}).get("fatigue_max_touches", 8)
    window_days = (merchant or {}).get("fatigue_window_days", 30)
    window_start = datetime.now() - timedelta(days=window_days)

    recent_touches = sum(1 for d in dunning_history if datetime.fromisoformat(d["sent_at"]) >= window_start)
    if recent_touches >= max_touches:
        return {"blocked": True, "reason": f"Fatigue guardrail: {recent_touches}/{max_touches} in {window_days}d", "channel": None}

    keys = STRATEGY_MAP.get(segment["strategy"], ["standard_retry_email"])
    selected = keys[0]

    pref = subscriber.get("preferred_channel")
    if pref:
        for k in keys:
            if TEMPLATES[k]["channel"] == pref:
                selected = k
                break

    if dunning_history:
        last_ch = dunning_history[-1].get("channel")
        if last_ch and len(keys) > 1:
            for k in keys:
                if TEMPLATES[k]["channel"] != last_ch:
                    selected = k
                    break

    t = TEMPLATES[selected]
    offer_text = ""
    if discount_offer and discount_offer.get("discount_pct", 0) > 0:
        offer_text = f"{discount_offer['discount_pct']}% off your next renewal"
        if discount_offer.get("grace_days", 0) > 0:
            offer_text += f" + {discount_offer['grace_days']}-day grace period"
    elif discount_offer and discount_offer.get("grace_days", 0) > 0:
        offer_text = f"a {discount_offer['grace_days']}-day grace period"

    ordinals = {1: "1st", 2: "2nd", 3: "3rd"}
    fs = segment.get("failureStage", 1)
    ordinal = ordinals.get(fs, f"{fs}th")

    body = (t["body"]
            .replace("{name}", subscriber["name"].split()[0])
            .replace("{last4}", (card or {}).get("last4", "****"))
            .replace("{plan}", subscription["plan_name"])
            .replace("{amount}", str(int(subscription["plan_amount"])))
            .replace("{merchant}", (merchant or {}).get("name", "Our Team"))
            .replace("{tenure}", str(subscriber.get("tenure_months", 0)))
            .replace("{count}", str(fs))
            .replace("{ordinal}", ordinal)
            .replace("{offer}", offer_text or "special consideration")
            .replace("{update_link}", "https://rzp.io/update/xxxx"))

    return {
        "blocked": False, "id": str(uuid.uuid4()), "channel": t["channel"],
        "template_id": t["id"], "tone": t["tone"], "body": body,
        "message_preview": body[:120] + "...", "segment": segment["id"],
        "strategy": segment["strategy"],
        "fatigue_status": f"{recent_touches + 1}/{max_touches} in {window_days}d",
    }
