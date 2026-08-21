import { NextRequest, NextResponse } from 'next/server';
import { queryAll, queryOne } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '15', 10);
    const offset = (page - 1) * limit;
    const search = searchParams.get('search') || '';
    const riskFilter = searchParams.get('risk') || '';

    let whereClause = '1=1';
    const params: any[] = [];

    if (search) {
      whereClause += ` AND (s.name LIKE ? OR s.email LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    const riskJoin = riskFilter ? `AND rs.tier = '${riskFilter}'` : '';

    const subscribers = queryAll(`
      SELECT s.*, 
             pm.card_last4, pm.card_expiry_month, pm.card_expiry_year,
             sub.plan_id, sub.billing_amount as plan_amount, sub.status as sub_status, sub.next_renewal_date, sub.id as subscription_id,
             rs.score as risk_score, rs.tier as risk_tier, rs.reason as risk_reason,
             m.name as merchant_name
      FROM subscribers s
      LEFT JOIN payment_methods pm ON pm.subscriber_id = s.id AND pm.is_primary = 1
      LEFT JOIN subscriptions sub ON sub.subscriber_id = s.id
      LEFT JOIN (
        SELECT subscriber_id, score, tier, reason,
               ROW_NUMBER() OVER (PARTITION BY subscriber_id ORDER BY scored_at DESC) as rn
        FROM risk_scores
      ) rs ON rs.subscriber_id = s.id AND rs.rn = 1
      LEFT JOIN merchants m ON s.merchant_id = m.id
      WHERE ${whereClause} ${riskJoin}
      ORDER BY COALESCE(rs.score, 0) DESC, s.name ASC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    const total = queryOne<{ count: number }>(`
      SELECT COUNT(*) as count FROM subscribers s
      LEFT JOIN (
        SELECT subscriber_id, tier,
               ROW_NUMBER() OVER (PARTITION BY subscriber_id ORDER BY scored_at DESC) as rn
        FROM risk_scores
      ) rs ON rs.subscriber_id = s.id AND rs.rn = 1
      WHERE ${whereClause} ${riskJoin}
    `, params);

    return NextResponse.json({
      subscribers,
      total: total?.count || 0,
      page,
      limit
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
