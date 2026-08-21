export default function AgentCards() {
  return (
    <section className="section" id="agents">
      <div className="section-container">
        <div className="section-header center">
          <span className="section-badge">THREE-AGENT ARCHITECTURE</span>
          <h2 className="section-title">A Closed-Loop Agent Pipeline</h2>
          <p className="section-subtitle">Predict → Prevent → Recover → Convert natively on Razorpay Agent Studio</p>
        </div>

        <div className="agents-grid">
          {/* Agent 1 */}
          <div className="agent-feature-card purple-glow">
            <div className="card-number">01</div>
            <div className="agent-icon-box purple">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            </div>
            <h3>Involuntary Churn Prediction Agent</h3>
            <span className="agent-stage-tag">Pre-Failure (Proactive)</span>
            <p>
              Scores subscribers on 6 weighted failure risk signals (card expiry proximity, decline history, engagement recency, tenure, amount) before renewal.
            </p>
            <ul className="agent-bullet-list">
              <li>Pre-emptive card-expiry nudges (T-14d, T-7d, T-2d)</li>
              <li>Multi-channel escalation (Email → SMS → WhatsApp)</li>
              <li>Direct routing to Card-Update-in-Chat agent</li>
            </ul>
            <div className="card-footer">
              <span className="metric-pill">North Star: Pre-failure save %</span>
            </div>
          </div>

          {/* Agent 2 */}
          <div className="agent-feature-card pink-glow">
            <div className="card-number">02</div>
            <div className="agent-icon-box pink">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </div>
            <h3>Lifecycle-Aware Dunning Agent</h3>
            <span className="agent-stage-tag pink">Post-Failure (Reactive)</span>
            <p>
              Sequences recovery by failure history & churn risk score rather than blanket playbooks. Protects merchant margin with gated discount logic.
            </p>
            <ul className="agent-bullet-list">
              <li>Adaptive tone (Informational → Friendly → Urgent → Personal)</li>
              <li>Triple-gated discount approval (Segment × Risk ≥70 × LTV ≥₹5k)</li>
              <li>Fatigue guardrail capping maximum touches per rolling window</li>
            </ul>
            <div className="card-footer">
              <span className="metric-pill pink">Margin-Positive Recovery</span>
            </div>
          </div>

          {/* Agent 3 */}
          <div className="agent-feature-card blue-glow">
            <div className="card-number">03</div>
            <div className="agent-icon-box blue">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            </div>
            <h3>Card-Update-in-Chat Agent</h3>
            <span className="agent-stage-tag blue">Conversion Moment</span>
            <p>
              Removes friction by letting customers update failing or expired cards inside WhatsApp/SMS threads without switching to app or website.
            </p>
            <ul className="agent-bullet-list">
              <li>Secure tokenized in-chat entry (Razorpay Vault integration)</li>
              <li>Immediate automatic charge retry in the same session</li>
              <li>PCI-DSS compliant zero-PAN plain text transit</li>
            </ul>
            <div className="card-footer">
              <span className="metric-pill blue">Zero App Hop Conversion</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
