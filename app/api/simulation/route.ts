import { NextRequest, NextResponse } from 'next/server';
import { runFullOrchestrationCycle } from '@/lib/agents/orchestrator';

export async function POST(req: NextRequest) {
  try {
    const results = await runFullOrchestrationCycle();
    return NextResponse.json({
      status: 'success',
      results
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
