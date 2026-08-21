import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, run } from '../db';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

export interface RiskFactor {
  score: number;
  weight: number;
  weighted: number;
  detail: string;
}

export interface RiskResult {
  id: string;
  subscriber_id: string;
  subscription_id: string;
  score: number;
  tier: 'high' | 'medium' | 'low';
  reason: string;
  scored_at: string;
  renewal_date: string;
  factors: Record<string, RiskFactor>;
}

export function scoreSubscriber(
  subscriber: any,
  card: any,
  subscription: any,
  paymentHistory: any[]
): RiskResult {
  const factors: Record<string, RiskFactor> = {};
  let totalScore = 0;
  const now = new Date();

  // 1. Card Expiry Proximity (30%)
  const expiryDate = new Date(card.card_expiry_year, card.card_expiry_month - 1, 28);
  const renewalDate = new Date(subscription.next_renewal_date);
  const daysToExpiry = Math.floor((expiryDate.getTime() - now.getTime()) / 86400000);
  const daysToRenewal = Math.floor((renewalDate.getTime() - now.getTime()) / 86400000);

  let expiryScore = 0;
  if (daysToExpiry < 0) expiryScore = 100;
  else if (daysToExpiry <= daysToRenewal) expiryScore = 95;
  else if (daysToExpiry <= 30) expiryScore = 70;
  else if (daysToExpiry <= 60) expiryScore = 40;
  else expiryScore = 0;

  factors.card_expiry = {
    score: expiryScore,
    weight: 0.30,
    weighted: Math.round(expiryScore * 0.30),
    detail: daysToExpiry < 0
      ? `Card expired ${Math.abs(daysToExpiry)} days ago`
      : `Card expires in ${daysToExpiry} days (renewal in ${daysToRenewal} days)`
  };
  totalScore += factors.card_expiry.weighted;

  // 2. Historical Decline Rate (25%)
  const recentFails = paymentHistory.filter(p => p.status === 'failed');
  const failCount = recentFails.length;
  let declineScore = failCount >= 3 ? 95 : failCount === 2 ? 65 : failCount === 1 ? 30 : 0;

  factors.historical_declines = {
    score: declineScore,
    weight: 0.25,
    weighted: Math.round(declineScore * 0.25),
    detail: `${failCount} failures in past 6 renewal cycles`
  };
  totalScore += factors.historical_declines.weighted;

  // 3. Product Engagement (20%)
  const engagement = subscriber.engagement_score || 50;
  let engScore = engagement < 20 ? 90 : engagement < 40 ? 60 : engagement < 70 ? 20 : 0;

  factors.engagement = {
    score: engScore,
    weight: 0.20,
    weighted: Math.round(engScore * 0.20),
    detail: `Engagement score ${engagement}/100`
  };
  totalScore += factors.engagement.weighted;

  // 4. Tenure (10%)
  const tenure = subscriber.tenure_months || 0;
  let tenureScore = tenure <= 1 ? 60 : tenure <= 3 ? 40 : tenure <= 6 ? 20 : 0;

  factors.tenure = {
    score: tenureScore,
    weight: 0.10,
    weighted: Math.round(tenureScore * 0.10),
    detail: `${tenure} months tenure (${tenure > 12 ? 'loyal' : 'new'})`
  };
  totalScore += factors.tenure.weighted;

  // 5. Amount Risk (15%)
  const amount = subscription.billing_amount;
  let amountScore = amount >= 4000 ? 50 : amount >= 2000 ? 30 : 10;

  factors.amount_risk = {
    score: amountScore,
    weight: 0.15,
    weighted: Math.round(amountScore * 0.15),
    detail: `Plan amount ₹${amount}`
  };
  totalScore += factors.amount_risk.weighted;

  const score = Math.max(0, Math.min(100, Math.round(totalScore)));
  const tier: 'high' | 'medium' | 'low' = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';

  const reason = `Card expiry: ${card.card_expiry_month}/${card.card_expiry_year} (${daysToExpiry < 0 ? 'expired' : `${daysToExpiry}d left`}). Failures: ${failCount}. Engagement: ${engagement}/100.`;

  return {
    id: uuidv4(),
    subscriber_id: subscriber.id,
    subscription_id: subscription.id,
    score,
    tier,
    reason,
    scored_at: new Date().toISOString(),
    renewal_date: subscription.next_renewal_date,
    factors
  };
}

export async function runChurnPredictionCycle(daysAhead: number = 14) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() + daysAhead);
  const cutoffStr = cutoffDate.toISOString().split('T')[0];

  const subscriptions = queryAll(`
    SELECT s.* FROM subscriptions s
    WHERE s.status IN ('active', 'pending')
    AND s.next_renewal_date <= ?
    ORDER BY s.next_renewal_date ASC
  `, [cutoffStr]);

  const results: RiskResult[] = [];

  for (const sub of subscriptions) {
    const subscriber = queryOne('SELECT * FROM subscribers WHERE id = ?', [sub.subscriber_id]);
    const card = queryOne('SELECT * FROM payment_methods WHERE subscriber_id = ? AND is_primary = 1', [sub.subscriber_id]);
    const history = queryAll('SELECT * FROM payment_attempts WHERE subscription_id = ? ORDER BY attempted_at DESC', [sub.id]);

    if (!subscriber || !card) continue;

    const risk = scoreSubscriber(subscriber, card, sub, history);

    // Save risk score
    run(`INSERT INTO risk_scores (id, subscriber_id, subscription_id, score, tier, reason, scored_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`, [
      risk.id, risk.subscriber_id, risk.subscription_id, risk.score, risk.tier, risk.reason, risk.scored_at
    ]);

    // Record agent event
    run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`, [
      uuidv4(), 'churn_prediction', subscriber.id, 'risk_scored',
      JSON.stringify({ score: risk.score, tier: risk.tier, reason: risk.reason }),
      new Date().toISOString()
    ]);

    results.push(risk);
  }

  return {
    scored: results.length,
    high: results.filter(r => r.tier === 'high').length,
    medium: results.filter(r => r.tier === 'medium').length,
    low: results.filter(r => r.tier === 'low').length,
  };
}
