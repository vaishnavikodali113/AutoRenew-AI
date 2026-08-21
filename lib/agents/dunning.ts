import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, run } from '../db';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

export interface DunningDecision {
  subscriber_id: string;
  failure_count: number;
  channel: 'email' | 'sms' | 'whatsapp';
  tone: 'informational' | 'friendly' | 'urgent' | 'personal';
  offer_discount: number;
  message: string;
  reasoning: string;
  blockedByFatigue: boolean;
}

export function evaluateDunningStrategy(
  subscriber: any,
  subscription: any,
  card: any,
  merchant: any,
  failureCount: number,
  latestRisk: any,
  dunningHistory: any[]
): DunningDecision {
  const tenure = subscriber.tenure_months || 0;
  const engagement = subscriber.engagement_score || 50;
  const ltv = subscriber.ltv || 0;
  const riskScore = latestRisk ? latestRisk.score : 0;
  const riskTier = latestRisk ? latestRisk.tier : 'low';

  // 1. Fatigue Guardrail Check
  const maxTouches = merchant?.fatigue_max_touches || 8;
  const windowDays = merchant?.fatigue_window_days || 30;
  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - windowDays);

  const recentTouches = dunningHistory.filter(d => new Date(d.sent_at) >= windowStart).length;

  if (recentTouches >= maxTouches) {
    return {
      subscriber_id: subscriber.id,
      failure_count: failureCount,
      channel: 'email',
      tone: 'informational',
      offer_discount: 0,
      message: '',
      reasoning: `Blocked by fatigue guardrail (${recentTouches}/${maxTouches} touches in ${windowDays} days)`,
      blockedByFatigue: true
    };
  }

  // 2. Channel & Tone Adaptation
  let channel: 'email' | 'sms' | 'whatsapp' = 'email';
  let tone: 'informational' | 'friendly' | 'urgent' | 'personal' = 'informational';

  if (failureCount === 1) {
    channel = tenure > 12 ? 'email' : 'sms';
    tone = engagement > 60 ? 'friendly' : 'informational';
  } else if (failureCount <= 3) {
    channel = riskTier === 'high' ? 'whatsapp' : 'sms';
    tone = 'urgent';
  } else {
    channel = ltv > 5000 ? 'whatsapp' : 'email';
    tone = 'personal';
  }

  // 3. TRIPLE-GATED DISCOUNT LOGIC (Section 4.5 of Knowledge Base)
  // Gate 1: Failure Count >= 2
  // Gate 2: Churn Risk Score >= Merchant Threshold (default 70)
  // Gate 3: LTV >= Merchant Threshold (default ₹5,000)
  const riskThreshold = merchant?.discount_risk_threshold || 70;
  const ltvThreshold = merchant?.discount_ltv_threshold || 5000;
  const maxDiscount = merchant?.max_discount_pct || 15;

  let offerDiscount = 0;
  let discountReason = '';

  if (failureCount >= 2 && riskScore >= riskThreshold && ltv >= ltvThreshold) {
    offerDiscount = Math.min(maxDiscount, failureCount >= 3 ? 15 : 10);
    discountReason = `Triple-gated discount APPROVED: failure_count=${failureCount}≥2, risk=${riskScore}≥${riskThreshold}, LTV=₹${ltv}≥₹${ltvThreshold}. Offered ${offerDiscount}%.`;
  } else {
    discountReason = `Discount GATED: failure_count=${failureCount}, risk=${riskScore} (req ≥${riskThreshold}), LTV=₹${ltv} (req ≥₹${ltvThreshold}).`;
  }

  // Generate Message Copy
  const name = (subscriber.name || 'Valued Customer').split(' ')[0];
  const planIdStr = subscription?.plan_id || 'plan_standard';
  const planName = String(planIdStr).replace('plan_', '').toUpperCase();
  const amount = subscription?.billing_amount || 999;

  let message = '';
  if (tone === 'friendly') {
    message = `Hey ${name}! We noticed your payment of ₹${amount} for ${planName} didn't go through. No worries — just update your card to keep enjoying access! 😊`;
  } else if (tone === 'urgent') {
    message = `${name}, your ${planName} subscription is at risk. Your payment of ₹${amount} failed (${failureCount}x). Update card now to avoid pause: https://rzp.io/u/x`;
  } else if (tone === 'personal') {
    const offerText = offerDiscount > 0 ? `We'd like to offer you ${offerDiscount}% off your renewal. ` : '';
    message = `Hi ${name}, personal note from ${merchant.name}. You've been with us for ${tenure} months and we value your journey. ${offerText}Tap below to resolve in chat!`;
  } else {
    message = `Hi ${name}, your payment of ₹${amount} for ${planName} could not be processed. Please update your payment method.`;
  }

  return {
    subscriber_id: subscriber.id,
    failure_count: failureCount,
    channel,
    tone,
    offer_discount: offerDiscount,
    message,
    reasoning: `${discountReason} Channel: ${channel}, Tone: ${tone}.`,
    blockedByFatigue: false
  };
}

export async function processFailedPaymentWebhook(subscriptionId: string) {
  const subscription = queryOne('SELECT * FROM subscriptions WHERE id = ?', [subscriptionId]);
  if (!subscription) return null;

  const subscriber = queryOne('SELECT * FROM subscribers WHERE id = ?', [subscription.subscriber_id]);
  const card = queryOne('SELECT * FROM payment_methods WHERE subscriber_id = ? AND is_primary = 1', [subscriber.id]);
  const merchant = queryOne('SELECT * FROM merchants WHERE id = ?', [subscriber.merchant_id]);
  const attempts = queryAll('SELECT * FROM payment_attempts WHERE subscription_id = ? ORDER BY attempted_at DESC', [subscriptionId]);
  const latestRisk = queryOne('SELECT * FROM risk_scores WHERE subscriber_id = ? ORDER BY scored_at DESC LIMIT 1', [subscriber.id]);
  const dunningHist = queryAll('SELECT * FROM dunning_actions WHERE subscriber_id = ? ORDER BY sent_at DESC', [subscriber.id]);

  const failureCount = attempts.filter(a => a.status === 'failed').length || 1;

  const decision = evaluateDunningStrategy(subscriber, subscription, card, merchant, failureCount, latestRisk, dunningHist);

  if (!decision.blockedByFatigue) {
    const dunningId = uuidv4();
    run(`INSERT INTO dunning_actions (id, subscriber_id, failure_count, channel, tone, offer_discount, message, sent_at, outcome)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      dunningId, subscriber.id, failureCount, decision.channel, decision.tone, decision.offer_discount,
      decision.message, new Date().toISOString(), 'sent'
    ]);

    run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`, [
      uuidv4(), 'dunning', subscriber.id, 'dunning_executed',
      JSON.stringify({ channel: decision.channel, tone: decision.tone, discount: decision.offer_discount, reasoning: decision.reasoning }),
      new Date().toISOString()
    ]);
  } else {
    run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`, [
      uuidv4(), 'dunning', subscriber.id, 'fatigue_blocked',
      JSON.stringify({ reasoning: decision.reasoning }),
      new Date().toISOString()
    ]);
  }

  return decision;
}
