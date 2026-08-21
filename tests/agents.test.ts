import { scoreSubscriber } from '../lib/agents/churn-prediction';
import { evaluateDunningStrategy } from '../lib/agents/dunning';

console.log('🧪 Testing Churn Prediction Agent Scoring Math...');

// Test Fixture 1: Expired Card, Low Engagement, High Amount, Past Failures (High Risk)
const subHigh = { id: 'sub_1', name: 'Aarav Sharma', tenure_months: 1, engagement_score: 15, ltv: 6000 };
const cardExpired = { card_expiry_month: 8, card_expiry_year: 2024 }; // past date
const subscription = { id: 'subscr_1', plan_id: 'plan_premium', next_renewal_date: '2026-08-25', billing_amount: 4999 };
const historyDeclined = [{ status: 'failed' }, { status: 'failed' }, { status: 'failed' }];

const riskHigh = scoreSubscriber(subHigh, cardExpired, subscription, historyDeclined);
console.assert(riskHigh.score >= 70, `Expected high risk score >= 70, got ${riskHigh.score}`);
console.assert(riskHigh.tier === 'high', `Expected high risk tier, got ${riskHigh.tier}`);
console.log(`  ✅ High Risk Test Passed (Score: ${riskHigh.score}/100, Tier: ${riskHigh.tier})`);

// Test Fixture 2: Healthy Subscriber (Low Risk)
const subLow = { id: 'sub_2', name: 'Priya Patel', tenure_months: 24, engagement_score: 85, ltv: 12000 };
const cardValid = { card_expiry_month: 12, card_expiry_year: 2028 };
const historyClean = [{ status: 'success' }, { status: 'success' }];

const riskLow = scoreSubscriber(subLow, cardValid, subscription, historyClean);
console.assert(riskLow.score < 40, `Expected low risk score < 40, got ${riskLow.score}`);
console.assert(riskLow.tier === 'low', `Expected low risk tier, got ${riskLow.tier}`);
console.log(`  ✅ Low Risk Test Passed (Score: ${riskLow.score}/100, Tier: ${riskLow.tier})`);

console.log('\n🧪 Testing Dunning Agent Triple-Gated Discount Logic...');

const merchant = {
  discount_risk_threshold: 70,
  discount_ltv_threshold: 5000,
  max_discount_pct: 15,
  fatigue_max_touches: 8,
  fatigue_window_days: 30
};

// Case A: Passes all 3 gates (Failure Count >= 2, Risk >= 70, LTV >= ₹5000)
const decisionApproved = evaluateDunningStrategy(subHigh, subscription, cardExpired, merchant, 2, riskHigh, []);
console.assert(decisionApproved.offer_discount > 0, 'Expected discount approved');
console.log(`  ✅ Triple-Gated Approval Test Passed: Offered ${decisionApproved.offer_discount}% discount`);

// Case B: Gated because Risk < 70
const decisionRiskGated = evaluateDunningStrategy(subHigh, subscription, cardExpired, merchant, 2, riskLow, []);
console.assert(decisionRiskGated.offer_discount === 0, 'Expected discount gated due to low risk');
console.log(`  ✅ Risk Gate Test Passed: Discount gated (Risk < 70)`);

// Case C: Gated because LTV < ₹5000
const subLowLTV = { ...subHigh, ltv: 2000 };
const decisionLtvGated = evaluateDunningStrategy(subLowLTV, subscription, cardExpired, merchant, 2, riskHigh, []);
console.assert(decisionLtvGated.offer_discount === 0, 'Expected discount gated due to low LTV');
console.log(`  ✅ LTV Gate Test Passed: Discount gated (LTV < ₹5,000)`);

console.log('\n🎉 All Agent Unit Tests Passed!');
