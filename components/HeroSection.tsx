'use client';

export default function HeroSection() {
  const scrollToDemo = () => {
    document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToCalc = () => {
    document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="hero-section">
      <div className="hero-container">
        <div className="hero-content">
          <div className="badge-pill">
            <span className="badge-sparkle">✨</span>
            <span>Razorpay Agent Studio • Claude Agent SDK</span>
          </div>

          <h1 className="hero-title">
            Recover <span className="gradient-text">20–40% Leakage</span> Before Subscriptions Fail.
          </h1>

          <p className="hero-description">
            A closed-loop AI agent suite that attacks involuntary churn across the full lifecycle: 
            <strong> predict risk</strong> before renewal, <strong>sequence adaptive dunning</strong>, and <strong>update cards natively inside chat</strong>.
          </p>

          <div className="hero-cta-group">
            <button className="btn btn-hero-primary" onClick={scrollToDemo}>
              <span>Try Interactive Chat Demo</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </button>
            <button className="btn btn-hero-secondary" onClick={scrollToCalc}>
              <span>Calculate Your Revenue Leakage</span>
            </button>
          </div>

          <div className="hero-stats">
            <div className="hero-stat-item">
              <div className="stat-num gradient-text">20-40%</div>
              <div className="stat-lbl">Involuntary Churn Recovered</div>
            </div>
            <div className="stat-divider"></div>
            <div className="hero-stat-item">
              <div className="stat-num">0 App Hops</div>
              <div className="stat-lbl">In-Chat Tokenized Resolution</div>
            </div>
            <div className="stat-divider"></div>
            <div className="hero-stat-item">
              <div className="stat-num green-text">₹0 Margin Waste</div>
              <div className="stat-lbl">Gated Discount Governance</div>
            </div>
          </div>
        </div>

        <div className="hero-graphic">
          <div className="laptop-container">
            <div className="laptop-screen">
              <div className="screen-bar">
                <span className="dot red"></span>
                <span className="dot yellow"></span>
                <span className="dot green"></span>
                <span className="screen-title">Agent Studio Console</span>
              </div>
              <div className="screen-body">
                <div className="live-agent-card">
                  <div className="agent-chip">🔮 Prediction Agent</div>
                  <div className="agent-msg-box">
                    <div className="msg-author">Pre-Emptive Risk Scanner</div>
                    <div className="msg-text">Flagged <strong>High Risk</strong>: Card •••• 4321 expires in 3 days. Triggering pre-emptive WhatsApp nudge.</div>
                  </div>
                </div>

                <div className="live-agent-card">
                  <div className="agent-chip pink">📩 Dunning Agent</div>
                  <div className="agent-msg-box">
                    <div className="msg-author">Lifecycle Segmentation</div>
                    <div className="msg-text">Subscriber LTV ₹8,500 ≥ threshold. Gated offer: 10% discount + 5d grace period approved.</div>
                  </div>
                </div>

                <div className="live-agent-card">
                  <div className="agent-chip blue">💳 Card-in-Chat Agent</div>
                  <div className="agent-msg-box">
                    <div className="msg-author">In-Thread Tokenization</div>
                    <div className="msg-text">✅ Card tokenized via Razorpay Vault. Immediate retry successful! ₹999 saved.</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="laptop-keyboard">
              <div className="trackpad"></div>
            </div>
          </div>

          <div className="floating-heart-box glass-card">
            <span className="heart-icon">💖</span>
            <div className="heart-text">
              <strong>35% Higher Conversion</strong>
              <span>vs traditional web redirects</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
