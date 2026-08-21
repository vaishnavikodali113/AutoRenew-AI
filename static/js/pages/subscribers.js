import { fetchSubscribers, fetchSubscriberDetail, fetchSubscriberTimeline } from '../api.js';

let currentPage = 1;
let currentRisk = '';
let currentStatus = '';
let currentSearch = '';

export async function renderSubscribers(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Subscriber Intelligence</h1>
      <p>Monitor subscriber health, churn risk scores, and full payment/dunning history.</p>
    </div>

    <div class="glass-card" style="margin-bottom: 20px;">
      <div class="filter-bar">
        <div class="search-bar" style="width: 280px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input type="text" id="sub-search-input" placeholder="Search by name or email..." value="${currentSearch}">
        </div>

        <div style="display:flex; gap:6px; margin-left:auto;">
          <button class="filter-chip ${currentRisk === '' ? 'active' : ''}" data-risk="">All Risk</button>
          <button class="filter-chip ${currentRisk === 'high' ? 'active' : ''}" data-risk="high">🔥 High Risk</button>
          <button class="filter-chip ${currentRisk === 'medium' ? 'active' : ''}" data-risk="medium">⚡ Medium Risk</button>
          <button class="filter-chip ${currentRisk === 'low' ? 'active' : ''}" data-risk="low">🟢 Low Risk</button>
        </div>
      </div>

      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>Subscriber</th>
              <th>Plan</th>
              <th>Tenure</th>
              <th>LTV</th>
              <th>Primary Card</th>
              <th>Risk Score</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="subscriber-table-body">
            <tr><td colspan="8" style="text-align:center; padding:30px; color:var(--text-muted);">Loading subscribers...</td></tr>
          </tbody>
        </table>
      </div>

      <div class="pagination" id="sub-pagination"></div>
    </div>
  `;

  // Bind events
  const searchInput = document.getElementById('sub-search-input');
  if (searchInput) {
    let timeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentSearch = e.target.value;
        currentPage = 1;
        loadData();
      }, 300);
    });
  }

  container.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      container.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentRisk = chip.dataset.risk;
      currentPage = 1;
      loadData();
    });
  });

  await loadData();
}

async function loadData() {
  const tbody = document.getElementById('subscriber-table-body');
  if (!tbody) return;

  try {
    const data = await fetchSubscribers({
      page: currentPage,
      limit: 15,
      search: currentSearch,
      risk: currentRisk,
      status: currentStatus
    });

    if (!data.subscribers || data.subscribers.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:40px;" class="empty-state"><div class="empty-icon">🔍</div>No subscribers found matching filters</td></tr>`;
      renderPagination(0, 15);
      return;
    }

    tbody.innerHTML = data.subscribers.map(sub => {
      const score = sub.risk_score != null ? Math.round(sub.risk_score) : 0;
      const tier = sub.risk_tier || 'low';

      return `
        <tr class="clickable" data-sub-id="${sub.id}">
          <td class="name-cell">
            <div>${sub.name}</div>
            <div style="font-size:0.75rem; color:var(--text-muted); font-weight:normal;">${sub.email}</div>
          </td>
          <td>${sub.plan_name || 'Standard'} (₹${sub.plan_amount || 0})</td>
          <td>${sub.tenure_months || 0} mo</td>
          <td>₹${Math.round(sub.ltv || 0).toLocaleString('en-IN')}</td>
          <td>
            <div style="font-size:0.8rem; font-weight:600; text-transform:uppercase;">${sub.network || 'card'} •••• ${sub.last4 || '****'}</div>
            <div style="font-size:0.72rem; color:var(--text-muted);">Exp: ${sub.expiry_month || '--'}/${sub.expiry_year || '--'}</div>
          </td>
          <td>
            <div class="score-bar">
              <div class="score-bar-track">
                <div class="score-bar-fill ${tier}" style="width: ${score}%;"></div>
              </div>
              <span class="score-value">${score}</span>
            </div>
            <div style="margin-top:4px;">
              <span class="risk-badge ${tier}"><span class="dot"></span>${tier}</span>
            </div>
          </td>
          <td>
            <span class="status-badge ${sub.status}">${sub.status}</span>
          </td>
          <td>
            <button class="btn btn-ghost btn-sm view-sub-btn" data-sub-id="${sub.id}">View Details</button>
          </td>
        </tr>
      `;
    }).join('');

    // Attach click events
    tbody.querySelectorAll('.clickable').forEach(row => {
      row.addEventListener('click', (e) => {
        const subId = row.dataset.subId;
        openSubscriberModal(subId);
      });
    });

    renderPagination(data.total, 15);

  } catch (err) {
    console.error('Error loading subscribers:', err);
  }
}

