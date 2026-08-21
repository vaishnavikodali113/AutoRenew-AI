import { fetchOverview, fetchMetrics, fetchFunnel, fetchAgentActivity } from '../api.js';

export async function renderOverview(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Subscription Recovery Dashboard</h1>
      <p>Real-time intelligence across involuntary churn prediction, lifecycle dunning, and in-chat resolution.</p>
    </div>

    <div class="kpi-grid" id="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Involuntary Churn Rate</div><div class="kpi-value pink">--</div><div class="kpi-change down">↓ 1.4% vs last mo</div></div>
      <div class="kpi-card"><div class="kpi-label">Gross Revenue Recovered</div><div class="kpi-value green">--</div><div class="kpi-change up">↑ ₹2.4L recovered</div></div>
      <div class="kpi-card"><div class="kpi-label">Prevention vs Recovery</div><div class="kpi-value">--</div><div class="kpi-change up">↑ 34% pre-failure</div></div>
      <div class="kpi-card"><div class="kpi-label">Discount-Adjusted Margin</div><div class="kpi-value green">--</div><div class="kpi-change up">94.8% net margin</div></div>
      <div class="kpi-card"><div class="kpi-label">In-Chat Completion Rate</div><div class="kpi-value yellow">--</div><div class="kpi-change up">↑ 12% completion</div></div>
      <div class="kpi-card"><div class="kpi-label">Avg Time to Recovery</div><div class="kpi-value">--</div><div class="kpi-change down">↓ 0.8 days fast</div></div>
    </div>

    <div class="grid-2-1">
      <div class="glass-card">
        <div class="section-title">
          <div class="icon">📊</div>
          <span>Recovery Funnel (Last 30 Days)</span>
        </div>
        <div class="funnel" id="funnel-container">
          <div class="empty-state"><div class="empty-icon">⏳</div>Loading funnel data...</div>
        </div>
      </div>

      <div class="glass-card">
        <div class="section-title">
          <div class="icon">⚡</div>
          <span>Live Agent Feed</span>
        </div>
        <div class="activity-feed" id="overview-activity-feed">
          <div class="empty-state"><div class="empty-icon">📡</div>Connecting to agent stream...</div>
        </div>
      </div>
    </div>

    <div class="glass-card">
      <div class="section-title">
        <div class="icon">📈</div>
        <span>30-Day Revenue At-Risk vs Recovered (₹)</span>
      </div>
      <div class="chart-container" style="height:260px;">
        <canvas id="overview-chart"></canvas>
      </div>
    </div>
  `;

  // Load data
  try {
    const [overviewData, metricsData, funnelData, activityData] = await Promise.all([
      fetchOverview(),
      fetchMetrics(30),
      fetchFunnel(),
      fetchAgentActivity(null, 15)
    ]);

    // Populate KPIs
    const kpis = overviewData.kpis || {};
    const kpiGrid = document.getElementById('kpi-grid');
    if (kpiGrid) {
      kpiGrid.innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Involuntary Churn Rate</div>
          <div class="kpi-value pink">${kpis.involuntaryChurnRate || 0}%</div>
          <div class="kpi-change down">↓ Target < 5.0%</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Gross Revenue Recovered</div>
          <div class="kpi-value green">₹${(kpis.grossRevenueRecovered || 0).toLocaleString('en-IN')}</div>
          <div class="kpi-change up">Total ₹${(kpis.revenueAtRisk || 0).toLocaleString('en-IN')} at risk</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Prevention vs Recovery</div>
          <div class="kpi-value">${kpis.preventionSplit || 0}%</div>
          <div class="kpi-change up">Proactive pre-failure saves</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Discount-Adjusted Margin</div>
          <div class="kpi-value green">₹${(kpis.discountAdjustedMargin || 0).toLocaleString('en-IN')}</div>
          <div class="kpi-change down">Discount cost: ₹${(kpis.discountCost || 0).toLocaleString('en-IN')}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">In-Chat Completion Rate</div>
          <div class="kpi-value yellow">${kpis.inChatCompletionRate || 0}%</div>
          <div class="kpi-change up">Zero web/app hop updates</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Avg Time to Recovery</div>
          <div class="kpi-value">${kpis.avgTimeToRecovery || 0}d</div>
          <div class="kpi-change up">From failure to resolution</div>
        </div>
      `;
    }

    // Render Funnel
    const funnelContainer = document.getElementById('funnel-container');
    if (funnelContainer && funnelData.funnel) {
      const maxCount = Math.max(...funnelData.funnel.map(f => f.count), 1);
      funnelContainer.innerHTML = funnelData.funnel.map(step => {
        const pct = Math.max(8, Math.round((step.count / maxCount) * 100));
        return `
          <div class="funnel-step">
            <div class="funnel-label">${step.stage}</div>
            <div class="funnel-bar-bg">
              <div class="funnel-bar-fill" style="width: ${pct}%;">
                ${step.count.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Render Activity Feed
    const feed = document.getElementById('overview-activity-feed');
    if (feed && activityData.actions) {
      if (activityData.actions.length === 0) {
        feed.innerHTML = `<div class="empty-state"><div class="empty-icon">💤</div>No recent agent actions</div>`;
      } else {
        feed.innerHTML = activityData.actions.map(a => `
          <div class="activity-item">
            <div class="activity-dot ${a.agent_name}"></div>
            <div class="activity-text">
              <strong>${a.subscriber_name || 'Subscriber'}</strong>: ${a.action_detail}
            </div>
            <div class="activity-time">${new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        `).join('');
      }
    }

    // Render Chart using simple SVG bar/line fallback if Chart.js is not loaded, or canvas context
    renderChartCanvas('overview-chart', metricsData.metrics || []);

  } catch (err) {
    console.error('Error loading overview:', err);
  }
}

function renderChartCanvas(canvasId, metrics) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  const width = canvas.parentElement.clientWidth;
  const height = 260;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  if (metrics.length === 0) return;

  const padding = { top: 20, right: 20, bottom: 40, left: 60 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxVal = Math.max(...metrics.map(m => m.revenue_at_risk || 0), 10000);

  // Clear
  ctx.clearRect(0, 0, width, height);

  // Grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (graphHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    const val = Math.round(maxVal * (1 - i / 4));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`₹${(val / 1000).toFixed(0)}k`, padding.left - 8, y + 3);
  }

  const stepX = graphWidth / Math.max(metrics.length - 1, 1);

  // Revenue At Risk (pink area)
  ctx.beginPath();
  metrics.forEach((m, i) => {
    const x = padding.left + i * stepX;
    const y = padding.top + graphHeight - ((m.revenue_at_risk || 0) / maxVal) * graphHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#F97794';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Revenue Recovered (green line with fill)
  ctx.beginPath();
  metrics.forEach((m, i) => {
    const x = padding.left + i * stepX;
    const y = padding.top + graphHeight - ((m.revenue_recovered || 0) / maxVal) * graphHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#4ADEAC';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Fill under recovered
  ctx.lineTo(padding.left + (metrics.length - 1) * stepX, padding.top + graphHeight);
  ctx.lineTo(padding.left, padding.top + graphHeight);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
  grad.addColorStop(0, 'rgba(74, 222, 172, 0.25)');
  grad.addColorStop(1, 'rgba(74, 222, 172, 0.0)');
  ctx.fillStyle = grad;
  ctx.fill();

  // X Axis Labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'center';
  const labelInterval = Math.ceil(metrics.length / 8);
  metrics.forEach((m, i) => {
    if (i % labelInterval === 0 || i === metrics.length - 1) {
      const x = padding.left + i * stepX;
      const d = new Date(m.date);
      ctx.fillText(`${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`, x, height - 12);
    }
  });
}
