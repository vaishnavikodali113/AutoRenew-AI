import { v4 as uuidv4 } from 'uuid';
import { getDb, run } from './index';

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function monthsAgo(months: number): string {
  const d = new Date();
  d.setDate(d.getDate() - months * 30);
  return d.toISOString();
}

const FIRST_NAMES = ['Aarav','Priya','Rohan','Ananya','Vikram','Sneha','Arjun','Kavya','Aditya','Meera','Rahul','Ishita','Karan','Diya','Nikhil','Riya','Siddharth','Pooja','Varun','Nisha','Amit','Shreya','Dev','Tanvi','Manish','Simran','Raj','Anjali','Suresh','Neha'];
const LAST_NAMES = ['Sharma','Patel','Kumar','Gupta','Singh','Joshi','Mehta','Reddy','Nair','Iyer','Banerjee','Agarwal','Verma','Rao','Shah','Pillai','Mishra','Das','Choudhary','Tiwari'];
const DOMAINS = ['gmail.com', 'outlook.com', 'yahoo.com', 'company.co'];
const NETWORKS = ['visa', 'mastercard', 'rupay', 'amex'];
const PLANS = ['plan_basic', 'plan_standard', 'plan_premium', 'plan_enterprise'];
const PLAN_AMOUNTS: Record<string, number> = {
  plan_basic: 299,
  plan_standard: 999,
  plan_premium: 2499,
  plan_enterprise: 4999
};
const FAIL_REASONS = ['card_expired', 'insufficient_funds', 'bank_declined', 'network_error', 'risk_block', 'invalid_card'];

