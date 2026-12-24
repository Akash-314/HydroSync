import { NextResponse } from 'next/server';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';

export async function GET() {
  const session = await verifyPublicUserSession();
  return NextResponse.json(session, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
