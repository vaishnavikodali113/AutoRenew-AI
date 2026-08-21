import { NextRequest, NextResponse } from 'next/server';
import { queryAll } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '30', 10);
    const agent = searchParams.get('agent') || '';

    const clause = agent ? `WHERE ae.agent_name = '${agent}'` : '';

    const events = queryAll(`
      SELECT ae.*, s.name as subscriber_name, s.email
      FROM agent_events ae
      LEFT JOIN subscribers s ON ae.subscriber_id = s.id
      ${clause}
      ORDER BY ae.created_at DESC
      LIMIT ?
    `, [limit]);

    return NextResponse.json({ events });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
