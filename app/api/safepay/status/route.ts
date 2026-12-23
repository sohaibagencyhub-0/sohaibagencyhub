import { NextResponse } from 'next/server';
import {
  getSafepayConfig,
  createSafepayPassportToken,
  getSafepayTrackerStatus,
} from '@/src/lib/safepayServer';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { sanitizeString } from '@/src/lib/securitySanitizer';

// GET ?tracker=track_...&userId=...
// Polls Safepay for the final state. Balance is credited ONLY when Safepay
// reports tracker.state = TRACKER_ENDED (never on INITIATED), exactly once
// per tracker (payment_proofs row id "safepay-<tracker>" is the ledger).
export async function GET(req: Request) {
  const cfg = getSafepayConfig();
  if (!cfg.enabled) {
    return NextResponse.json(
      { success: false, enabled: false, error: 'Safepay is not enabled yet.' },
      { status: 503 }
    );
  }
  try {
    const { searchParams } = new URL(req.url);
    const tracker = searchParams.get('tracker') || '';
    const userId = sanitizeString(searchParams.get('userId') || '').slice(0, 120);
    if (!tracker.startsWith('track_') || !userId) {
      return NextResponse.json({ success: false, error: 'Invalid payment session.' }, { status: 400 });
    }

    const passportRes = await createSafepayPassportToken(cfg);
    const authToken = passportRes.json?.data;
    if (!authToken || typeof authToken !== 'string') {
      return NextResponse.json({ success: false, error: 'Could not check payment status.' }, { status: 502 });
    }

    const res = await getSafepayTrackerStatus(cfg, tracker, authToken);
    const data = res.json?.data || {};
    const trackerObj = data.tracker || data;
    const state = trackerObj.state || 'TRACKER_STARTED';
    const raastStatus = data.raast_payment?.status || trackerObj.raast_payment?.status || null;

    if (state !== 'TRACKER_ENDED') {
      return NextResponse.json({ success: true, state, raastStatus, credited: false });
    }

    // Final success: verify this tracker belongs to this user and read the
    // amount Safepay recorded (minor units), never the browser's amount.
    const metadata = trackerObj.metadata || data.metadata || {};
    const ownerId = typeof metadata.user_id === 'string' ? metadata.user_id : '';
    const minorAmount = Number(
      trackerObj.purchase_totals?.quote_amount?.amount ??
        data.purchase_totals?.quote_amount?.amount ??
        0
    );
    const amountPkr = Math.floor(minorAmount / 100);
    if (!ownerId || ownerId !== userId || !Number.isFinite(amountPkr) || amountPkr <= 0) {
      // Do not credit on unverifiable data; surface for manual review.
      return NextResponse.json({
        success: true,
        state,
        raastStatus,
        credited: false,
        needsReview: true,
      });
    }

    const ledgerId = `safepay-${tracker}`;
    const { data: existing } = await supabaseAdmin
      .from('payment_proofs')
      .select('id, status')
      .eq('id', ledgerId)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ success: true, state, raastStatus, credited: true, alreadyCredited: true });
    }

    const method = trackerObj.intent === 'RAAST' ? 'Safepay Raast' : 'Safepay Card';
    const { error: insertError } = await supabaseAdmin.from('payment_proofs').insert({
      id: ledgerId,
      user_id: userId,
      amount: amountPkr,
      method,
      sender_account_name: '',
      sender_account_number: '',
      trx_id: tracker,
      screenshot_url: '',
      status: 'approved',
      user_note: `Safepay embedded checkout (${cfg.environment})`,
      created_at: new Date().toISOString(),
      reviewed_at: new Date().toISOString(),
    });
    if (insertError) {
      // A concurrent poll may have inserted first; treat as already credited.
      return NextResponse.json({ success: true, state, raastStatus, credited: true, alreadyCredited: true });
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('balance')
      .eq('id', userId)
      .maybeSingle();
    const newBalance = Number(profile?.balance || 0) + amountPkr;
    await supabaseAdmin.from('profiles').upsert({
      id: userId,
      balance: newBalance,
      updated_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, state, raastStatus, credited: true, amount: amountPkr, newBalance });
  } catch {
    return NextResponse.json({ success: false, error: 'Could not check payment status.' }, { status: 500 });
  }
}
