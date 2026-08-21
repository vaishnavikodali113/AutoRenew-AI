import { startSimulation } from '../api.js';

export function renderSimulation(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Live Recovery Simulation Showcase</h1>
      <p>Watch the three-agent suite execute the full closed-loop lifecycle in real time: predict → prevent → recover → convert.</p>
    </div>

    <div class="glass-card" style="margin-bottom:24px;">
      <div class="sim-controls">
        <button class="btn btn-primary" id="start-sim-btn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>Start Live Simulation</span>
        </button>

        <div style="margin-left:auto; display:flex; align-items:center; gap:16px;">
          <span style="font-size:0.8rem; color:var(--text-muted);">Simulation Lifecycle Steps:</span>
          <div class="sim-step-indicator">
            <div class="sim-step-dot" id="sim-dot-1" title="1. Risk Scan"></div>
            <div class="sim-step-dot" id="sim-dot-2" title="2. Pre-emptive Sequence"></div>
            <div class="sim-step-dot" id="sim-dot-3" title="3. Payment Failure"></div>
            <div class="sim-step-dot" id="sim-dot-4" title="4. Dunning Activation"></div>
            <div class="sim-step-dot" id="sim-dot-5" title="5. Lifecycle Offer"></div>
            <div class="sim-step-dot" id="sim-dot-6" title="6. In-Chat Card Update"></div>
            <div class="sim-step-dot" id="sim-dot-7" title="7. Save Summary"></div>
          </div>
        </div>
      </div>

      <div id="sim-status-banner" style="font-size:0.85rem; color:var(--text-secondary); background:rgba(0,0,0,0.15); padding:10px 16px; border-radius:var(--radius-sm);">
        Press "Start Live Simulation" to launch the multi-agent lifecycle simulation.
      </div>
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="section-title">
          <div class="icon">💬</div>
          <span>Card-Update-in-Chat Live Experience</span>
        </div>
        <div class="chat-window" id="sim-chat-window">
          <div class="empty-state" style="padding:40px 0;">
            <div class="empty-icon">💬</div>
            <div>In-thread chat messages will render here during simulation</div>
          </div>
        </div>
      </div>

      <div class="glass-card">
        <div class="section-title">
          <div class="icon">🤖</div>
          <span>Active Agent Decision Stream</span>
        </div>
        <div class="activity-feed" id="sim-decision-feed" style="max-height:420px;">
          <div class="empty-state" style="padding:40px 0;">
            <div class="empty-icon">⚡</div>
            <div>Agent rationale & state updates will appear step-by-step</div>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card" id="sim-summary-card" style="display:none; margin-top:24px; border-color:var(--green-500);">
      <div class="section-title" style="color:var(--green-400);">
        <div class="icon" style="background:var(--green-500);">🎉</div>
        <span>Simulation Cycle Completed — Closed-Loop Summary</span>
      </div>
      <div class="grid-3" id="sim-summary-grid" style="margin-top:16px;"></div>
    </div>
  `;

  // Attach start button event
  const startBtn = document.getElementById('start-sim-btn');
  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      startBtn.disabled = true;
      startBtn.innerHTML = `<span>Simulation Running...</span>`;
      resetSimUI();

      try {
        await startSimulation();
      } catch (err) {
        console.error('Failed to start simulation:', err);
        startBtn.disabled = false;
        startBtn.innerHTML = `<span>Start Live Simulation</span>`;
      }
    });
  }
}

function resetSimUI() {
  const banner = document.getElementById('sim-status-banner');
  const chatWin = document.getElementById('sim-chat-window');
  const decisionFeed = document.getElementById('sim-decision-feed');
  const summaryCard = document.getElementById('sim-summary-card');

  if (banner) banner.textContent = 'Initializing multi-agent simulation...';
  if (chatWin) chatWin.innerHTML = '';
  if (decisionFeed) decisionFeed.innerHTML = '';
  if (summaryCard) summaryCard.style.display = 'none';

  for (let i = 1; i <= 7; i++) {
    const dot = document.getElementById(`sim-dot-${i}`);
    if (dot) dot.className = 'sim-step-dot';
  }
}

// Global SSE message handler for simulation events
export function handleSimulationSSE(event) {
  const startBtn = document.getElementById('start-sim-btn');
  const banner = document.getElementById('sim-status-banner');
  const chatWin = document.getElementById('sim-chat-window');
  const feed = document.getElementById('sim-decision-feed');

  if (event.type === 'sim_step') {
    // Update step dots
    for (let i = 1; i <= 7; i++) {
      const dot = document.getElementById(`sim-dot-${i}`);
      if (dot) {
        if (i < event.step) dot.className = 'sim-step-dot done';
        else if (i === event.step) dot.className = 'sim-step-dot active';
        else dot.className = 'sim-step-dot';
      }
    }

    if (banner) {
      banner.innerHTML = `<strong>Step ${event.step}: ${event.title}</strong> — ${event.description}`;
    }

    if (feed) {
      const item = document.createElement('div');
      item.className = 'activity-item';
      item.innerHTML = `
        <div class="activity-dot ${event.agent}"></div>
        <div class="activity-text">
          <strong>${event.title}</strong><br>
          ${event.description}
        </div>
        <div class="activity-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
      `;
      feed.appendChild(item);
      feed.scrollTop = feed.scrollHeight;
    }
  }

  if (event.type === 'sim_chat') {
    if (chatWin && event.message) {
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble ${event.message.from}`;
      bubble.textContent = event.message.text;
      chatWin.appendChild(bubble);
      chatWin.scrollTop = chatWin.scrollHeight;
    }
  }

  if (event.type === 'sim_complete') {
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        <span>Start Live Simulation</span>
      `;
    }
    if (banner) {
      banner.innerHTML = `<strong>✅ Simulation Complete!</strong> Revenue saved without app switch.`;
    }

    const summaryCard = document.getElementById('sim-summary-card');
    const summaryGrid = document.getElementById('sim-summary-grid');
    if (summaryCard && summaryGrid && event.summary) {
      summaryGrid.innerHTML = `
        <div class="agent-stat"><div class="agent-stat-label">Subscribers Scanned</div><div class="agent-stat-value">${event.summary.subscribersScanned}</div></div>
        <div class="agent-stat"><div class="agent-stat-label">High Risk Flagged</div><div class="agent-stat-value" style="color:var(--red-500);">${event.summary.highRiskFound}</div></div>
        <div class="agent-stat"><div class="agent-stat-label">Pre-emptive Nudges</div><div class="agent-stat-value">${event.summary.preEmptiveNudges}</div></div>
        <div class="agent-stat"><div class="agent-stat-label">In-Chat Card Updates</div><div class="agent-stat-value" style="color:var(--green-500);">${event.summary.cardUpdatesCompleted}</div></div>
        <div class="agent-stat"><div class="agent-stat-label">Revenue Recovered</div><div class="agent-stat-value" style="color:var(--green-500);">₹${event.summary.revenueRecovered}</div></div>
      `;
      summaryCard.style.display = 'block';
    }
  }
}
