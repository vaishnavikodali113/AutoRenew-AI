/**
 * API client for Razorpay Subscription Recovery Suite backend.
 */

export async function fetchOverview(merchantId = null) {
  const url = merchantId ? `/api/dashboard/overview?merchant_id=${merchantId}` : '/api/dashboard/overview';
  const res = await fetch(url);
  return res.json();
}

export async function fetchMetrics(days = 30, merchantId = null) {
  let url = `/api/dashboard/metrics?days=${days}`;
  if (merchantId) url += `&merchant_id=${merchantId}`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchFunnel() {
  const res = await fetch('/api/dashboard/funnel');
  return res.json();
}

export async function fetchSubscribers(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page);
  if (params.limit) query.append('limit', params.limit);
  if (params.search) query.append('search', params.search);
  if (params.risk) query.append('risk', params.risk);
  if (params.status) query.append('status', params.status);

  const res = await fetch(`/api/subscribers?${query.toString()}`);
  return res.json();
}

export async function fetchSubscriberDetail(id) {
  const res = await fetch(`/api/subscribers/${id}`);
  return res.json();
}

export async function fetchSubscriberTimeline(id) {
  const res = await fetch(`/api/subscribers/${id}/timeline`);
  return res.json();
}

export async function fetchAgentStatus() {
  const res = await fetch('/api/agents/status');
  return res.json();
}

export async function runAgentCycle(agent = 'all') {
  const res = await fetch('/api/agents/run-cycle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent })
  });
  return res.json();
}

export async function fetchAgentActivity(agent = null, limit = 50) {
  let url = `/api/agents/activity?limit=${limit}`;
  if (agent) url += `&agent=${agent}`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchRecoverySegments() {
  const res = await fetch('/api/recovery/segments');
  return res.json();
}

export async function fetchDiscountLog() {
  const res = await fetch('/api/recovery/discount-log');
  return res.json();
}

export async function fetchChannelPerformance() {
  const res = await fetch('/api/recovery/channel-performance');
  return res.json();
}

export async function startSimulation() {
  const res = await fetch('/api/simulation/start', { method: 'POST' });
  return res.json();
}

export async function fetchMerchants() {
  const res = await fetch('/api/merchants');
  return res.json();
}
