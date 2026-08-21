import { fetchAgentStatus, runAgentCycle, fetchAgentActivity } from '../api.js';

export async function renderAgents(container) {
  container.innerHTML = `
    <div class="page-header" style="display:flex; justify-content:space-between; align-items:flex-end;">
      <div>
        <h1>Agent Control Center</h1>
        <p>Monitor autonomous decision engine statuses, run manual cycles, and audit agent rationale.</p>
      </div>
      <button class="btn btn-primary" id="run-all-agents-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        <span>Run All Agents Cycle</span>
      </button>
    </div>

    <div class="grid-3" id="agent-cards-container">
      <div class="agent-card"><div class="empty-state">Loading agents...</div></div>
      <div class="agent-card"></div>
      <div class="agent-card"></div>
    </div>

    <div class="glass-card" style="margin-bottom:28px;">
      <div class="section-title">
        <div class="icon">🔄</div>
        <span>Three-Agent Closed-Loop Orchestration</span>
      </div>
      <div style="padding:20px; text-align:center; background:rgba(0,0,0,0.15); border-radius:var(--radius-md);">
        <div style="display:flex; justify-content:space-around; align-items:center; flex-wrap:wrap; gap:16px;">
          <div style="background:var(--bg-card); padding:16px; border-radius:var(--radius-md); border:1px solid var(--purple-500); width:200px;">
            <div style="font-size:0.75rem; color:var(--purple-400); font-weight:700;">AGENT 1</div>
            <div style="font-weight:700; margin-top:4px;">Churn Prediction</div>
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Pre-failure score & nudge</div>
          </div>
          <div style="color:var(--text-muted); font-size:1.4rem;">➔</div>
          <div style="background:var(--bg-card); padding:16px; border-radius:var(--radius-md); border:1px solid var(--pink-500); width:200px;">
            <div style="font-size:0.75rem; color:var(--pink-400); font-weight:700;">AGENT 2</div>
            <div style="font-weight:700; margin-top:4px;">Lifecycle Dunning</div>
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">Adaptive recovery sequence</div>
          </div>
          <div style="color:var(--text-muted); font-size:1.4rem;">➔</div>
          <div style="background:var(--bg-card); padding:16px; border-radius:var(--radius-md); border:1px solid var(--blue-500); width:200px;">
            <div style="font-size:0.75rem; color:var(--blue-500); font-weight:700;">AGENT 3</div>
            <div style="font-weight:700; margin-top:4px;">Card-Update-in-Chat</div>
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">One-tap in-thread fix</div>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card">
      <div class="section-title">
        <div class="icon">🔍</div>
        <span>Autonomous Decision Audit Log</span>
      </div>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>Agent</th>
              <th>Subscriber</th>
              <th>Action Type</th>
              <th>Action Details & Rationale</th>
              <th>Risk Tier</th>
              <th>Outcome</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody id="agent-audit-table-body">
            <tr><td colspan="7" style="text-align:center; padding:30px;">Loading audit logs...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Attach run all button
  const runAllBtn = document.getElementById('run-all-agents-btn');
  if (runAllBtn) {
    runAllBtn.addEventListener('click', async () => {
      runAllBtn.disabled = true;
      runAllBtn.innerHTML = `<span>Running full cycle...</span>`;
      try {
        await runAgentCycle('all');
        showToast('All agents executed successfully!', 'success');
        await loadAgentData();
      } catch (err) {
        showToast('Error executing agents', 'error');
      } finally {
        runAllBtn.disabled = false;
        runAllBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>Run All Agents Cycle</span>
        `;
      }
    });
  }

  await loadAgentData();
}

