"""REST API routes for the Recovery Suite."""
import json, queue, threading
from flask import Blueprint, request, jsonify, Response

api = Blueprint("api", __name__)
_orchestrator = None  # set at init


def init_routes(orchestrator):
    global _orchestrator
    _orchestrator = orchestrator
    return api


# ─── Dashboard ──────────────────────────────────────────────
@api.route("/api/dashboard/overview")
def dashboard_overview():
    from server.db.database import query_all, query_one
    mid = request.args.get("merchant_id")
    clause = "AND merchant_id=?" if mid else ""
    params = (mid,) if mid else ()

    metrics = query_all(
        f"SELECT * FROM recovery_metrics WHERE date >= date('now','-30 days') {clause} ORDER BY date DESC", params)

    t = {"renewals": 0, "failures": 0, "recovered": 0, "risk": 0.0, "rev": 0.0,
         "prev": 0, "rec": 0, "disc": 0.0, "chat_c": 0, "chat_a": 0}
    for m in metrics:
        t["renewals"] += m["total_renewals"]; t["failures"] += m["total_failures"]
        t["recovered"] += m["total_recovered"]; t["risk"] += m["revenue_at_risk"]
        t["rev"] += m["revenue_recovered"]; t["prev"] += m["prevention_saves"]
        t["rec"] += m["recovery_saves"]; t["disc"] += m["discount_cost"]
        t["chat_c"] += m["in_chat_completions"]; t["chat_a"] += m["in_chat_attempts"]

    avg_ttr = sum(m["avg_time_to_recovery"] for m in metrics) / len(metrics) if metrics else 0

    return jsonify({"kpis": {
        "involuntaryChurnRate": round((t["failures"] - t["recovered"]) / t["renewals"] * 100, 1) if t["renewals"] else 0,
        "grossRevenueRecovered": t["rev"], "revenueAtRisk": t["risk"],
        "recoveryRate": round(t["recovered"] / t["failures"] * 100, 1) if t["failures"] else 0,
        "preventionSplit": round(t["prev"] / t["recovered"] * 100, 1) if t["recovered"] else 0,
        "discountAdjustedMargin": t["rev"] - t["disc"], "discountCost": t["disc"],
        "inChatCompletionRate": round(t["chat_c"] / t["chat_a"] * 100, 1) if t["chat_a"] else 0,
        "avgTimeToRecovery": round(avg_ttr, 1),
        "totalFailures": t["failures"], "totalRecovered": t["recovered"], "totalRenewals": t["renewals"],
    }, "period": "30 days"})


@api.route("/api/dashboard/metrics")
def dashboard_metrics():
    from server.db.database import query_all
    days = int(request.args.get("days", 30))
    mid = request.args.get("merchant_id")
    clause = "AND merchant_id=?" if mid else ""
    params = (days, mid) if mid else (days,)

    metrics = query_all(
        f"SELECT date, SUM(total_renewals) as renewals, SUM(total_failures) as failures, "
        f"SUM(total_recovered) as recovered, SUM(revenue_at_risk) as revenue_at_risk, "
        f"SUM(revenue_recovered) as revenue_recovered, SUM(prevention_saves) as prevention_saves, "
        f"SUM(recovery_saves) as recovery_saves, SUM(discount_cost) as discount_cost, "
        f"AVG(churn_rate) as churn_rate, SUM(in_chat_completions) as in_chat_completions, "
        f"SUM(in_chat_attempts) as in_chat_attempts "
        f"FROM recovery_metrics WHERE date >= date('now','-' || ? || ' days') {clause} "
        f"GROUP BY date ORDER BY date ASC", params)
    return jsonify({"metrics": metrics, "days": days})


@api.route("/api/dashboard/funnel")
def dashboard_funnel():
    from server.db.database import query_one
    t = query_one(
        "SELECT SUM(total_renewals) as total_renewals, SUM(total_failures) as total_failures, "
        "SUM(total_recovered) as total_recovered, SUM(prevention_saves) as prevention_saves "
        "FROM recovery_metrics WHERE date >= date('now','-30 days')")
    c = query_one("SELECT COUNT(DISTINCT subscriber_id) as count FROM dunning_events WHERE sent_at >= datetime('now','-30 days')")
    return jsonify({"funnel": [
        {"stage": "Total Renewals", "count": (t or {}).get("total_renewals", 0)},
        {"stage": "Payment Failures", "count": (t or {}).get("total_failures", 0)},
        {"stage": "Contacted", "count": (c or {}).get("count", 0)},
        {"stage": "Recovered", "count": (t or {}).get("total_recovered", 0)},
        {"stage": "Prevention Saves", "count": (t or {}).get("prevention_saves", 0)},
    ]})


