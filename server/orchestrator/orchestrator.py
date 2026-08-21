"""Recovery Orchestrator — coordinates all three agents."""
import uuid, json, time, threading
from datetime import datetime
from server.db.database import query_all, query_one
from server.agents.churn_prediction.agent import ChurnPredictionAgent
from server.agents.dunning.agent import DunningAgent
from server.agents.card_update.agent import CardUpdateAgent


class RecoveryOrchestrator:
    def __init__(self):
        self.churn_agent = ChurnPredictionAgent()
        self.dunning_agent = DunningAgent()
        self.card_update_agent = CardUpdateAgent()
        self._listeners = []
        self.is_running = False

    def on_event(self, listener):
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    def _emit(self, event):
        for fn in list(self._listeners):
            try:
                fn(event)
            except Exception:
                pass

    def run_full_cycle(self):
        if self.is_running:
            return {"error": "Cycle already in progress"}
        self.is_running = True
        cycle_id = str(uuid.uuid4())
        results = {"cycleId": cycle_id, "startedAt": datetime.now().isoformat(), "phases": {}, "summary": {}}
        try:
            self._emit({"type": "phase_start", "phase": "prediction", "cycleId": cycle_id, "timestamp": datetime.now().isoformat()})
            pred = self.churn_agent.run_cycle(14)
            results["phases"]["prediction"] = {
                "scored": len(pred["scored"]),
                "high": sum(1 for r in pred["scored"] if r["tier"] == "high"),
                "medium": sum(1 for r in pred["scored"] if r["tier"] == "medium"),
                "low": sum(1 for r in pred["scored"] if r["tier"] == "low"),
                "actionsTriggered": len(pred["actions"]),
            }
            self._emit({"type": "phase_complete", "phase": "prediction", "data": results["phases"]["prediction"], "timestamp": datetime.now().isoformat()})

            self._emit({"type": "phase_start", "phase": "dunning", "cycleId": cycle_id, "timestamp": datetime.now().isoformat()})
            dun = self.dunning_agent.run_cycle()
            results["phases"]["dunning"] = {"processed": dun["processed"], "messaged": dun["messaged"], "discountsOffered": dun["discounts"], "fatigueBlocked": dun["blocked"]}
            self._emit({"type": "phase_complete", "phase": "dunning", "data": results["phases"]["dunning"], "timestamp": datetime.now().isoformat()})

            self._emit({"type": "phase_start", "phase": "card_update", "cycleId": cycle_id, "timestamp": datetime.now().isoformat()})
            card = self.card_update_agent.run_cycle()
            results["phases"]["card_update"] = {"initiated": card["initiated"], "completed": card["completed"], "abandoned": card["abandoned"]}
            self._emit({"type": "phase_complete", "phase": "card_update", "data": results["phases"]["card_update"], "timestamp": datetime.now().isoformat()})

            results["completedAt"] = datetime.now().isoformat()
            results["summary"] = {
                "totalSubscribersProcessed": results["phases"]["prediction"]["scored"] + results["phases"]["dunning"]["processed"],
                "preventiveActions": results["phases"]["prediction"]["actionsTriggered"],
                "recoveryMessages": results["phases"]["dunning"]["messaged"],
                "cardUpdates": results["phases"]["card_update"]["completed"],
                "discountsOffered": results["phases"]["dunning"]["discountsOffered"],
            }
            self._emit({"type": "cycle_complete", "cycleId": cycle_id, "data": results["summary"], "timestamp": datetime.now().isoformat()})
        except Exception as e:
            results["error"] = str(e)
        finally:
            self.is_running = False
        return results

    def run_simulation(self):
        """Run a step-by-step simulation emitting events for the UI."""
        if self.is_running:
            return
        self.is_running = True

        def _run():
            try:
                sim_id = str(uuid.uuid4())
                self._emit({"type": "simulation_start", "simId": sim_id, "timestamp": datetime.now().isoformat()})

                high_risk = query_all(
                    "SELECT rs.*, s.name as subscriber_name, s.engagement_score, s.tenure_months, s.ltv, "
                    "sub.plan_name, sub.plan_amount, sub.next_renewal_date, "
                    "c.last4, c.expiry_month, c.expiry_year "
                    "FROM risk_scores rs "
                    "JOIN subscribers s ON rs.subscriber_id=s.id "
                    "JOIN subscriptions sub ON rs.subscription_id=sub.id "
                    "JOIN cards c ON c.subscriber_id=s.id AND c.is_primary=1 "
                    "WHERE rs.tier='high' ORDER BY rs.score DESC LIMIT 3")

                medium_risk = query_all(
                    "SELECT rs.*, s.name as subscriber_name, s.engagement_score, s.tenure_months, s.ltv, "
                    "sub.plan_name, sub.plan_amount, c.last4, c.expiry_month, c.expiry_year "
                    "FROM risk_scores rs "
                    "JOIN subscribers s ON rs.subscriber_id=s.id "
                    "JOIN subscriptions sub ON rs.subscription_id=sub.id "
                    "JOIN cards c ON c.subscriber_id=s.id AND c.is_primary=1 "
                    "WHERE rs.tier='medium' ORDER BY rs.score DESC LIMIT 2")

                self._emit({"type": "sim_step", "simId": sim_id, "step": 1, "agent": "churn_prediction",
                            "title": "Churn Prediction Agent Scanning",
                            "description": f"Scanning {len(high_risk) + len(medium_risk)} subscribers approaching renewal...",
                            "subscribers": [{"name": s["subscriber_name"], "score": s["score"], "tier": s["tier"],
                                             "plan": s["plan_name"], "card": f"•••• {s['last4']}",
                                             "expiry": f"{s['expiry_month']}/{s['expiry_year']}"} for s in high_risk + medium_risk],
                            "timestamp": datetime.now().isoformat()})
                time.sleep(2)

                for s in high_risk:
                    factors = json.loads(s["factors"]) if isinstance(s["factors"], str) else s["factors"]
                    self._emit({"type": "sim_step", "simId": sim_id, "step": 2, "agent": "churn_prediction",
                                "title": f"High Risk: {s['subscriber_name']}",
                                "description": f"Score {s['score']}/100 — Card •••• {s['last4']} expires {s['expiry_month']}/{s['expiry_year']}. Pre-emptive sequence triggered.",
                                "risk": {"score": s["score"], "tier": "high", "factors": factors},
                                "action": "pre_emptive_sequence", "timestamp": datetime.now().isoformat()})
                    time.sleep(1.5)

                self._emit({"type": "sim_step", "simId": sim_id, "step": 3, "agent": "system",
                            "title": "Renewal Attempt — Payment Failures",
                            "description": "Simulating renewal charges. Some fail as predicted...",
                            "timestamp": datetime.now().isoformat()})
                time.sleep(2)

                self._emit({"type": "sim_step", "simId": sim_id, "step": 4, "agent": "dunning",
                            "title": "Dunning Agent Activated",
                            "description": "Lifecycle-aware dunning sequences started for failed payments.",
                            "timestamp": datetime.now().isoformat()})
                time.sleep(1.5)

                for s in high_risk[:2]:
                    is_hv = (s.get("ltv") or 0) > 5000
                    self._emit({"type": "sim_step", "simId": sim_id, "step": 5, "agent": "dunning",
                                "title": f"Segment: {s['subscriber_name']}",
                                "description": f"High-value (₹{round(s.get('ltv', 0))} LTV). Personal WhatsApp + grace period." if is_hv
                                else "Standard SMS recovery. No discount — protecting margin.",
                                "segment": "high_value_at_risk" if is_hv else "standard_recovery",
                                "discount": {"offered": True, "pct": 10, "grace_days": 5} if is_hv else {"offered": False},
                                "timestamp": datetime.now().isoformat()})
                    time.sleep(1.5)

                self._emit({"type": "sim_step", "simId": sim_id, "step": 6, "agent": "card_update",
                            "title": "Card-Update-in-Chat Triggered",
                            "description": "Customer replies in WhatsApp. Secure card update flow initiated.",
                            "timestamp": datetime.now().isoformat()})
                time.sleep(2)

                name = high_risk[0]["subscriber_name"].split()[0] if high_risk else "there"
                last4 = high_risk[0]["last4"] if high_risk else "4321"
                amount = high_risk[0]["plan_amount"] if high_risk else 999
                chat = [
                    {"from": "agent", "text": f"Hi {name}! Your card ending {last4} needs updating. Tap below to enter new card details securely. 🔒"},
                    {"from": "user", "text": "Update my card"},
                    {"from": "agent", "text": "Opening secure card entry... Please enter your new card details in the form below."},
                    {"from": "system", "text": "✅ Card tokenized successfully via Razorpay vault"},
                    {"from": "agent", "text": "Retrying your payment..."},
                    {"from": "system", "text": f"✅ Payment of ₹{int(amount)} successful!"},
                    {"from": "agent", "text": "Your card is updated and your subscription is active — no further action needed! 🎉"},
                ]
                for msg in chat:
                    self._emit({"type": "sim_chat", "simId": sim_id, "step": 7, "agent": "card_update",
                                "message": msg, "timestamp": datetime.now().isoformat()})
                    time.sleep(1.2)

                self._emit({"type": "sim_complete", "simId": sim_id,
                            "summary": {"subscribersScanned": len(high_risk) + len(medium_risk),
                                        "highRiskFound": len(high_risk), "preEmptiveNudges": len(high_risk),
                                        "failuresProcessed": 2, "recoveryMessages": 2,
                                        "cardUpdatesCompleted": 1, "revenueRecovered": int(amount)},
                            "timestamp": datetime.now().isoformat()})
            except Exception as e:
                self._emit({"type": "sim_error", "error": str(e), "timestamp": datetime.now().isoformat()})
            finally:
                self.is_running = False

        threading.Thread(target=_run, daemon=True).start()

    def get_agent_statuses(self):
        return {"orchestrator": {"isRunning": self.is_running},
                "agents": [self.churn_agent.get_status(), self.dunning_agent.get_status(), self.card_update_agent.get_status()]}
