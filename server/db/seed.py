"""Seed the database with realistic demo data."""
import uuid
import random
import json
import math
from datetime import datetime, timedelta
from server.db.database import get_db

# ── Helpers ──────────────────────────────────────────────────
rand = random.Random(42)


def _uuid():
    return str(uuid.uuid4())


def _days_from_now(days):
    return (datetime.now() + timedelta(days=days)).strftime("%Y-%m-%d")


def _months_ago(months):
    return (datetime.now() - timedelta(days=months * 30)).isoformat()


# ── Data pools ───────────────────────────────────────────────
FIRST_NAMES = [
    "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Sneha", "Arjun", "Kavya",
    "Aditya", "Meera", "Rahul", "Ishita", "Karan", "Diya", "Nikhil", "Riya",
    "Siddharth", "Pooja", "Varun", "Nisha", "Amit", "Shreya", "Dev", "Tanvi",
    "Manish", "Simran", "Raj", "Anjali", "Suresh", "Neha", "Deepak", "Sonal",
    "Gaurav", "Mahi", "Akash", "Ritika", "Yash", "Pallavi", "Harsh", "Swati",
]
LAST_NAMES = [
    "Sharma", "Patel", "Kumar", "Gupta", "Singh", "Joshi", "Mehta", "Reddy",
    "Nair", "Iyer", "Banerjee", "Agarwal", "Verma", "Rao", "Shah", "Pillai",
    "Mishra", "Das", "Choudhary", "Tiwari", "Saxena", "Bhat", "Kulkarni",
    "Deshmukh", "Chakraborty",
]
BANKS = [
    "HDFC Bank", "ICICI Bank", "SBI", "Axis Bank", "Kotak Mahindra",
    "Yes Bank", "IndusInd Bank", "Punjab National Bank", "Bank of Baroda",
    "Canara Bank",
]
NETWORKS = ["visa", "mastercard", "rupay", "amex"]
PLAN_NAMES = ["Basic", "Standard", "Premium", "Enterprise", "Pro", "Starter", "Growth", "Scale"]
FAILURE_REASONS = [
    "card_expired", "insufficient_funds", "bank_declined", "network_error",
    "risk_check_failed", "invalid_card", "issuer_unavailable", "authentication_required",
]
FAILURE_CODES = [
    "CARD_EXPIRED", "INSUFFICIENT_FUNDS", "DO_NOT_HONOR", "NETWORK_ERROR",
    "RISK_BLOCK", "INVALID_CARD", "ISSUER_UNAVAILABLE", "3DS_REQUIRED",
]
CHANNELS = ["email", "sms", "whatsapp"]
PROFILES = ["healthy", "healthy", "healthy", "at_risk", "at_risk", "churning", "expired_card", "expired_card"]
EMAIL_DOMAINS = ["gmail.com", "outlook.com", "yahoo.com", "company.co"]
TONES = ["informational", "friendly", "urgent", "personal"]
SEGMENTS = [
    "high_tenure_high_engagement", "high_tenure_low_engagement",
    "low_tenure_high_engagement", "low_tenure_low_engagement",
]
TEMPLATES = {
    "informational": "Hi {name}, your payment of ₹{amount} for {plan} could not be processed. Please update your payment method.",
    "friendly": "Hey {name}! We noticed your recent payment didn't go through. No worries — just update your card! 😊",
    "urgent": "{name}, your {plan} subscription is at risk. Payment of ₹{amount} has failed {count} times. Update now.",
    "personal": "Hi {name}, this is a personal note from {merchant}. We value your {tenure}-month journey with us.",
}


