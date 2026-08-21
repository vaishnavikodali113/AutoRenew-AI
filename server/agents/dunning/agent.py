"""Dunning Agent with Lifecycle Awareness."""
import uuid
from datetime import datetime
from server.db.database import query_all, query_one, run
from .segmentation import segment_subscriber, get_failure_stage
from .messaging import select_message
from .discount_engine import evaluate_discount


class DunningAgent:
    def __init__(self):
        self.name = "dunning"
        self.status = "idle"
        self.last_run = None
        self.stats = {"processed": 0, "messaged": 0, "discounts": 0, "blocked": 0}

    def process_failure(self, subscriber_id, subscription_id):
        subscriber = query_one("SELECT * FROM subscribers WHERE id=?", (subscriber_id,))
        subscription = query_one("SELECT * FROM subscriptions WHERE id=?", (subscription_id,))
        card = query_one("SELECT * FROM cards WHERE subscriber_id=? AND is_primary=1", (subscriber_id,))
        merchant = query_one("SELECT * FROM merchants WHERE id=?", (subscriber["merchant_id"],))
        history = query_all("SELECT * FROM payment_attempts WHERE subscription_id=? ORDER BY attempted_at DESC", (subscription_id,))
        stage = get_failure_stage(history)
        risk = query_one("SELECT * FROM risk_scores WHERE subscriber_id=? ORDER BY scored_at DESC LIMIT 1", (subscriber_id,))
        dunning_hist = query_all("SELECT * FROM dunning_events WHERE subscriber_id=? ORDER BY sent_at DESC", (subscriber_id,))

        segment = segment_subscriber(subscriber, subscription, stage, risk, dunning_hist)
        discount = evaluate_discount(segment, subscriber, subscription, merchant, risk) if segment["discountEligible"] else None
        message = select_message(segment, subscriber, subscription, card, merchant, dunning_hist, discount)
        result = {"subscriber_id": subscriber_id, "segment": segment, "discount": discount, "message": message, "actions": []}

        if message and not message.get("blocked"):
            now = datetime.now().isoformat()
            dunning_id = str(uuid.uuid4())
            run("INSERT INTO dunning_events (id,subscriber_id,subscription_id,event_type,channel,template_id,message_preview,tone,discount_offered,grace_period_days,status,failure_stage,segment,reasoning,sent_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (dunning_id, subscriber_id, subscription_id, "dunning_message",
                 message["channel"], message["template_id"], message["message_preview"],
                 message["tone"], (discount or {}).get("discount_pct", 0),
                 (discount or {}).get("grace_days", 0), "sent", stage,
                 segment["id"], segment["description"], now))

            run("INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,action_type,action_detail,reasoning,risk_score,risk_tier,outcome,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (str(uuid.uuid4()), "dunning", subscriber_id, subscription_id,
                 "dunning_message_sent",
                 f"{message['channel']} ({message['tone']}) — {segment['label']}",
                 segment["description"], (risk or {}).get("score"), (risk or {}).get("tier"),
                 "sent", now))
            result["actions"].append({"type": "message_sent", "dunning_id": dunning_id})

            if any(p["status"] == "failed" and p.get("failure_reason") in ("card_expired", "invalid_card") for p in history):
                result["actions"].append({"type": "route_to_card_update"})
        elif message and message.get("blocked"):
            run("INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,action_type,action_detail,reasoning,outcome,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                (str(uuid.uuid4()), "dunning", subscriber_id, subscription_id,
                 "fatigue_blocked", "Blocked by fatigue guardrail", message["reason"],
                 "blocked", datetime.now().isoformat()))
            result["actions"].append({"type": "fatigue_blocked", "reason": message["reason"]})
        return result

    def run_cycle(self):
        self.status = "processing"
        results = {"processed": 0, "messaged": 0, "discounts": 0, "blocked": 0, "errors": []}
        try:
            failed = query_all(
                "SELECT DISTINCT pa.subscriber_id, pa.subscription_id "
                "FROM payment_attempts pa JOIN subscriptions s ON pa.subscription_id=s.id "
                "WHERE pa.status='failed' AND s.status IN ('active','pending') "
                "AND pa.attempted_at >= datetime('now','-7 days') "
                "ORDER BY pa.attempted_at DESC LIMIT 50")
            for row in failed:
                try:
                    r = self.process_failure(row["subscriber_id"], row["subscription_id"])
                    results["processed"] += 1
                    if r["message"] and not r["message"].get("blocked"):
                        results["messaged"] += 1
                    if r.get("discount", {}) and r["discount"].get("approved"):
                        results["discounts"] += 1
                    if r["message"] and r["message"].get("blocked"):
                        results["blocked"] += 1
                except Exception as e:
                    results["errors"].append(str(e))
            self.stats = results
            self.last_run = datetime.now().isoformat()
        finally:
            self.status = "idle"
        return results

    def get_status(self):
        return {"name": self.name, "displayName": "Lifecycle-Aware Dunning",
                "status": self.status, "lastRun": self.last_run, "stats": self.stats,
                "description": "Sequences recovery by failure history and churn risk"}
