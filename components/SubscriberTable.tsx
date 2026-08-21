'use client';
import { useState, useEffect } from 'react';

interface SubscriberTableProps {
  onSelectSubscriber: (subId: string) => void;
}

export default function SubscriberTable({ onSelectSubscriber }: SubscriberTableProps) {
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const url = `/api/subscribers?page=1&limit=10&search=${encodeURIComponent(search)}&risk=${riskFilter}`;
      const res = await fetch(url);
      const data = await res.json();
      setSubscribers(data.subscribers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [riskFilter]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    loadData();
  };

  return (
    <section className="section alt-bg" id="intelligence">
      <div className="section-container">
        <div className="section-header">
          <span className="section-badge">LIVE INTELLIGENCE EXPLORER</span>
          <h2 className="section-title">Live Subscriber & Risk Intelligence</h2>
          <p className="section-subtitle">Real-time risk scores and audit logs powered by SQLite/Postgres database</p>
        </div>

        <div className="intel-controls">
          <div className="search-bar" style={{ width: 300 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              type="text"
              placeholder="Filter by subscriber name or email..."
              value={search}
              onChange={handleSearchChange}
            />
          </div>

          <div className="filter-chips">
            <button className={`filter-chip ${riskFilter === '' ? 'active' : ''}`} onClick={() => setRiskFilter('')}>All Subscribers</button>
            <button className={`filter-chip ${riskFilter === 'high' ? 'active' : ''}`} onClick={() => setRiskFilter('high')}>🔥 High Risk</button>
            <button className={`filter-chip ${riskFilter === 'medium' ? 'active' : ''}`} onClick={() => setRiskFilter('medium')}>⚡ Medium Risk</button>
            <button className={`filter-chip ${riskFilter === 'low' ? 'active' : ''}`} onClick={() => setRiskFilter('low')}>🟢 Low Risk</button>
          </div>
        </div>

        <div className="glass-card">
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subscriber</th>
                  <th>Plan & Amount</th>
                  <th>Tenure</th>
                  <th>LTV</th>
                  <th>Card Expiry</th>
                  <th>Risk Score & Tier</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>Loading live database...</td></tr>
                ) : subscribers.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>No subscribers found matching query</td></tr>
                ) : (
                  subscribers.map(sub => {
                    const score = sub.risk_score != null ? Math.round(sub.risk_score) : 0;
                    const tier = sub.risk_tier || 'low';

                    return (
                      <tr key={sub.id} className="clickable" onClick={() => onSelectSubscriber(sub.id)}>
                        <td>
                          <strong>{sub.name}</strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{sub.email}</div>
                        </td>
                        <td>{sub.plan_id.replace('plan_', '').toUpperCase()} (₹{sub.plan_amount || 0})</td>
                        <td>{sub.tenure_months || 0} mo</td>
                        <td>₹{Math.round(sub.ltv || 0).toLocaleString('en-IN')}</td>
                        <td>{sub.card_expiry_month || '--'}/{sub.card_expiry_year || '--'}</td>
                        <td>
                          <span className={`risk-badge ${tier}`}>{tier} ({score}/100)</span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: sub.status === 'active' ? 'var(--green-500)' : 'var(--yellow-500)' }}>
                            {(sub.status || 'active').toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <button className="btn btn-sm btn-hero-secondary">Inspect</button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