def seed():
    """Generate ~200 realistic subscribers across 3 merchants."""
    db = get_db()

    # Clear
    for table in [
        "recovery_metrics", "agent_actions", "card_updates", "dunning_events",
        "risk_scores", "payment_attempts", "subscriptions", "cards",
        "subscribers", "merchants",
    ]:
        db.execute(f"DELETE FROM {table}")
    db.commit()

    print("🌱 Seeding database...")

    merchants = [
        dict(id=_uuid(), name="StreamFlow OTT", business_type="ott",
             monthly_recurring_revenue=5_200_000, max_discount_pct=20,
             max_grace_period_days=10, discount_risk_threshold=65,
             discount_ltv_threshold=3000, fatigue_max_touches=8, fatigue_window_days=30),
        dict(id=_uuid(), name="CodeCraft SaaS", business_type="saas",
             monthly_recurring_revenue=8_500_000, max_discount_pct=15,
             max_grace_period_days=7, discount_risk_threshold=70,
             discount_ltv_threshold=8000, fatigue_max_touches=8, fatigue_window_days=30),
        dict(id=_uuid(), name="FitLife D2C", business_type="d2c_subscription",
             monthly_recurring_revenue=1_800_000, max_discount_pct=25,
             max_grace_period_days=5, discount_risk_threshold=60,
             discount_ltv_threshold=2000, fatigue_max_touches=8, fatigue_window_days=30),
    ]

    for m in merchants:
        db.execute(
            "INSERT INTO merchants (id,name,business_type,monthly_recurring_revenue,"
            "max_discount_pct,max_grace_period_days,discount_risk_threshold,"
            "discount_ltv_threshold,fatigue_max_touches,fatigue_window_days) "
            "VALUES (?,?,?,?,?,?,?,?,?,?)",
            (m["id"], m["name"], m["business_type"], m["monthly_recurring_revenue"],
             m["max_discount_pct"], m["max_grace_period_days"], m["discount_risk_threshold"],
             m["discount_ltv_threshold"], m["fatigue_max_touches"], m["fatigue_window_days"]),
        )

    now = datetime.now()
    subscriber_count = 0

    for merchant in merchants:
        sub_count = {"saas": 80, "ott": 70}.get(merchant["business_type"], 50)

        for _ in range(sub_count):
            first = rand.choice(FIRST_NAMES)
            last = rand.choice(LAST_NAMES)
            sub_id = _uuid()
            tenure = rand.randint(1, 36)
            engagement = round(rand.uniform(10, 100), 2)
            plan_amount = rand.choice([299, 499, 799, 999, 1499, 1999, 2499, 4999, 9999])
            ltv = round(plan_amount * tenure * rand.uniform(0.8, 1.0), 2)
            profile = rand.choice(PROFILES)
            status = "active"
            if profile == "churning":
                status = rand.choice(["active", "pending", "halted"])

            db.execute(
                "INSERT INTO subscribers (id,merchant_id,email,name,phone,tenure_months,"
                "ltv,engagement_score,preferred_channel,status,created_at) "
                "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (sub_id, merchant["id"],
                 f"{first.lower()}.{last.lower()}{rand.randint(1,99)}@{rand.choice(EMAIL_DOMAINS)}",
                 f"{first} {last}",
                 f"+91{rand.randint(7000000000,9999999999)}",
                 tenure, ltv, engagement, rand.choice(CHANNELS), status,
                 _months_ago(tenure)),
            )

            # Card
            card_id = _uuid()
            if profile == "expired_card":
                exp_month = rand.randint(1, max(1, now.month))
                exp_year = now.year
            elif profile == "at_risk":
                future = rand.randint(1, 2)
                exp_month = ((now.month + future - 1) % 12) + 1
                exp_year = now.year + (1 if now.month + future > 12 else 0)
            else:
                exp_month = rand.randint(1, 12)
                exp_year = now.year + rand.randint(1, 3)

            db.execute(
                "INSERT INTO cards (id,subscriber_id,last4,network,issuing_bank,"
                "expiry_month,expiry_year,is_primary,token_id) VALUES (?,?,?,?,?,?,?,?,?)",
                (card_id, sub_id, str(rand.randint(1000, 9999)),
                 rand.choice(NETWORKS), rand.choice(BANKS),
                 exp_month, exp_year, 1, f"tok_{_uuid()[:16]}"),
            )

            # Subscription
            subscription_id = _uuid()
            if profile == "healthy":
                renewal_days = rand.randint(5, 30)
            elif profile == "at_risk":
                renewal_days = rand.randint(2, 14)
            elif profile == "expired_card":
                renewal_days = rand.randint(1, 7)
            else:
                renewal_days = rand.randint(-3, 5)

            db.execute(
                "INSERT INTO subscriptions (id,subscriber_id,merchant_id,plan_name,"
                "plan_amount,billing_period,status,current_cycle,total_cycles,"
                "next_renewal_date,card_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (subscription_id, sub_id, merchant["id"],
                 f"{rand.choice(PLAN_NAMES)} Plan", plan_amount, "monthly",
                 status, rand.randint(1, min(tenure, 12)), 12,
                 _days_from_now(renewal_days), card_id),
            )

            # Payment history
            failure_count = 0
            history_months = min(tenure, 6)
            for m_offset in range(history_months, 0, -1):
                pay_date = now - timedelta(days=m_offset * 30)
                pay_id = _uuid()
                pay_status = "success"
                fail_reason = None
                fail_code = None

                fail_chance = {"healthy": 0.05, "at_risk": 0.25, "churning": 0.45}.get(profile, 0.15)
                if rand.random() < fail_chance:
                    pay_status = "failed"
                    idx = rand.randint(0, len(FAILURE_REASONS) - 1)
                    fail_reason = FAILURE_REASONS[idx]
                    fail_code = FAILURE_CODES[idx]
                    failure_count += 1

                    if rand.random() > 0.4:
                        db.execute(
                            "INSERT INTO payment_attempts (id,subscription_id,subscriber_id,"
                            "amount,status,failure_reason,failure_code,card_id,attempt_number,"
                            "is_retry,attempted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                            (pay_id, subscription_id, sub_id, plan_amount, "failed",
                             fail_reason, fail_code, card_id, 1, 0, pay_date.isoformat()),
                        )
                        retry_date = pay_date + timedelta(days=rand.randint(1, 3))
                        db.execute(
                            "INSERT INTO payment_attempts (id,subscription_id,subscriber_id,"
                            "amount,status,failure_reason,failure_code,card_id,attempt_number,"
                            "is_retry,attempted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                            (_uuid(), subscription_id, sub_id, plan_amount, "success",
                             None, None, card_id, 2, 1, retry_date.isoformat()),
                        )
                        continue

                db.execute(
                    "INSERT INTO payment_attempts (id,subscription_id,subscriber_id,"
                    "amount,status,failure_reason,failure_code,card_id,attempt_number,"
                    "is_retry,attempted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (pay_id, subscription_id, sub_id, plan_amount, pay_status,
                     fail_reason, fail_code, card_id, 1, 0, pay_date.isoformat()),
                )

            # Risk scores
            if profile != "healthy":
                score = {
                    "expired_card": round(rand.uniform(70, 95), 1),
                    "at_risk": round(rand.uniform(40, 75), 1),
                    "churning": round(rand.uniform(55, 90), 1),
                }[profile]
                tier = "high" if score >= 70 else ("medium" if score >= 40 else "low")

                factors = json.dumps({
                    "card_expiry_risk": round(rand.uniform(30, 40) if profile == "expired_card" else rand.uniform(5, 20), 1),
                    "historical_decline_risk": round(failure_count * rand.uniform(8, 15), 1),
                    "engagement_risk": round(max(0, (50 - engagement) * 0.5), 1),
                    "tenure_adjustment": round(max(-10, -tenure * 0.3), 1),
                    "amount_risk": round(rand.uniform(5, 10), 1) if plan_amount > 2000 else 0,
                })

                scored_at = (now - timedelta(days=rand.randint(1, 5))).isoformat()
                db.execute(
                    "INSERT INTO risk_scores (id,subscriber_id,subscription_id,score,tier,"
                    "factors,renewal_date,scored_at) VALUES (?,?,?,?,?,?,?,?)",
                    (_uuid(), sub_id, subscription_id, score, tier, factors,
                     _days_from_now(renewal_days), scored_at),
                )

            # Dunning events
            if profile in ("churning", "at_risk") and rand.random() > 0.3:
                stage = rand.randint(2, 4) if profile == "churning" else 1
                for s in range(1, min(stage, 3) + 1):
                    tone = TONES[min(s - 1, len(TONES) - 1)]
                    channel = ["email", "sms", "whatsapp"][min(s - 1, 2)]
                    d_date = now - timedelta(days=(stage - s + 1) * 2)
                    disc = round(rand.uniform(10, 20), 1) if (s >= 3 and ltv > 5000 and engagement < 40) else 0

                    responded = (d_date + timedelta(hours=rand.randint(1, 48))).isoformat() if rand.random() > 0.5 else None
                    resp_type = rand.choice(["opened", "clicked", "replied", "ignored"]) if rand.random() > 0.5 else None

                    db.execute(
                        "INSERT INTO dunning_events (id,subscriber_id,subscription_id,"
                        "event_type,channel,template_id,message_preview,tone,"
                        "discount_offered,grace_period_days,status,failure_stage,"
                        "segment,reasoning,sent_at,responded_at,response_type) "
                        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        (_uuid(), sub_id, subscription_id, "payment_reminder",
                         channel, f"tmpl_{tone}_{s}", TEMPLATES[tone], tone,
                         disc, rand.randint(3, 7) if s >= 3 else 0,
                         rand.choice(["sent", "delivered", "opened", "clicked"]),
                         s, rand.choice(SEGMENTS),
                         f"Failure stage {s}: {tone} tone. tenure={tenure}mo, engagement={engagement:.0f}, LTV=₹{ltv:.0f}",
                         d_date.isoformat(), responded, resp_type),
                    )

            # Card update flows
            if profile == "expired_card" and rand.random() > 0.4:
                flow_state = rand.choice(["completed", "completed", "completed", "abandoned", "initiated"])
                init_at = now - timedelta(days=rand.randint(1, 10))

                db.execute(
                    "INSERT INTO card_updates (id,subscriber_id,subscription_id,"
                    "session_token,old_card_id,new_card_id,flow_state,channel,"
                    "initiated_at,completed_at,abandoned_at,retry_result) "
                    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (_uuid(), sub_id, subscription_id,
                     f"sess_{_uuid()[:12]}", card_id,
                     _uuid() if flow_state == "completed" else None,
                     flow_state, rand.choice(["whatsapp", "sms", "in_app"]),
                     init_at.isoformat(),
                     (init_at + timedelta(seconds=rand.randint(60, 300))).isoformat() if flow_state == "completed" else None,
                     (init_at + timedelta(seconds=rand.randint(30, 180))).isoformat() if flow_state == "abandoned" else None,
                     rand.choice(["success", "success", "success", "failed"]) if flow_state == "completed" else None),
                )

            # Agent actions
            if profile != "healthy":
                action_date = (now - timedelta(days=rand.randint(0, 7))).isoformat()
                db.execute(
                    "INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,"
                    "action_type,action_detail,reasoning,risk_score,risk_tier,outcome,created_at) "
                    "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (_uuid(), "churn_prediction", sub_id, subscription_id,
                     "risk_scored",
                     f"Subscriber scored for upcoming renewal on {_days_from_now(renewal_days)}",
                     f"Card expiry: {exp_month}/{exp_year}, Past failures: {failure_count}, Engagement: {engagement:.0f}/100",
                     round(rand.uniform(70, 95) if profile == "expired_card" else rand.uniform(40, 75), 1),
                     "high" if profile == "expired_card" else "medium",
                     "scored", action_date),
                )

                if profile in ("churning", "expired_card"):
                    db.execute(
                        "INSERT INTO agent_actions (id,agent_name,subscriber_id,subscription_id,"
                        "action_type,action_detail,reasoning,risk_score,risk_tier,outcome,created_at) "
                        "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                        (_uuid(), "dunning", sub_id, subscription_id,
                         "dunning_sequence_started",
                         "Recovery sequence initiated after payment failure",
                         f"Segment: {'high' if tenure > 12 else 'low'}_tenure_{'high' if engagement > 50 else 'low'}_engagement. LTV: ₹{ltv:.0f}",
                         None, None,
                         rand.choice(["in_progress", "recovered", "pending"]),
                         (datetime.fromisoformat(action_date) + timedelta(hours=1)).isoformat()),
                    )

            subscriber_count += 1

    # Recovery metrics (last 30 days)
    for merchant in merchants:
        base_fails = {"saas": 8, "ott": 12}.get(merchant["business_type"], 6)
        avg_amount = {"saas": 2500, "ott": 800}.get(merchant["business_type"], 1200)

        for d in range(30, -1, -1):
            date = _days_from_now(-d)
            total_renewals = rand.randint(15, 40)
            total_failures = rand.randint(max(1, base_fails - 3), base_fails + 5)
            recovered = rand.randint(
                math.floor(total_failures * 0.3),
                math.floor(total_failures * 0.7),
            )
            prevention_saves = rand.randint(0, math.floor(recovered * 0.4))

            db.execute(
                "INSERT INTO recovery_metrics (id,merchant_id,date,total_renewals,"
                "total_failures,total_recovered,revenue_at_risk,revenue_recovered,"
                "prevention_saves,recovery_saves,discount_cost,avg_time_to_recovery,"
                "churn_rate,in_chat_completions,in_chat_attempts) "
                "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (_uuid(), merchant["id"], date, total_renewals, total_failures,
                 recovered, total_failures * avg_amount, recovered * avg_amount,
                 prevention_saves, recovered - prevention_saves,
                 round(rand.uniform(0, recovered * avg_amount * 0.05), 2),
                 round(rand.uniform(1.5, 5.5), 1),
                 round((total_failures - recovered) / total_renewals * 100, 1),
                 rand.randint(0, 5), rand.randint(1, 8)),
            )

    db.commit()
    print(f"  ✅ {subscriber_count} subscribers across {len(merchants)} merchants")
    print("  ✅ Payment histories, risk scores, dunning events, metrics seeded")
    print("🎉 Seeding complete!")


if __name__ == "__main__":
    seed()