function renderPagination(total, limit) {
  const container = document.getElementById('sub-pagination');
  if (!container) return;

  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  let html = `
    <button ${currentPage === 1 ? 'disabled' : ''} id="prev-page-btn">← Prev</button>
    <span style="font-size:0.8rem; color:var(--text-muted);">Page ${currentPage} of ${totalPages}</span>
    <button ${currentPage === totalPages ? 'disabled' : ''} id="next-page-btn">Next →</button>
  `;
  container.innerHTML = html;

  const prev = document.getElementById('prev-page-btn');
  const next = document.getElementById('next-page-btn');
  if (prev) prev.addEventListener('click', () => { currentPage--; loadData(); });
  if (next) next.addEventListener('click', () => { currentPage++; loadData(); });
}

async function openSubscriberModal(subId) {
  const backdrop = document.getElementById('modal-backdrop');
  const content = document.getElementById('modal-content');
  if (!backdrop || !content) return;

  content.innerHTML = `<div class="empty-state"><div class="loader-spinner"></div><p style="margin-top:10px;">Loading details...</p></div>`;
  backdrop.classList.add('open');

  try {
    const [detail, timeline] = await Promise.all([
      fetchSubscriberDetail(subId),
      fetchSubscriberTimeline(subId)
    ]);

    const s = detail.subscriber;
    const card = detail.card;
    const sub = detail.subscription;
    const latestRisk = detail.riskScores && detail.riskScores[0];

    content.innerHTML = `
      <div class="modal-header">
        <h2>${s.name}</h2>
        <button class="modal-close" id="close-modal-btn">✕</button>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">
        <div style="background:rgba(0,0,0,0.15); padding:16px; border-radius:var(--radius-md);">
          <div style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase;">Subscriber Info</div>
          <div style="font-weight:600; margin-top:4px;">${s.email}</div>
          <div style="font-size:0.82rem; color:var(--text-secondary); margin-top:2px;">Phone: ${s.phone || 'N/A'}</div>
          <div style="font-size:0.82rem; color:var(--text-secondary);">Tenure: ${s.tenure_months} months | LTV: ₹${Math.round(s.ltv).toLocaleString('en-IN')}</div>
          <div style="font-size:0.82rem; color:var(--text-secondary);">Engagement Score: ${s.engagement_score.toFixed(0)}/100</div>
        </div>

        <div style="background:rgba(0,0,0,0.15); padding:16px; border-radius:var(--radius-md);">
          <div style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase;">Subscription & Card</div>
          <div style="font-weight:600; margin-top:4px;">${sub ? sub.plan_name : 'No active plan'} (₹${sub ? sub.plan_amount : 0})</div>
          <div style="font-size:0.82rem; color:var(--text-secondary); margin-top:2px;">Next Renewal: ${sub ? sub.next_renewal_date : 'N/A'}</div>
          <div style="font-size:0.82rem; color:var(--text-secondary);">Card: ${(card ? card.network : '').toUpperCase()} •••• ${card ? card.last4 : '****'} (Exp: ${card ? card.expiry_month : ''}/${card ? card.expiry_year : ''})</div>
          <div style="margin-top:6px;"><span class="risk-badge ${latestRisk ? latestRisk.tier : 'low'}">Risk: ${latestRisk ? latestRisk.score : 0}/100</span></div>
        </div>
      </div>

      <div class="section-title">
        <div class="icon">📜</div>
        <span>Recovery & Activity Timeline</span>
      </div>

      <div class="timeline" style="max-height:300px; overflow-y:auto; padding-right:10px;">
        ${timeline.timeline.length === 0 ? '<div class="empty-state">No events recorded</div>' : timeline.timeline.map(ev => `
          <div class="timeline-item ${ev.status === 'success' ? 'success' : ev.status === 'failed' ? 'failed' : 'warning'}">
            <div class="timeline-time">${new Date(ev.timestamp).toLocaleString()}</div>
            <div class="timeline-title">${ev.title}</div>
            <div class="timeline-detail">${ev.detail || ''} ${ev.reasoning ? `<div style="font-size:0.72rem; color:var(--text-accent); margin-top:2px;">💡 ${ev.reasoning}</div>` : ''}</div>
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('close-modal-btn')?.addEventListener('click', () => {
      backdrop.classList.remove('open');
    });

  } catch (err) {
    console.error('Error opening modal:', err);
  }
}
