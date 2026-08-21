import { v4 as uuidv4 } from 'uuid';
import { queryAll, run } from '../db';
import { runChurnPredictionCycle } from './churn-prediction';
import { processFailedPaymentWebhook } from './dunning';
import { simulateInChatCardUpdate } from './card-update';

export async function runFullOrchestrationCycle() {
  const startedAt = new Date().toISOString();

  // 1. Pre-failure Prediction Cycle
  const predictionStats = await runChurnPredictionCycle(14);

  // 2. Post-failure Dunning Cycle
  const failedSubs = queryAll(`
    SELECT DISTINCT sub.id as subscription_id, sub.subscriber_id
    FROM subscriptions sub
    JOIN payment_attempts pa ON pa.subscription_id = sub.id
    WHERE pa.status = 'failed' AND sub.status IN ('active', 'pending')
    LIMIT 20
  `);

  let dunningExecutions = 0;
  for (const item of failedSubs) {
    await processFailedPaymentWebhook(item.subscription_id);
    dunningExecutions++;
  }

  // 3. Card Update Conversions
  const expiredCardSubs = queryAll(`
    SELECT s.id as subscriber_id, sub.id as subscription_id
    FROM subscribers s
    JOIN payment_methods pm ON pm.subscriber_id = s.id AND pm.is_primary = 1
    JOIN subscriptions sub ON sub.subscriber_id = s.id AND sub.status IN ('active', 'pending')
    WHERE pm.card_expiry_year <= strftime('%Y', 'now')
    LIMIT 5
  `);

  let cardUpdatesCompleted = 0;
  for (const item of expiredCardSubs) {
    try {
      const res = await simulateInChatCardUpdate(item.subscriber_id, item.subscription_id);
      if (res.state === 'completed') cardUpdatesCompleted++;
    } catch (err) {
      // ignore individual test failures
    }
  }

  const payload = {
    startedAt,
    completedAt: new Date().toISOString(),
    predictionScored: predictionStats.scored,
    dunningExecutions,
    cardUpdatesCompleted
  };

  run(`INSERT INTO agent_events (id, agent_name, subscriber_id, event_type, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`, [
    uuidv4(), 'orchestrator', null, 'cycle_completed',
    JSON.stringify(payload), new Date().toISOString()
  ]);

  return payload;
}
