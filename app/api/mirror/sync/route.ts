import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/src/lib/adminAuth';
import { getMirrorStatus, syncFirestoreMirror } from '@/src/lib/firestoreMirror';

export const dynamic = 'force-dynamic';

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export async function GET(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  return NextResponse.json(getMirrorStatus(), { status: 200, headers: HEADERS });
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdmin(req);
  if (!authResult.ok) return authResult.response;
  const result = await syncFirestoreMirror({ force: true });
  return NextResponse.json(result, { status: 200, headers: HEADERS });
}
