"""Card-Update-in-Chat Agent."""
import uuid, random, json
from datetime import datetime
from server.db.database import query_all, query_one, run
from .flow import CardUpdateFlow, simulate_flow


class CardUpdateAgent:
    def __init__(self):
        self.name = "card_update"
        self.status = "idle"
        self.last_run = None
        self.stats = {"initiated": 0, "completed": 0, "abandoned": 0, "retrySuccess": 0, "retryFailed": 0}

    def simulate_complete(self, subscriber_id, subscription_id, outcome="completed"):
        self.status = "processing"
        subscriber = query_one("SELECT * FROM subscribers WHERE id=?", (subscriber_id,))
        subscription = query_one("SELECT * FROM subscriptions WHERE id=?", (subscription_id,))
        old_card = query_one("SELECT * FROM cards WHERE subscriber_id=? AND is_primary=1", (subscriber_id,))
        channel = (subscriber or {}).get("preferred_channel", "whatsapp")

        flow = simulate_flow(subscriber_id, subscription_id, channel, outcome)
        if old_card:
            flow.old_card_id = old_card["id"]

        rec = flow.to_record()
        run("INSERT INTO card_updates (id,subscriber_id,subscription_id,session_token,"
            "old_card_id,new_card_id,flow_state,channel,initiated_at,authenticated_at,"
            "card_entered_at,tokenized_at,retry_attempted_at,completed_at,abandoned_at,"
            "retry_result) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (rec["id"], rec["subscriber_id"], rec["subscription_id"],
             rec["session_token"], rec["old_card_id"], rec["new_card_id"],
             rec["flow_state"], rec["channel"], rec["initiated_at"],
             rec["authenticated_at"], rec["card_entered_at"], rec["tokenized_at"],
             rec["retry_attempted_at"], rec["completed_at"], rec["abandoned_at"],
             rec["retry_result"]))

        action_type = "card_updated" if outcome == "completed" else "flow_abandoned"
        run("INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,"
            "action_type,action_detail,reasoning,outcome,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), "card_update", subscriber_id, subscription_id,
             action_type,
             f"Card updated via {channel}. Retry: {flow.retry_result}" if outcome == "completed"
             else f"Flow abandoned at {flow.state} via {channel}",
             f"New card tokenized. {'Retry successful.' if flow.retry_result == 'success' else 'Retry failed.'}" if outcome == "completed"
             else f"Reason: {flow.abandon_reason}",
             "recovered" if outcome == "completed" and flow.retry_result == "success" else
             ("card_updated" if outcome == "completed" else "abandoned"),
             datetime.now().isoformat()))

        if outcome == "completed":
            self.stats["completed"] += 1
            if flow.retry_result == "success":
                self.stats["retrySuccess"] += 1
                if subscription:
                    run("UPDATE subscriptions SET status='active' WHERE id=?", (subscription_id,))
            else:
                self.stats["retryFailed"] += 1
        else:
            self.stats["abandoned"] += 1
        self.stats["initiated"] += 1
        self.last_run = datetime.now().isoformat()
        self.status = "idle"
        return {"flowId": flow.id, "state": flow.state, "outcome": outcome,
                "retryResult": flow.retry_result, "timings": flow.get_timings(), "channel": channel}

    def run_cycle(self):
        self.status = "processing"
        results = {"initiated": 0, "completed": 0, "abandoned": 0, "errors": []}
        try:
            needs = query_all(
                "SELECT s.id as subscriber_id, sub.id as subscription_id "
                "FROM subscribers s "
                "JOIN cards c ON c.subscriber_id=s.id AND c.is_primary=1 "
                "JOIN subscriptions sub ON sub.subscriber_id=s.id AND sub.status IN ('active','pending') "
                "WHERE (c.expiry_year < strftime('%%Y','now') "
                "  OR (c.expiry_year = strftime('%%Y','now') AND c.expiry_month <= strftime('%%m','now'))) "
                "AND NOT EXISTS (SELECT 1 FROM card_updates cu WHERE cu.subscriber_id=s.id "
                "  AND cu.flow_state='completed' AND cu.completed_at >= datetime('now','-30 days')) "
                "LIMIT 20")
            for row in needs:
                try:
                    r = random.random()
                    outcome = "completed" if r < 0.55 else ("abandoned_card" if r < 0.7 else ("abandoned_auth" if r < 0.85 else "abandoned_late"))
                    self.simulate_complete(row["subscriber_id"], row["subscription_id"], outcome)
                    results["initiated"] += 1
                    if outcome == "completed":
                        results["completed"] += 1
                    else:
                        results["abandoned"] += 1
                except Exception as e:
                    results["errors"].append(str(e))
            self.last_run = datetime.now().isoformat()
        finally:
            self.status = "idle"
        return results

    def get_status(self):
        return {"name": self.name, "displayName": "Card-Update-in-Chat",
                "status": self.status, "lastRun": self.last_run, "stats": self.stats,
                "description": "Lets customers fix cards inside the chat thread itself"}
