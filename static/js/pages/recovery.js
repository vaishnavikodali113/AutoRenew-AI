import { fetchRecoverySegments, fetchDiscountLog, fetchChannelPerformance } from '../api.js';

export async function renderRecovery(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Recovery Analytics</h1>
      <p>Analyze lifecycle segment conversion, multi-channel effectiveness, and discount governance ROI.</p>
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="section-title">
          <div class="icon">📢</div>
          <span>Channel Effectiveness Comparison</span>
        </div>
        <div id="channel-perf-container">
          <div class="empty-state">Loading channel performance...</div>
        </div>
      </div>

      <div class="glass-card">
        <div class="section-title">
          <div class="icon">🎯</div>
          <span>Lifecycle Segment Recovery Rates</span>
        </div>
        <div id="segment-perf-container">
          <div class="empty-state">Loading segment analysis...</div>
        </div>
      </div>
    </div>

    <div class="glass-card">
      <div class="section-title">
        <div class="icon">🎁</div>
        <span>Discount & Grace Period Governance Audit Log</span>
      </div>
      <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:16px;">
        Discounts are triple-gated (Segment Eligibility × Churn Risk ≥ 70 × LTV ≥ ₹5,000) to protect merchant margins.
      </p>
      <div class="data-table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>Subscriber</th>
              <th>Plan</th>
              <th>Tenure</th>
              <th>LTV</th>
              <th>Discount Offered</th>
              <th>Grace Period</th>
              <th>Channel</th>
              <th>Sent Time</th>
            </tr>
          </thead>
          <tbody id="discount-log-table-body">
            <tr><td colspan="8" style="text-align:center; padding:30px;">Loading discount log...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  await loadRecoveryData();
}

async function loadRecoveryData() {
  try {
    const [channelsData, segmentsData, discountData] = await Promise.all([
      fetchChannelPerformance(),
      fetchRecoverySegments(),
      fetchDiscountLog()
    ]);

    // Render Channels
    const channelContainer = document.getElementById('channel-perf-container');
    if (channelContainer && channelsData.channels) {
      if (channelsData.channels.length === 0) {
        channelContainer.innerHTML = `<div class="empty-state">No channel metrics logged yet</div>`;
      } else {
        channelContainer.innerHTML = channelsData.channels.map(ch => {
          const conversionRate = ch.total_sent > 0 ? ((ch.acted / ch.total_sent) * 100).toFixed(1) : 0;
          return `
            <div style="margin-bottom:16px;">
              <div style="display:flex; justify-content:space-between; font-size:0.82rem; margin-bottom:4px;">
                <span style="font-weight:600; text-transform:uppercase;" class="channel-badge ${ch.channel}">${ch.channel}</span>
                <span style="color:var(--text-secondary);">${ch.acted} converted / ${ch.total_sent} sent (<strong>${conversionRate}%</strong>)</span>
              </div>
              <div class="score-bar-track" style="height:10px;">
                <div class="score-bar-fill ${ch.channel === 'whatsapp' ? 'low' : ch.channel === 'sms' ? 'medium' : 'high'}" style="width: ${Math.max(10, conversionRate)}%;"></div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Render Segments
    const segmentContainer = document.getElementById('segment-perf-container');
    if (segmentContainer && segmentsData.segments) {
      if (segmentsData.segments.length === 0) {
        segmentContainer.innerHTML = `<div class="empty-state">No segment data recorded yet</div>`;
      } else {
        segmentContainer.innerHTML = segmentsData.segments.map(seg => {
          const conv = seg.total > 0 ? ((seg.converted / seg.total) * 100).toFixed(1) : 0;
          return `
            <div style="padding:12px; background:rgba(0,0,0,0.15); border-radius:var(--radius-sm); margin-bottom:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:600; font-size:0.85rem;">${seg.segment}</span>
                <span class="risk-badge ${conv > 40 ? 'low' : conv > 20 ? 'medium' : 'high'}">${conv}% Conv</span>
              </div>
              <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
                Total: ${seg.total} | Engaged: ${seg.engaged} | Avg Discount: ${seg.avg_discount ? seg.avg_discount.toFixed(1) : 0}%
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Render Discount Table
    const discountTbody = document.getElementById('discount-log-table-body');
    if (discountTbody && discountData.log) {
      if (discountData.log.length === 0) {
        discountTbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px;" class="empty-state">No discounts or incentives offered yet</td></tr>`;
      } else {
        discountTbody.innerHTML = discountData.log.map(item => `
          <tr>
            <td class="name-cell">${item.subscriber_name}</td>
            <td>${item.plan_name || 'Plan'} (₹${item.plan_amount || 0})</td>
            <td>${item.tenure_months || 0} mo</td>
            <td style="font-weight:600;">₹${Math.round(item.ltv || 0).toLocaleString('en-IN')}</td>
            <td><span class="status-badge pending" style="font-weight:700;">${item.discount_offered}% OFF</span></td>
            <td>${item.grace_period_days > 0 ? `${item.grace_period_days} Days` : 'None'}</td>
            <td><span class="channel-badge ${item.channel}">${item.channel}</span></td>
            <td style="font-size:0.75rem; color:var(--text-muted);">${new Date(item.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
          </tr>
        `).join('');
      }
    }

  } catch (err) {
    console.error('Error loading recovery analytics:', err);
  }
}
