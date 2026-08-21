'use client';
import { useEffect, useState } from 'react';

interface SubscriberModalProps {
  subscriberId: string | null;
  onClose: () => void;
}

export default function SubscriberModal({ subscriberId, onClose }: SubscriberModalProps) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!subscriberId) return;
    fetch(`/api/subscribers/${subscriberId}`)
      .then(res => res.json())
      .then(d => setData(d))
      .catch(e => console.error(e));
  }, [subscriberId]);

  if (!subscriberId) return null;

  const s = data?.subscriber;
  const card = data?.card;
  const sub = data?.subscription;
  const actions = data?.actions || [];

  return (
    <div className={`modal-backdrop ${subscriberId ? 'open' : ''}`} onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        {!data ? (
          <div style={{ textAlign: 'center', padding: 40 }}>Loading subscriber detail...</div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>{s?.name}</h2>
              <button onClick={onClose} style={{ fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
              <div style={{ background: 'var(--bg-gradient)', padding: 16, borderRadius: 12 }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>SUBSCRIBER METRICS</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: 4 }}>{s?.email}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tenure: {s?.tenure_months} mo | LTV: ₹{Math.round(s?.ltv || 0).toLocaleString('en-IN')}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Engagement Score: {s?.engagement_score?.toFixed(0)}/100</div>
              </div>

              <div style={{ background: 'var(--bg-gradient)', padding: 16, borderRadius: 12 }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>PAYMENT INSTRUMENT</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: 4 }}>
                  {card ? card.card_last4 : '****'} (Exp: {card ? card.card_expiry_month : '--'}/{card ? card.card_expiry_year : '--'})
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Token ID: {card ? card.token_id : 'N/A'}</div>
              </div>
            </div>

            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 10 }}>Recent Agent Audit Events</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
              {actions.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No agent actions logged yet</div>
              ) : (
                actions.map((a: any) => (
                  <div key={a.id} style={{ padding: 10, background: 'rgba(0,0,0,0.03)', borderRadius: 8, fontSize: '0.8rem' }}>
                    <strong>{a.agent_name}</strong>: {a.event_type}
                    <div style={{ fontSize: '0.72rem', color: 'var(--purple-600)', marginTop: 2 }}>💡 {a.payload}</div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
