"""Churn Prediction Agent — scores subscribers on failure risk before renewal."""
import uuid, json
from datetime import datetime
from server.db.database import query_all, query_one, run
from .scoring import score_subscriber
from .actions import determine_actions


class ChurnPredictionAgent:
    def __init__(self):
        self.name = "churn_prediction"
        self.status = "idle"
        self.last_run = None
        self.stats = {"scored": 0, "high": 0, "medium": 0, "low": 0, "actions": 0}

    def run_cycle(self, days_ahead: int = 14) -> dict:
        self.status = "processing"
        results = {"scored": [], "actions": [], "errors": []}
        try:
            cutoff = (datetime.now() + __import__("datetime").timedelta(days=days_ahead)).strftime("%Y-%m-%d")
            subscriptions = query_all(
                "SELECT s.* FROM subscriptions s "
                "WHERE s.status IN ('active','pending') AND s.next_renewal_date <= ? "
                "ORDER BY s.next_renewal_date ASC", (cutoff,))

            for sub in subscriptions:
                try:
                    subscriber = query_one("SELECT * FROM subscribers WHERE id=?", (sub["subscriber_id"],))
                    if not subscriber:
                        continue
                    card = query_one("SELECT * FROM cards WHERE subscriber_id=? AND is_primary=1", (subscriber["id"],))
                    if not card:
                        continue
                    history = query_all(
                        "SELECT * FROM payment_attempts WHERE subscription_id=? ORDER BY attempted_at DESC",
                        (sub["id"],))

                    risk = score_subscriber(subscriber, card, sub, history)
                    run("INSERT INTO risk_scores (id,subscriber_id,subscription_id,score,tier,factors,renewal_date,scored_at) VALUES (?,?,?,?,?,?,?,?)",
                        (risk["id"], risk["subscriber_id"], risk["subscription_id"],
                         risk["score"], risk["tier"], json.dumps(risk["factors"]),
                         risk["renewal_date"], risk["scored_at"]))
                    results["scored"].append(risk)

                    actions = determine_actions(risk, subscriber, card, sub)
                    for a in actions:
                        run("INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,action_type,action_detail,reasoning,risk_score,risk_tier,outcome,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                            (a["id"], a["agent_name"], a["subscriber_id"], a["subscription_id"],
                             a["action_type"], a["action_detail"], a["reasoning"],
                             a["risk_score"], a["risk_tier"], a["outcome"], a["created_at"]))
                        if a.get("nudge"):
                            run("INSERT INTO dunning_events (id,subscriber_id,subscription_id,event_type,channel,template_id,message_preview,tone,status,failure_stage,reasoning,sent_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                                (str(uuid.uuid4()), subscriber["id"], sub["id"],
                                 "pre_emptive_nudge", a["nudge"]["channel"], a["nudge"]["template_id"],
                                 a["nudge"]["message"][:120], a["nudge"]["tone"], "sent", 0,
                                 a["reasoning"], a["nudge"]["scheduled_for"]))
                        results["actions"].append(a)
                except Exception as e:
                    results["errors"].append({"subscription_id": sub["id"], "error": str(e)})

            self.stats = {
                "scored": len(results["scored"]),
                "high": sum(1 for r in results["scored"] if r["tier"] == "high"),
                "medium": sum(1 for r in results["scored"] if r["tier"] == "medium"),
                "low": sum(1 for r in results["scored"] if r["tier"] == "low"),
                "actions": len(results["actions"]),
            }
            self.last_run = datetime.now().isoformat()
        except Exception as e:
            results["errors"].append({"error": str(e)})
        finally:
            self.status = "idle"
        return results

    def get_status(self) -> dict:
        return {"name": self.name, "displayName": "Involuntary Churn Prediction",
                "status": self.status, "lastRun": self.last_run, "stats": self.stats,
                "description": "Scores subscribers on failure risk before renewal and triggers pre-emptive nudges"}