# ─── Subscribers ────────────────────────────────────────────
@api.route("/api/subscribers")
def list_subscribers():
    from server.db.database import query_all, query_one
    page = int(request.args.get("page", 1))
    limit = int(request.args.get("limit", 20))
    offset = (page - 1) * limit
    search = request.args.get("search", "")
    risk_f = request.args.get("risk")
    status_f = request.args.get("status")

    where, params = "1=1", []
    if search:
        where += " AND (s.name LIKE ? OR s.email LIKE ?)"
        params += [f"%{search}%", f"%{search}%"]
    if status_f:
        where += " AND s.status=?"
        params.append(status_f)

    risk_clause = f"AND rs.tier='{risk_f}'" if risk_f else ""

    rows = query_all(
        f"SELECT s.*, c.last4, c.network, c.expiry_month, c.expiry_year, "
        f"sub.plan_name, sub.plan_amount, sub.status as sub_status, sub.next_renewal_date, sub.id as subscription_id, "
        f"rs.score as risk_score, rs.tier as risk_tier, rs.factors as risk_factors, "
        f"m.name as merchant_name "
        f"FROM subscribers s "
        f"LEFT JOIN cards c ON c.subscriber_id=s.id AND c.is_primary=1 "
        f"LEFT JOIN subscriptions sub ON sub.subscriber_id=s.id "
        f"LEFT JOIN (SELECT subscriber_id, score, tier, factors, ROW_NUMBER() OVER (PARTITION BY subscriber_id ORDER BY scored_at DESC) as rn FROM risk_scores) rs ON rs.subscriber_id=s.id AND rs.rn=1 "
        f"LEFT JOIN merchants m ON s.merchant_id=m.id "
        f"WHERE {where} {risk_clause} "
        f"ORDER BY COALESCE(rs.score,0) DESC, s.name ASC LIMIT ? OFFSET ?",
        tuple(params) + (limit, offset))

    total = query_one(
        f"SELECT COUNT(*) as count FROM subscribers s "
        f"LEFT JOIN (SELECT subscriber_id, tier, ROW_NUMBER() OVER (PARTITION BY subscriber_id ORDER BY scored_at DESC) as rn FROM risk_scores) rs ON rs.subscriber_id=s.id AND rs.rn=1 "
        f"WHERE {where} {risk_clause}", tuple(params))
    return jsonify({"subscribers": rows, "total": (total or {}).get("count", 0), "page": page, "limit": limit})


@api.route("/api/subscribers/<sub_id>")
def get_subscriber(sub_id):
    from server.db.database import query_all, query_one
    s = query_one("SELECT s.*, m.name as merchant_name FROM subscribers s LEFT JOIN merchants m ON s.merchant_id=m.id WHERE s.id=?", (sub_id,))
    if not s:
        return jsonify({"error": "Not found"}), 404
    return jsonify({
        "subscriber": s,
        "card": query_one("SELECT * FROM cards WHERE subscriber_id=? AND is_primary=1", (sub_id,)),
        "subscription": query_one("SELECT * FROM subscriptions WHERE subscriber_id=?", (sub_id,)),
        "riskScores": query_all("SELECT * FROM risk_scores WHERE subscriber_id=? ORDER BY scored_at DESC LIMIT 5", (sub_id,)),
        "payments": query_all("SELECT * FROM payment_attempts WHERE subscriber_id=? ORDER BY attempted_at DESC LIMIT 20", (sub_id,)),
        "dunning": query_all("SELECT * FROM dunning_events WHERE subscriber_id=? ORDER BY sent_at DESC", (sub_id,)),
        "cardUpdates": query_all("SELECT * FROM card_updates WHERE subscriber_id=? ORDER BY initiated_at DESC", (sub_id,)),
        "actions": query_all("SELECT * FROM agent_actions WHERE subscriber_id=? ORDER BY created_at DESC", (sub_id,)),
    })


@api.route("/api/subscribers/<sub_id>/timeline")
def subscriber_timeline(sub_id):
    from server.db.database import query_all
    events = []
    for p in query_all("SELECT * FROM payment_attempts WHERE subscriber_id=? ORDER BY attempted_at DESC LIMIT 20", (sub_id,)):
        events.append({"type": "payment", "timestamp": p["attempted_at"],
                       "title": "Payment Successful" if p["status"] == "success" else "Payment Failed",
                       "detail": f"Reason: {p['failure_reason']}" if p["status"] == "failed" else f"₹{p['amount']} charged",
                       "status": p["status"], "amount": p["amount"]})
    for d in query_all("SELECT * FROM dunning_events WHERE subscriber_id=? ORDER BY sent_at DESC", (sub_id,)):
        events.append({"type": "dunning", "timestamp": d["sent_at"],
                       "title": f"{d['channel'].upper()} — {d['tone']}",
                       "detail": d["message_preview"], "status": d["status"],
                       "discount": f"{d['discount_offered']}% discount" if d["discount_offered"] else None})
    for a in query_all("SELECT * FROM agent_actions WHERE subscriber_id=? ORDER BY created_at DESC", (sub_id,)):
        events.append({"type": "agent_action", "timestamp": a["created_at"],
                       "title": f"{a['agent_name']}: {a['action_type']}",
                       "detail": a["action_detail"], "reasoning": a["reasoning"],
                       "riskScore": a["risk_score"], "riskTier": a["risk_tier"], "outcome": a["outcome"]})
    for cu in query_all("SELECT * FROM card_updates WHERE subscriber_id=? ORDER BY initiated_at DESC", (sub_id,)):
        events.append({"type": "card_update", "timestamp": cu["initiated_at"],
                       "title": f"Card Update — {cu['flow_state']}",
                       "detail": f"Channel: {cu['channel']}. {('Retry: ' + cu['retry_result']) if cu['retry_result'] else ''}",
                       "status": cu["flow_state"]})
    events.sort(key=lambda e: e["timestamp"], reverse=True)
    return jsonify({"timeline": events})


