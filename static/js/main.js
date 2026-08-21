import { fetchSubscribers, fetchSubscriberDetail, startSimulation } from './api.js';

let currentRiskFilter = '';
let currentSearchQuery = '';

document.addEventListener('DOMContentLoaded', () => {
  initSmoothScroll();
  initInteractiveChatDemo();
  initROICalculator();
  initLiveIntelligenceTable();
  initSimulationTriggers();
});

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

/* ─── 1. Interactive Chat Demo Simulator ───────────────────── */
function initInteractiveChatDemo() {
  const btnUpdate = document.getElementById('btn-update-card');
  const btnRemind = document.getElementById('btn-remind-later');
  const messagesContainer = document.getElementById('interactive-chat-messages');

  if (!btnUpdate || !messagesContainer) return;

  btnUpdate.addEventListener('click', async () => {
    btnUpdate.disabled = true;
    if (btnRemind) btnRemind.disabled = true;

    // Add user message
    addChatMessage(messagesContainer, 'user', 'Update Card Now');
    updateFlowStep('step-auth');

    await delay(1000);
    addChatMessage(messagesContainer, 'bot', '🔒 Opening secure Razorpay Card Vault form in-chat...');
    updateFlowStep('step-token');

    await delay(1200);
    addChatMessage(messagesContainer, 'system', '✅ Card tokenized (tok_8f92a10) via RBI-compliant vault');
    updateFlowStep('step-retry');

    await delay(1400);
    addChatMessage(messagesContainer, 'bot', 'Retrying charge of ₹999 on new token...');

    await delay(1200);
    addChatMessage(messagesContainer, 'system', '✅ Charge ₹999 Successful! Subscription Active 🎉');
    addChatMessage(messagesContainer, 'bot', 'Your subscription is active with no app/website hop needed. Have a great day!');

    const reasoning = document.getElementById('agent-reasoning');
    if (reasoning) {
      reasoning.innerHTML = `
        <div class="reasoning-title" style="color:var(--green-500);">✅ Closed-Loop Recovery Successful</div>
        <div class="reasoning-body">
          Card update tokenized directly inside chat. Immediate charge retry succeeded. Total time: 4.8 seconds. Drop-off avoided!
        </div>
      `;
    }
  });

  if (btnRemind) {
    btnRemind.addEventListener('click', () => {
      addChatMessage(messagesContainer, 'user', 'Remind Later');
      setTimeout(() => {
        addChatMessage(messagesContainer, 'bot', 'Understood! We will send a friendly reminder 24 hours before your renewal attempt.');
      }, 600);
    });
  }
}

function addChatMessage(container, type, text) {
  const msg = document.createElement('div');
  msg.className = `chat-msg ${type}`;
  msg.innerHTML = text;
  container.appendChild(msg);
  container.scrollTop = container.scrollHeight;
}

function updateFlowStep(activeStepId) {
  const steps = ['step-init', 'step-auth', 'step-token', 'step-retry'];
  let reached = true;
  steps.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === activeStepId) {
      el.className = 'flow-step-item active';
      reached = false;
    } else if (reached) {
      el.className = 'flow-step-item done';
    } else {
      el.className = 'flow-step-item';
    }
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/* ─── 2. ROI Calculator ───────────────────────────────────── */
function initROICalculator() {
  const mrrRange = document.getElementById('mrr-range');
  const failRange = document.getElementById('fail-range');
  const baseRange = document.getElementById('base-range');

  if (!mrrRange) return;

  function calculate() {
    const mrr = parseFloat(mrrRange.value);
    const failRate = parseFloat(failRange.value) / 100;
    const baseRecovery = parseFloat(baseRange.value) / 100;

    document.getElementById('mrr-val').textContent = `₹${(mrr / 100000).toFixed(1)} Lakhs`;
    document.getElementById('fail-val').textContent = `${(failRate * 100).toFixed(1)}%`;
    document.getElementById('base-val').textContent = `${(baseRecovery * 100).toFixed(0)}%`;

    const annualFailures = mrr * 12 * failRate;
    const annualUnrecovered = annualFailures * (1 - baseRecovery);

    // Agent suite typical uplift +28%
    const agentRecoveryRate = Math.min(0.85, baseRecovery + 0.28);
    const annualSaved = annualFailures * (agentRecoveryRate - baseRecovery);

    document.getElementById('res-risk').textContent = `₹${Math.round(annualUnrecovered).toLocaleString('en-IN')}`;
    document.getElementById('res-saved').textContent = `₹${Math.round(annualSaved).toLocaleString('en-IN')}`;
    document.getElementById('res-roi').textContent = `${Math.round((annualSaved / (mrr * 0.02)) * 100)}%`;
  }

  mrrRange.addEventListener('input', calculate);
  failRange.addEventListener('input', calculate);
  baseRange.addEventListener('input', calculate);
  calculate();

  const heroCalcBtn = document.getElementById('hero-calc-btn');
  if (heroCalcBtn) {
    heroCalcBtn.addEventListener('click', () => {
      document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
}

/* ─── 3. Live Intelligence Table ──────────────────────────── */
async function initLiveIntelligenceTable() {
  const searchInput = document.getElementById('intel-search-input');
  const chips = document.querySelectorAll('.filter-chips .filter-chip');

  if (searchInput) {
    let timeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentSearchQuery = e.target.value;
        loadIntelTable();
      }, 300);
    });
  }

  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentRiskFilter = chip.dataset.risk;
      loadIntelTable();
    });
  });

  await loadIntelTable();
}

