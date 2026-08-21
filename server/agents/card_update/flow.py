"""Card Update Flow State Machine."""
import uuid
from datetime import datetime
import random

VALID_TRANSITIONS = {
    "initiated": ["authenticated", "abandoned"],
    "authenticated": ["card_entered", "abandoned"],
    "card_entered": ["tokenized", "abandoned"],
    "tokenized": ["retry_attempted", "abandoned"],
    "retry_attempted": ["completed", "abandoned"],
}


class CardUpdateFlow:
    def __init__(self, subscriber_id, subscription_id, channel="whatsapp"):
        self.id = str(uuid.uuid4())
        self.subscriber_id = subscriber_id
        self.subscription_id = subscription_id
        self.session_token = f"sess_{uuid.uuid4().hex[:16]}"
        self.channel = channel
        self.state = "initiated"
        self.timestamps = {
            "initiated": datetime.now().isoformat(),
            "authenticated": None, "card_entered": None,
            "tokenized": None, "retry_attempted": None,
            "completed": None, "abandoned": None,
        }
        self.old_card_id = None
        self.new_card_id = None
        self.retry_result = None
        self.abandon_reason = None

    def transition(self, new_state, **kwargs):
        valid = VALID_TRANSITIONS.get(self.state, [])
        if new_state not in valid:
            return {"success": False, "error": f"Invalid: {self.state} → {new_state}"}
        prev = self.state
        self.state = new_state
        self.timestamps[new_state] = datetime.now().isoformat()
        if "old_card_id" in kwargs:
            self.old_card_id = kwargs["old_card_id"]
        if "new_card_id" in kwargs:
            self.new_card_id = kwargs["new_card_id"]
        if "retry_result" in kwargs:
            self.retry_result = kwargs["retry_result"]
        if "abandon_reason" in kwargs:
            self.abandon_reason = kwargs["abandon_reason"]
        return {"success": True, "flowId": self.id, "previousState": prev,
                "currentState": self.state, "isTerminal": new_state in ("completed", "abandoned")}

    def to_record(self):
        return {
            "id": self.id, "subscriber_id": self.subscriber_id,
            "subscription_id": self.subscription_id,
            "session_token": self.session_token,
            "old_card_id": self.old_card_id, "new_card_id": self.new_card_id,
            "flow_state": self.state, "channel": self.channel,
            "initiated_at": self.timestamps["initiated"],
            "authenticated_at": self.timestamps["authenticated"],
            "card_entered_at": self.timestamps["card_entered"],
            "tokenized_at": self.timestamps["tokenized"],
            "retry_attempted_at": self.timestamps["retry_attempted"],
            "completed_at": self.timestamps["completed"],
            "abandoned_at": self.timestamps["abandoned"],
            "retry_result": self.retry_result,
        }

    def get_timings(self):
        timings = {}
        ordered = ["initiated", "authenticated", "card_entered", "tokenized", "retry_attempted", "completed"]
        for i in range(len(ordered) - 1):
            a, b = ordered[i], ordered[i + 1]
            if self.timestamps.get(a) and self.timestamps.get(b):
                diff = (datetime.fromisoformat(self.timestamps[b]) -
                        datetime.fromisoformat(self.timestamps[a])).total_seconds()
                timings[f"{a}_to_{b}"] = round(diff)
        if self.timestamps["initiated"] and self.timestamps["completed"]:
            timings["total"] = round((datetime.fromisoformat(self.timestamps["completed"]) -
                                      datetime.fromisoformat(self.timestamps["initiated"])).total_seconds())
        if self.timestamps["abandoned"]:
            last = [s for s in ordered if self.timestamps.get(s) and s != "abandoned"]
            if last:
                timings["abandoned_at_state"] = last[-1]
        return timings


def simulate_flow(subscriber_id, subscription_id, channel="whatsapp", outcome="completed"):
    flow = CardUpdateFlow(subscriber_id, subscription_id, channel)
    if outcome in ("completed", "abandoned_late"):
        flow.transition("authenticated")
        flow.transition("card_entered")
        flow.transition("tokenized", new_card_id=str(uuid.uuid4()))
        if outcome == "completed":
            success = random.random() > 0.15
            flow.transition("retry_attempted", retry_result="success" if success else "failed")
            flow.transition("completed")
        else:
            flow.transition("abandoned", abandon_reason="User closed chat before retry")
    elif outcome == "abandoned_auth":
        flow.transition("abandoned", abandon_reason="OTP timeout")
    elif outcome == "abandoned_card":
        flow.transition("authenticated")
        flow.transition("abandoned", abandon_reason="User did not enter card details")
    return flow
