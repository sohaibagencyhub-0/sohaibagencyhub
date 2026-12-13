import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/src/lib/serverSecurity';
import { sendPushToRole } from '@/src/lib/push';

export async function POST(req: Request) {
  const auth = verifyAdminRequest(req);
  if (!auth.authorized) return NextResponse.json({ success: false, error: 'Admin only' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const title = String(body.title || 'Sohaib Agency Hub Shop').slice(0, 100);
  const text = String(body.body || '').slice(0, 300);
  if (!text) return NextResponse.json({ success: false, error: 'body required' }, { status: 400 });
  const a = await sendPushToRole('customer', title, text, String(body.url || '/')); const b = await sendPushToRole('admin', title, text, String(body.url || '/')); const result = { sent: a.sent + b.sent };
  return NextResponse.json({ success: true, ...result });
}