async function loadAgentData() {
  try {
    const [statusData, activityData] = await Promise.all([
      fetchAgentStatus(),
      fetchAgentActivity(null, 30)
    ]);

    // Render Agent Cards
    const container = document.getElementById('agent-cards-container');
    if (container && statusData.agents) {
      container.innerHTML = statusData.agents.map(ag => {
        let statsHtml = '';
        if (ag.name === 'churn_prediction') {
          statsHtml = `
            <div class="agent-stat"><div class="agent-stat-label">Scored</div><div class="agent-stat-value">${ag.stats.scored || 0}</div></div>
            <div class="agent-stat"><div class="agent-stat-label">High Risk</div><div class="agent-stat-value" style="color:var(--red-500);">${ag.stats.high || 0}</div></div>
          `;
        } else if (ag.name === 'dunning') {
          statsHtml = `
            <div class="agent-stat"><div class="agent-stat-label">Messaged</div><div class="agent-stat-value">${ag.stats.messaged || 0}</div></div>
            <div class="agent-stat"><div class="agent-stat-label">Discounts</div><div class="agent-stat-value" style="color:var(--yellow-500);">${ag.stats.discounts || 0}</div></div>
          `;
        } else {
          statsHtml = `
            <div class="agent-stat"><div class="agent-stat-label">Initiated</div><div class="agent-stat-value">${ag.stats.initiated || 0}</div></div>
            <div class="agent-stat"><div class="agent-stat-label">Completed</div><div class="agent-stat-value" style="color:var(--green-500);">${ag.stats.completed || 0}</div></div>
          `;
        }

        const iconClass = ag.name === 'churn_prediction' ? 'prediction' : ag.name === 'dunning' ? 'dunning' : 'card-update';
        const iconEmoji = ag.name === 'churn_prediction' ? '🔮' : ag.name === 'dunning' ? '📩' : '💳';

        return `
          <div class="agent-card">
            <div class="agent-header">
              <div class="agent-icon ${iconClass}">${iconEmoji}</div>
              <span class="status-badge ${ag.status}">${ag.status}</span>
            </div>
            <div class="agent-name">${ag.displayName}</div>
            <div class="agent-desc">${ag.description}</div>
            <div class="agent-stats">
              ${statsHtml}
            </div>
            <div style="margin-top:16px; display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:0.7rem; color:var(--text-muted);">Last run: ${ag.lastRun ? new Date(ag.lastRun).toLocaleTimeString() : 'Never'}</span>
              <button class="btn btn-ghost btn-sm run-single-agent-btn" data-agent-name="${ag.name}">Run Agent</button>
            </div>
          </div>
        `;
      }).join('');

      // Attach single agent run listeners
      container.querySelectorAll('.run-single-agent-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const agentName = btn.dataset.agentName;
          btn.disabled = true;
          btn.textContent = 'Running...';
          try {
            await runAgentCycle(agentName);
            showToast(`${agentName} cycle completed!`, 'success');
            await loadAgentData();
          } catch (err) {
            showToast('Failed to run agent cycle', 'error');
          } finally {
            btn.disabled = false;
            btn.textContent = 'Run Agent';
          }
        });
      });
    }

    // Render Audit Table
    const auditTbody = document.getElementById('agent-audit-table-body');
    if (auditTbody && activityData.actions) {
      if (activityData.actions.length === 0) {
        auditTbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:30px;" class="empty-state">No agent decisions logged yet</td></tr>`;
      } else {
        auditTbody.innerHTML = activityData.actions.map(act => `
          <tr>
            <td><span class="channel-badge ${act.agent_name === 'churn_prediction' ? 'email' : act.agent_name === 'dunning' ? 'sms' : 'whatsapp'}">${act.agent_name}</span></td>
            <td class="name-cell">${act.subscriber_name || 'System Subscriber'}</td>
            <td style="font-weight:600; font-size:0.8rem;">${act.action_type}</td>
            <td>
              <div style="font-weight:500;">${act.action_detail}</div>
              <div style="font-size:0.75rem; color:var(--text-accent); margin-top:2px;">💡 ${act.reasoning || 'Executed standard heuristic strategy'}</div>
            </td>
            <td>${act.risk_tier ? `<span class="risk-badge ${act.risk_tier}">${act.risk_tier}</span>` : '--'}</td>
            <td><span class="status-badge ${act.outcome === 'recovered' || act.outcome === 'sent' ? 'active' : 'idle'}">${act.outcome}</span></td>
            <td style="font-size:0.75rem; color:var(--text-muted);">${new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
          </tr>
        `).join('');
      }
    }

  } catch (err) {
    console.error('Error loading agent data:', err);
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}
