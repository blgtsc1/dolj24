import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { getAnalyticsSummary, resetAnalyticsData } from '@/src/lib/analyticsStore';

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  const summary = getAnalyticsSummary();
  return NextResponse.json(summary, { status: 200, headers: HEADERS });
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  resetAnalyticsData();
  return NextResponse.json({ ok: true }, { status: 200, headers: HEADERS });
}
