'use client';
import { useState } from 'react';

export default function RoiCalculator() {
  const [mrr, setMrr] = useState<number>(5000000);
  const [failRate, setFailRate] = useState<number>(8.0);
  const [baseRecovery, setBaseRecovery] = useState<number>(35);

  const annualFailures = mrr * 12 * (failRate / 100);
  const annualUnrecovered = annualFailures * (1 - baseRecovery / 100);

  const agentRecoveryRate = Math.min(0.85, baseRecovery / 100 + 0.28);
  const annualSaved = annualFailures * (agentRecoveryRate - baseRecovery / 100);
  const netRoi = Math.round((annualSaved / (mrr * 0.02)) * 100);

  return (
    <section className="section" id="calculator">
      <div className="section-container">
        <div className="section-header center">
          <span className="section-badge">REVENUE LEAKAGE CALCULATOR</span>
          <h2 className="section-title">Calculate Your Recoverable Revenue</h2>
          <p className="section-subtitle">Estimate how much recurring revenue your subscription business can recover annually.</p>
        </div>

        <div className="calc-card glass-card">
          <div className="calc-grid">
            <div className="calc-inputs">
              <div className="input-group">
                <label>
                  <span>Monthly Recurring Revenue (MRR)</span>
                  <strong>₹{(mrr / 100000).toFixed(1)} Lakhs</strong>
                </label>
                <input
                  type="range"
                  min="500000"
                  max="50000000"
                  step="500000"
                  value={mrr}
                  onChange={e => setMrr(parseFloat(e.target.value))}
                />
              </div>

              <div className="input-group">
                <label>
                  <span>Payment Failure Rate (%)</span>
                  <strong>{failRate.toFixed(1)}%</strong>
                </label>
                <input
                  type="range"
                  min="2"
                  max="20"
                  step="0.5"
                  value={failRate}
                  onChange={e => setFailRate(parseFloat(e.target.value))}
                />
              </div>

              <div className="input-group">
                <label>
                  <span>Baseline Recovery Rate (%)</span>
                  <strong>{baseRecovery}%</strong>
                </label>
                <input
                  type="range"
                  min="15"
                  max="60"
                  step="1"
                  value={baseRecovery}
                  onChange={e => setBaseRecovery(parseFloat(e.target.value))}
                />
              </div>
            </div>

            <div className="calc-results">
              <div className="result-box">
                <div className="res-label">Annual Revenue at Risk</div>
                <div className="res-value red">₹{Math.round(annualUnrecovered).toLocaleString('en-IN')}</div>
                <div className="res-sub">Unrecovered payment failures every year</div>
              </div>

              <div className="result-box highlight">
                <div className="res-label">Projected Saved by Agent Suite</div>
                <div className="res-value green">₹{Math.round(annualSaved).toLocaleString('en-IN')}</div>
                <div className="res-sub">Based on +28% recovery uplift with closed-loop agents</div>
              </div>

              <div className="result-footer">
                <span>Net Annual ROI: <strong>{netRoi}%</strong></span>
                <button
                  className="btn btn-sm btn-primary"
                  onClick={async () => {
                    await fetch('/api/simulation', { method: 'POST' });
                    document.getElementById('demo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Test with Live Data
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