async function loadIntelTable() {
  const tbody = document.getElementById('intel-table-body');
  if (!tbody) return;

  try {
    const data = await fetchSubscribers({
      page: 1,
      limit: 10,
      search: currentSearchQuery,
      risk: currentRiskFilter
    });

    if (!data.subscribers || data.subscribers.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px;">No subscribers found matching query</td></tr>`;
      return;
    }

    tbody.innerHTML = data.subscribers.map(sub => {
      const score = sub.risk_score != null ? Math.round(sub.risk_score) : 0;
      const tier = sub.risk_tier || 'low';

      return `
        <tr class="clickable" data-sub-id="${sub.id}">
          <td>
            <strong>${sub.name}</strong>
            <div style="font-size:0.75rem; color:var(--text-muted);">${sub.email}</div>
          </td>
          <td>${sub.plan_name || 'Standard'} (₹${sub.plan_amount || 0})</td>
          <td>${sub.tenure_months || 0} mo</td>
          <td>₹${Math.round(sub.ltv || 0).toLocaleString('en-IN')}</td>
          <td>${sub.expiry_month || '--'}/${sub.expiry_year || '--'}</td>
          <td>
            <span class="risk-badge ${tier}">${tier} (${score}/100)</span>
          </td>
          <td>
            <span style="font-size:0.78rem; font-weight:700; color:${sub.status === 'active' ? 'var(--green-500)' : 'var(--yellow-500)'}">
              ${sub.status.toUpperCase()}
            </span>
          </td>
          <td>
            <button class="btn btn-sm btn-hero-secondary inspect-sub-btn" data-sub-id="${sub.id}">Inspect</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.clickable').forEach(row => {
      row.addEventListener('click', () => {
        openModal(row.dataset.subId);
      });
    });

  } catch (err) {
    console.error('Error loading intelligence table:', err);
  }
}

async function openModal(subId) {
  const backdrop = document.getElementById('modal-backdrop');
  const content = document.getElementById('modal-content');
  if (!backdrop || !content) return;

  content.innerHTML = `<div style="text-align:center; padding:40px;">Loading details...</div>`;
  backdrop.classList.add('open');

  try {
    const data = await fetchSubscriberDetail(subId);
    const s = data.subscriber;
    const sub = data.subscription;
    const card = data.card;

    content.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
        <h2 style="font-size:1.3rem; font-weight:800;">${s.name}</h2>
        <button id="modal-close-btn" style="font-size:1.4rem; cursor:pointer; color:var(--text-muted);">✕</button>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:20px;">
        <div style="background:var(--bg-gradient); padding:16px; border-radius:12px;">
          <div style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">SUBSCRIBER METRICS</div>
          <div style="font-size:0.9rem; font-weight:600; margin-top:4px;">${s.email}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Tenure: ${s.tenure_months} mo | LTV: ₹${Math.round(s.ltv).toLocaleString('en-IN')}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Engagement Score: ${s.engagement_score.toFixed(0)}/100</div>
        </div>

        <div style="background:var(--bg-gradient); padding:16px; border-radius:12px;">
          <div style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">PAYMENT INSTRUMENT</div>
          <div style="font-size:0.9rem; font-weight:600; margin-top:4px;">${card ? card.network.toUpperCase() : 'Card'} •••• ${card ? card.last4 : '****'}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Expiry: ${card ? card.expiry_month : '--'}/${card ? card.expiry_year : '--'}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">Bank: ${card ? card.issuing_bank : 'N/A'}</div>
        </div>
      </div>

      <h3 style="font-size:0.95rem; font-weight:700; margin-bottom:10px;">Recent Agent Audit Actions</h3>
      <div style="display:flex; flex-direction:column; gap:8px; max-height:220px; overflow-y:auto;">
        ${data.actions.length === 0 ? '<div style="font-size:0.8rem; color:var(--text-muted);">No agent actions logged yet</div>' : data.actions.map(a => `
          <div style="padding:10px; background:rgba(0,0,0,0.03); border-radius:8px; font-size:0.8rem;">
            <strong>${a.agent_name}</strong>: ${a.action_detail}
            <div style="font-size:0.72rem; color:var(--purple-600); margin-top:2px;">💡 ${a.reasoning}</div>
          </div>
        `).join('')}
      </div>
    `;

    document.getElementById('modal-close-btn')?.addEventListener('click', () => {
      backdrop.classList.remove('open');
    });

  } catch (err) {
    console.error('Modal error:', err);
  }
}

/* ─── 4. Simulation Triggers ──────────────────────────────── */
function initSimulationTriggers() {
  const navSimBtn = document.getElementById('nav-sim-btn');
  const heroDemoBtn = document.getElementById('hero-demo-btn');
  const calcSimBtn = document.getElementById('calc-run-sim-btn');

  const runSim = async (btn) => {
    if (btn) btn.disabled = true;
    try {
      await startSimulation();
      showToast('Live Agent Simulation started! Scroll to Chat Demo.', 'info');
      document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      showToast('Simulation failed to launch', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  if (navSimBtn) navSimBtn.addEventListener('click', () => runSim(navSimBtn));
  if (heroDemoBtn) heroDemoBtn.addEventListener('click', () => {
    document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
  });
  if (calcSimBtn) calcSimBtn.addEventListener('click', () => runSim(calcSimBtn));
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.style.cssText = `
    padding: 12px 20px;
    background: #111827;
    color: #fff;
    border-radius: 12px;
    font-size: 0.85rem;
    font-weight: 600;
    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    border-left: 4px solid ${type === 'error' ? '#EF4444' : '#10B981'};
    margin-top: 8px;
    animation: fadeIn 0.3s ease;
  `;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