# ─── Agents ─────────────────────────────────────────────────
@api.route("/api/agents/status")
def agents_status():
    return jsonify(_orchestrator.get_agent_statuses())


@api.route("/api/agents/run-cycle", methods=["POST"])
def run_cycle():
    data = request.get_json(force=True, silent=True) or {}
    agent = data.get("agent", "all")
    if agent == "churn_prediction":
        result = _orchestrator.churn_agent.run_cycle(14)
    elif agent == "dunning":
        result = _orchestrator.dunning_agent.run_cycle()
    elif agent == "card_update":
        result = _orchestrator.card_update_agent.run_cycle()
    elif agent == "all":
        result = _orchestrator.run_full_cycle()
    else:
        return jsonify({"error": "Invalid agent"}), 400
    return jsonify(result)


@api.route("/api/agents/activity")
def agent_activity():
    from server.db.database import query_all
    limit = int(request.args.get("limit", 50))
    agent = request.args.get("agent")
    clause = "WHERE aa.agent_name=?" if agent else ""
    params = (agent, limit) if agent else (limit,)
    actions = query_all(
        f"SELECT aa.*, s.name as subscriber_name, s.email FROM agent_actions aa "
        f"LEFT JOIN subscribers s ON aa.subscriber_id=s.id {clause} "
        f"ORDER BY aa.created_at DESC LIMIT ?", params)
    return jsonify({"actions": actions})


# ─── Recovery ───────────────────────────────────────────────
@api.route("/api/recovery/segments")
def recovery_segments():
    from server.db.database import query_all
    segs = query_all(
        "SELECT segment, COUNT(*) as total, "
        "SUM(CASE WHEN status IN ('delivered','opened','clicked') THEN 1 ELSE 0 END) as engaged, "
        "SUM(CASE WHEN response_type='clicked' OR response_type='replied' THEN 1 ELSE 0 END) as converted, "
        "AVG(discount_offered) as avg_discount, SUM(discount_offered) as total_discount_cost "
        "FROM dunning_events WHERE segment IS NOT NULL GROUP BY segment ORDER BY total DESC")
    return jsonify({"segments": segs})


@api.route("/api/recovery/discount-log")
def discount_log():
    from server.db.database import query_all
    log = query_all(
        "SELECT de.*, s.name as subscriber_name, s.ltv, s.engagement_score, s.tenure_months, "
        "sub.plan_name, sub.plan_amount "
        "FROM dunning_events de JOIN subscribers s ON de.subscriber_id=s.id "
        "LEFT JOIN subscriptions sub ON de.subscription_id=sub.id "
        "WHERE de.discount_offered > 0 ORDER BY de.sent_at DESC LIMIT 50")
    return jsonify({"log": log})


@api.route("/api/recovery/channel-performance")
def channel_perf():
    from server.db.database import query_all
    ch = query_all(
        "SELECT channel, COUNT(*) as total_sent, "
        "SUM(CASE WHEN status IN ('delivered','opened','clicked') THEN 1 ELSE 0 END) as delivered, "
        "SUM(CASE WHEN response_type='opened' THEN 1 ELSE 0 END) as opened, "
        "SUM(CASE WHEN response_type='clicked' OR response_type='replied' THEN 1 ELSE 0 END) as acted "
        "FROM dunning_events GROUP BY channel")
    return jsonify({"channels": ch})


# ─── Simulation ─────────────────────────────────────────────
@api.route("/api/simulation/start", methods=["POST"])
def start_simulation():
    _orchestrator.run_simulation()
    return jsonify({"status": "started", "message": "Listen on /api/events for updates."})


# ─── SSE ────────────────────────────────────────────────────
@api.route("/api/events")
def sse_events():
    q = queue.Queue()

    def listener(event):
        q.put(event)

    unsub = _orchestrator.on_event(listener)

    def stream():
        yield f"data: {json.dumps({'type': 'connected'})}\n\n"
        try:
            while True:
                try:
                    event = q.get(timeout=30)
                    yield f"data: {json.dumps(event)}\n\n"
                except queue.Empty:
                    yield ": keepalive\n\n"
        except GeneratorExit:
            unsub()

    return Response(stream(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "Connection": "keep-alive"})


# ─── Merchants ──────────────────────────────────────────────
@api.route("/api/merchants")
def list_merchants():
    from server.db.database import query_all
    return jsonify({"merchants": query_all("SELECT * FROM merchants ORDER BY name")})
