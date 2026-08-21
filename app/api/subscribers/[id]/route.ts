import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne } from '@/lib/db';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const subId = params.id;

    const subscriber = queryOne(`
      SELECT s.*, m.name as merchant_name
      FROM subscribers s
      LEFT JOIN merchants m ON s.merchant_id = m.id
      WHERE s.id = ?
    `, [subId]);

    if (!subscriber) {
      return NextResponse.json({ error: 'Subscriber not found' }, { status: 404 });
    }

    const card = queryOne('SELECT * FROM payment_methods WHERE subscriber_id = ? AND is_primary = 1', [subId]);
    const subscription = queryOne('SELECT * FROM subscriptions WHERE subscriber_id = ?', [subId]);
    const riskScores = queryAll('SELECT * FROM risk_scores WHERE subscriber_id = ? ORDER BY scored_at DESC LIMIT 5', [subId]);
    const dunning = queryAll('SELECT * FROM dunning_actions WHERE subscriber_id = ? ORDER BY sent_at DESC', [subId]);
    const actions = queryAll('SELECT * FROM agent_events WHERE subscriber_id = ? ORDER BY created_at DESC', [subId]);

    let payments: any[] = [];
    if (subscription) {
      payments = queryAll('SELECT * FROM payment_attempts WHERE subscription_id = ? ORDER BY attempted_at DESC LIMIT 20', [subscription.id]);
    }

    return NextResponse.json({
      subscriber,
      card,
      subscription,
      riskScores,
      dunning,
      actions,
      payments
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
