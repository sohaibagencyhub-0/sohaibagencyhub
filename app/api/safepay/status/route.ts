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
// per tracker. Ownership/amount come from the pending payment_proofs row
// written at session creation (id "safepay-<tracker>"); Safepay metadata
// cannot carry user_id. The pending -> approved transition is the atomic
// claim that prevents double crediting under concurrent polls.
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

    // Final success: verify against the pending ledger row recorded at
    // session creation. The browser-supplied userId must match the row
    // owner, and Safepay's recorded amount (when reported) must match the
    // server-recorded amount exactly. Never credit on unverifiable data.
    const ledgerId = `safepay-${tracker}`;
    const { data: ledger, error: ledgerFetchError } = await supabaseAdmin
      .from('payment_proofs')
      .select('id, user_id, amount, method, trx_id, status')
      .eq('id', ledgerId)
      .maybeSingle();
    if (ledgerFetchError) {
      return NextResponse.json(
        { success: false, error: 'Could not check payment status.' },
        { status: 502 }
      );
    }
    const ledgerAmount = Math.floor(Number(ledger?.amount || 0));
    const minorAmount = Number(
      trackerObj.purchase_totals?.quote_amount?.amount ??
        data.purchase_totals?.quote_amount?.amount ??
        0
    );
    const amountMatches =
      !Number.isFinite(minorAmount) ||
      minorAmount <= 0 ||
      minorAmount === ledgerAmount * 100;
    if (
      !ledger ||
      ledger.user_id !== userId ||
      ledger.trx_id !== tracker ||
      !Number.isFinite(ledgerAmount) ||
      ledgerAmount <= 0 ||
      !amountMatches
    ) {
      console.error('[safepay] ended tracker failed ledger verification', {
        tracker,
        hasLedger: Boolean(ledger),
        ownerMatches: ledger?.user_id === userId,
        amountMatches,
      });
      return NextResponse.json({
        success: true,
        state,
        raastStatus,
        credited: false,
        needsReview: true,
      });
    }
    if (ledger.status === 'approved') {
      return NextResponse.json({
        success: true,
        state,
        raastStatus,
        credited: true,
        alreadyCredited: true,
        amount: ledgerAmount,
      });
    }
    if (ledger.status !== 'pending') {
      return NextResponse.json({
        success: true,
        state,
        raastStatus,
        credited: false,
        needsReview: true,
      });
    }

    // Atomic claim: only one concurrent poll can flip pending -> approved.
    const { data: claimed, error: claimError } = await supabaseAdmin
      .from('payment_proofs')
      .update({
        status: 'approved',
        reviewed_at: new Date().toISOString(),
        user_note: `Safepay embedded checkout (${cfg.environment}) - payment confirmed`,
      })
      .eq('id', ledgerId)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();
    if (claimError) {
      return NextResponse.json(
        { success: false, error: 'Could not check payment status.' },
        { status: 502 }
      );
    }
    if (!claimed) {
      // Another poll claimed it first and is crediting (or has credited).
      return NextResponse.json({
        success: true,
        state,
        raastStatus,
        credited: true,
        alreadyCredited: true,
        amount: ledgerAmount,
      });
    }

    const { data: profile, error: profileFetchError } = await supabaseAdmin
      .from('profiles')
      .select('balance')
      .eq('id', userId)
      .maybeSingle();
    const newBalance = Number(profile?.balance || 0) + ledgerAmount;
    const { error: profileError } = profileFetchError
      ? { error: profileFetchError }
      : await supabaseAdmin.from('profiles').upsert({
          id: userId,
          balance: newBalance,
          updated_at: new Date().toISOString(),
        });
    if (profileError) {
      // Roll the claim back so a later poll can retry the credit instead
      // of the row sitting approved with no balance added.
      console.error('[safepay] balance credit failed, rolling back claim', profileError.message);
      await supabaseAdmin
        .from('payment_proofs')
        .update({ status: 'pending', reviewed_at: null })
        .eq('id', ledgerId)
        .eq('status', 'approved');
      return NextResponse.json(
        { success: false, error: 'Could not check payment status.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      state,
      raastStatus,
      credited: true,
      amount: ledgerAmount,
      newBalance,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Could not check payment status.' }, { status: 500 });
  }
}
