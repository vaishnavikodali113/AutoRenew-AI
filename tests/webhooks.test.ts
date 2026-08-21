import { processFailedPaymentWebhook } from '../lib/agents/dunning';
import { queryAll, queryOne } from '../lib/db';

console.log('🧪 Testing Razorpay Webhook Ingestion Handler...');

// Fetch sample subscription from database
const sampleSub = queryOne('SELECT * FROM subscriptions LIMIT 1');

if (!sampleSub) {
  console.log('  ⚠️ Database empty, skipping webhook test. Run seed first.');
  process.exit(0);
}

async function testWebhook() {
  const result = await processFailedPaymentWebhook(sampleSub.id);
  console.assert(result !== null, 'Expected webhook result');
  console.assert(typeof result?.channel === 'string', 'Expected channel in decision');
  console.log(`  ✅ Webhook Payment Failure Processing Passed! Triggered Channel: ${result?.channel}, Tone: ${result?.tone}`);
}

testWebhook().catch(err => {
  console.error('  ❌ Webhook test failed:', err);
  process.exit(1);
});
