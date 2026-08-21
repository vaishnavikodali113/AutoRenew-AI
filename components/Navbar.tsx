'use client';

export default function Navbar() {
  const handleSimulate = async () => {
    try {
      await fetch('/api/simulation', { method: 'POST' });
      const el = document.getElementById('demo');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <nav className="navbar">
      <div className="nav-container">
        <div className="nav-brand">
          <div className="logo-box">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="8" fill="url(#logoGrad)"/>
              <path d="M8 14l4 4 8-8" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <defs>
                <linearGradient id="logoGrad" x1="0" y1="0" x2="28" y2="28">
                  <stop stopColor="#7C5CFC"/>
                  <stop offset="1" stopColor="#F97794"/>
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div className="brand-info">
            <span className="brand-title">Razorpay Agent Studio</span>
            <span className="brand-tag">Subscription Recovery Suite</span>
          </div>
        </div>

        <div className="nav-links">
          <a href="#agents">Agent Suite</a>
          <a href="#demo">Live Chat Demo</a>
          <a href="#calculator">ROI Calculator</a>
          <a href="#intelligence">Live Intelligence</a>
        </div>

        <div className="nav-actions">
          <button className="btn btn-primary" onClick={handleSimulate}>
            <span className="pulse-dot-nav"></span>
            <span>Run Agent Simulation</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
