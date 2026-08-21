import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { run, queryOne } from '@/lib/db';
import { processFailedPaymentWebhook } from '@/lib/agents/dunning';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const event = body.event || 'payment.failed';
    const payload = body.payload || {};

    const subscriptionId = payload.subscription?.entity?.id || body.subscription_id || 'sub_demo';
    const amount = payload.payment?.entity?.amount ? payload.payment.entity.amount / 100 : (body.amount || 999);
    const failureReason = payload.payment?.entity?.error_code || body.failure_reason || 'insufficient_funds';

    if (event === 'payment.failed' || event === 'subscription.pending') {
      // 1. Log Payment Attempt
      run(`INSERT INTO payment_attempts (id, subscription_id, attempted_at, status, failure_reason, retry_count)
           VALUES (?, ?, ?, ?, ?, 1)`, [
        uuidv4(), subscriptionId, new Date().toISOString(), 'failed', failureReason
      ]);

      // 2. Update Subscription Status
      run(`UPDATE subscriptions SET status = 'pending' WHERE id = ?`, [subscriptionId]);

      // 3. Trigger Lifecycle-Aware Dunning Agent
      const decision = await processFailedPaymentWebhook(subscriptionId);

      return NextResponse.json({
        success: true,
        event,
        status: 'dunning_triggered',
        decision
      });

    } else if (event === 'subscription.charged') {
      run(`INSERT INTO payment_attempts (id, subscription_id, attempted_at, status, failure_reason, retry_count)
           VALUES (?, ?, ?, ?, ?, 0)`, [
        uuidv4(), subscriptionId, new Date().toISOString(), 'success', null
      ]);

      run(`UPDATE subscriptions SET status = 'active' WHERE id = ?`, [subscriptionId]);

      return NextResponse.json({
        success: true,
        event,
        status: 'subscription_restored'
      });
    }

    return NextResponse.json({ success: true, event, status: 'ignored' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