export function seed() {
  const db = getDb();
  console.log('🌱 Seeding production database schema...');

  // Clear existing
  db.exec(`
    DELETE FROM recovery_metrics;
    DELETE FROM agent_events;
    DELETE FROM dunning_actions;
    DELETE FROM risk_scores;
    DELETE FROM payment_attempts;
    DELETE FROM subscriptions;
    DELETE FROM payment_methods;
    DELETE FROM subscribers;
    DELETE FROM merchants;
  `);

  // Create Merchants
  const merchants = [
    { id: uuidv4(), name: 'StreamFlow OTT', business_type: 'ott', mrr: 5200000, max_disc: 20, max_grace: 10, risk_thresh: 65, ltv_thresh: 3000 },
    { id: uuidv4(), name: 'CodeCraft SaaS', business_type: 'saas', mrr: 8500000, max_disc: 15, max_grace: 7, risk_thresh: 70, ltv_thresh: 8000 },
    { id: uuidv4(), name: 'FitLife D2C', business_type: 'd2c', mrr: 1800000, max_disc: 25, max_grace: 5, risk_thresh: 60, ltv_thresh: 2000 }
  ];

  for (const m of merchants) {
    run(`INSERT INTO merchants (id, name, business_type, monthly_recurring_revenue, max_discount_pct, max_grace_period_days, discount_risk_threshold, discount_ltv_threshold)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      m.id, m.name, m.business_type, m.mrr, m.max_disc, m.max_grace, m.risk_thresh, m.ltv_thresh
    ]);
  }

  const now = new Date();
  let totalSubscribers = 0;

  for (const m of merchants) {
    const subCount = m.business_type === 'saas' ? 80 : m.business_type === 'ott' ? 70 : 50;

    for (let i = 0; i < subCount; i++) {
      const subId = uuidv4();
      const first = randomFrom(FIRST_NAMES);
      const last = randomFrom(LAST_NAMES);
      const name = `${first} ${last}`;
      const email = `${first.toLowerCase()}.${last.toLowerCase()}${randomInt(1,99)}@${randomFrom(DOMAINS)}`;
      const phone = `+91${randomInt(7000000000, 9999999999)}`;
      const tenure = randomInt(1, 36);
      const planId = randomFrom(PLANS);
      const amount = PLAN_AMOUNTS[planId];
      const ltv = Math.round(amount * tenure * (0.8 + Math.random() * 0.4));
      const engagement = Math.round(10 + Math.random() * 90);

      run(`INSERT INTO subscribers (id, merchant_id, name, email, phone, plan_id, ltv, tenure_months, engagement_score, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        subId, m.id, name, email, phone, planId, ltv, tenure, engagement, monthsAgo(tenure)
      ]);

      // Payment Method
      const cardId = uuidv4();
      const profile = randomFrom(['healthy', 'healthy', 'healthy', 'at_risk', 'expired_card', 'churning']);
      let expMonth: number, expYear: number;

      if (profile === 'expired_card') {
        expMonth = now.getMonth() + 1;
        expYear = now.getFullYear();
      } else if (profile === 'at_risk') {
        expMonth = ((now.getMonth() + randomInt(1, 2)) % 12) + 1;
        expYear = now.getFullYear() + (now.getMonth() + 2 > 11 ? 1 : 0);
      } else {
        expMonth = randomInt(1, 12);
        expYear = now.getFullYear() + randomInt(1, 3);
      }

      run(`INSERT INTO payment_methods (id, subscriber_id, card_last4, card_expiry_month, card_expiry_year, token_id, is_primary)
           VALUES (?, ?, ?, ?, ?, ?, 1)`, [
        cardId, subId, String(randomInt(1000, 9999)), expMonth, expYear, `tok_${uuidv4().slice(0, 16)}`
      ]);

      // Subscription
      const subscriptionId = uuidv4();
      let renewalDays = randomInt(1, 30);
      let subStatus = 'active';
      if (profile === 'churning') subStatus = randomFrom(['active', 'pending', 'halted']);

      run(`INSERT INTO subscriptions (id, subscriber_id, plan_id, status, next_renewal_date, billing_amount)
           VALUES (?, ?, ?, ?, ?, ?)`, [
        subscriptionId, subId, planId, subStatus, daysFromNow(renewalDays), amount
      ]);

      // Payment Attempts
      let failureCount = 0;
      const historyMonths = Math.min(tenure, 6);

      for (let h = historyMonths; h >= 1; h--) {
        const attemptedAt = new Date(now.getTime() - h * 30 * 86400000).toISOString();
        const payStatus = profile === 'healthy' ? (Math.random() < 0.05 ? 'failed' : 'success') : (Math.random() < 0.35 ? 'failed' : 'success');
        const failReason = payStatus === 'failed' ? randomFrom(FAIL_REASONS) : null;

        if (payStatus === 'failed') failureCount++;

        run(`INSERT INTO payment_attempts (id, subscription_id, attempted_at, status, failure_reason, retry_count)
             VALUES (?, ?, ?, ?, ?, 0)`, [
          uuidv4(), subscriptionId, attemptedAt, payStatus, failReason
        ]);
      }

      // Risk Score
      let score = 0;
      if (profile !== 'healthy') {
        score = profile === 'expired_card' ? randomInt(75, 95) : profile === 'at_risk' ? randomInt(45, 75) : randomInt(60, 90);
        const tier = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
        const reason = `Card expires ${expMonth}/${expYear}. Past failures: ${failureCount}. Engagement: ${engagement}/100.`;

        run(`INSERT INTO risk_scores (id, subscriber_id, subscription_id, score, tier, reason, scored_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`, [
          uuidv4(), subId, subscriptionId, score, tier, reason, daysFromNow(-randomInt(1, 5))
        ]);
      }

      // Dunning Actions
      if ((profile === 'churning' || profile === 'at_risk') && failureCount > 0) {
        const tones = ['informational', 'friendly', 'urgent', 'personal'];
        const channels = ['email', 'sms', 'whatsapp'];
        const tone = randomFrom(tones);
        const channel = randomFrom(channels);
        const offerDisc = (ltv > 5000 && score >= 70) ? 10 : 0;

        run(`INSERT INTO dunning_actions (id, subscriber_id, failure_count, channel, tone, offer_discount, message, sent_at, outcome)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
          uuidv4(), subId, failureCount, channel, tone, offerDisc,
          `Hi ${first}, payment of ₹${amount} for your ${planId} failed. Please update card.`,
          daysFromNow(-randomInt(1, 7)),
          randomFrom(['sent', 'delivered', 'opened', 'clicked', 'converted'])
        ]);
      }

      // Agent Events
      if (profile !== 'healthy') {
        run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`, [
          uuidv4(), 'churn_prediction', subId, 'risk_scored',
          JSON.stringify({ score: profile === 'expired_card' ? 85 : 60, tier: profile === 'expired_card' ? 'high' : 'medium' }),
          daysFromNow(-randomInt(1, 7))
        ]);
      }

      totalSubscribers++;
    }

    // Recovery Metrics
    for (let d = 30; d >= 0; d--) {
      const date = daysFromNow(-d);
      const renewals = randomInt(20, 50);
      const fails = randomInt(3, 10);
      const recovered = randomInt(1, fails);
      const avgAmt = m.business_type === 'saas' ? 2500 : 999;

      run(`INSERT INTO recovery_metrics (id, merchant_id, date, total_renewals, total_failures, total_recovered, revenue_at_risk, revenue_recovered, prevention_saves, recovery_saves, discount_cost, avg_time_to_recovery, churn_rate, in_chat_completions, in_chat_attempts)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        uuidv4(), m.id, date, renewals, fails, recovered,
        fails * avgAmt, recovered * avgAmt,
        Math.floor(recovered * 0.3), Math.ceil(recovered * 0.7),
        Math.round(recovered * avgAmt * 0.04),
        +(1.5 + Math.random() * 3).toFixed(1),
        +((fails - recovered) / renewals * 100).toFixed(1),
        randomInt(1, 4), randomInt(3, 6)
      ]);
    }
  }

  console.log(`✅ Seeded ${totalSubscribers} subscribers across ${merchants.length} merchants.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed();
}
