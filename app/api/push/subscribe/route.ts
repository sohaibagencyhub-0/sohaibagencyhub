import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { verifyAdminRequest } from '@/src/lib/serverSecurity';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const sub = body.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return NextResponse.json({ success: false, error: 'subscription required' }, { status: 400 });
    }
    let role = 'customer';
    if (body.role === 'admin' && verifyAdminRequest(req).authorized) role = 'admin';
    const { error } = await supabaseAdmin.from('push_subscriptions').upsert(
      { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, role },
      { onConflict: 'endpoint' }
    );
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, role });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
