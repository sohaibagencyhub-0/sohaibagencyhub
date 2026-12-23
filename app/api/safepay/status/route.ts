import { NextResponse } from 'next/server';
import {
  getSafepayConfig,
  createSafepayPassportToken,
  getSafepayTrackerStatus,
  getSafepayTracker,
  authorizeSafepayTracker,
  captureSafepayTracker,
  safepayErrorSummary,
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

    let res = await getSafepayTrackerStatus(cfg, tracker, authToken);
    if (res.status >= 400) {
      const diag = safepayErrorSummary('STATUS', res);
      console.error('[safepay] tracker status failed', diag);
      return NextResponse.json(
        { success: false, error: 'Could not check payment status.', ...diag },
        { status: 502 }
      );
    }
    let data = res.json?.data || {};
    let trackerObj = data.tracker || data;
    let state = trackerObj.state || 'TRACKER_STARTED';
    let raastStatus = data.raast_payment?.status || trackerObj.raast_payment?.status || null;
    let nextAction: string | null = null;
    let advanceError: string | null = null;

    const TERMINAL = ['TRACKER_CANCELLED','TRACKER_EXPIRED','TRACKER_VOIDED','TRACKER_REVERSED','TRACKER_REFUNDED','TRACKER_FAILED'];
    if (TERMINAL.includes(state)) {
      await supabaseAdmin.from('payment_proofs')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString(),
          user_note: `Safepay embedded checkout (${cfg.environment}) - ${state.toLowerCase()}` })
        .eq('id', `safepay-${tracker}`).eq('status', 'pending');
      return NextResponse.json({ success: true, state, raastStatus, credited: false, terminal: true });
    }

    // Advance a stuck card payment: after frictionless payer auth Safepay
    // waits for an explicit AUTHORIZATION request; after authorization it
    // may wait for CAPTURE. Polling alone never moves either state.
    // next_actions shape (docs): { CYBERSOURCE: { kind: "AUTHORIZATION" } }
    // Loop up to 3 steps per poll so AUTHORIZATION -> CAPTURE -> ENDED can
    // complete in one poll. Only advance our own pending ledger row.
    let nextKinds: Record<string, string> = {};
    let fetchError: string | null = null;
    if (state !== 'TRACKER_ENDED') {
      const { data: own } = await supabaseAdmin.from('payment_proofs')
        .select('id, user_id, status, method').eq('id', `safepay-${tracker}`).maybeSingle();
      if (own && own.user_id === userId && own.status === 'pending' && own.method === 'Safepay Card') {
        for (let step = 0; step < 3 && state !== 'TRACKER_ENDED'; step++) {
          const full = await getSafepayTracker(cfg, tracker, authToken);
          if (full.status >= 400) {
            fetchError = safepayErrorSummary('FETCH', full).code;
            console.error('[safepay] full tracker fetch failed', safepayErrorSummary('FETCH', full));
            break;
          }
          const fullTracker = full.json?.data?.tracker || full.json?.data || {};
          if (fullTracker.state) state = fullTracker.state;
          const na = fullTracker.next_actions || {};
          nextKinds = {};
          for (const [intent, v] of Object.entries<any>(na)) {
            if (v && typeof v === 'object' && typeof v.kind === 'string') nextKinds[intent] = v.kind;
            else if (typeof v === 'string') nextKinds[intent] = v;
          }
          const kind = nextKinds.CYBERSOURCE || Object.values(nextKinds)[0] || null;
          nextAction = kind === 'AUTHORIZATION' || kind === 'CAPTURE' ? kind
            : state === 'TRACKER_AUTHORIZED' ? 'CAPTURE'
            : (state === 'TRACKER_ENROLLED' || state === 'TRACKER_AUTHENTICATED') ? 'AUTHORIZATION'
            : null;
          if (!nextAction) break;
          const adv = nextAction === 'AUTHORIZATION'
            ? await authorizeSafepayTracker(cfg, tracker, authToken)
            : await captureSafepayTracker(cfg, tracker);
          if (adv.status >= 400) {
            const diag = safepayErrorSummary(nextAction, adv);
            advanceError = `${diag.code}${diag.upstreamMessage ? `: ${diag.upstreamMessage}` : ''}${diag.upstreamErrors?.length ? ` [${diag.upstreamErrors.join('; ')}]` : ''}`;
            console.error('[safepay] advance failed', diag);
            break;
          }
          advanceError = null;
          const advTracker = adv.json?.data?.tracker || adv.json?.data || {};
          if (advTracker.state) state = advTracker.state;
          res = await getSafepayTrackerStatus(cfg, tracker, authToken);
          data = res.json?.data || {};
          trackerObj = data.tracker || data;
          if (trackerObj.state) state = trackerObj.state;
          raastStatus = data.raast_payment?.status || trackerObj.raast_payment?.status || raastStatus;
        }
      } else {
        advanceError = 'LEDGER_NOT_PENDING_OR_NOT_OWNER';
      }
    }

    if (state !== 'TRACKER_ENDED') {
      const { data: own } = await supabaseAdmin.from('payment_proofs')
        .select('id, user_id, status, method').eq('id', `safepay-${tracker}`).maybeSingle();
      if (own && own.user_id === userId && own.status === 'pending' && own.method === 'Safepay Card') {
        const full = await getSafepayTracker(cfg, tracker, authToken);
        const fullTracker = full.json?.data?.tracker || full.json?.data || {};
        const na = fullTracker.next_actions ?? trackerObj.next_actions ?? null;
        const naText = typeof na === 'string' ? na : JSON.stringify(na || {});
        nextAction = /AUTHORIZATION/.test(naText) ? 'AUTHORIZATION'
          : /CAPTURE/.test(naText) ? 'CAPTURE' : null;
        if (!nextAction && state === 'TRACKER_AUTHORIZED') nextAction = 'CAPTURE';
        if (!nextAction && (state === 'TRACKER_ENROLLED' || state === 'TRACKER_AUTHENTICATED')) nextAction = 'AUTHORIZATION';
        if (nextAction) {
          const adv = nextAction === 'AUTHORIZATION'
            ? await authorizeSafepayTracker(cfg, tracker, authToken)
            : await captureSafepayTracker(cfg, tracker);
          if (adv.status >= 400) {
            const diag = safepayErrorSummary(nextAction, adv);
            advanceError = diag.code;
            console.error('[safepay] advance failed', diag);
          } else {
            // Re-read authoritative state after advancing.
            res = await getSafepayTrackerStatus(cfg, tracker, authToken);
            data = res.json?.data || {};
            trackerObj = data.tracker || data;
            state = trackerObj.state || state;
            raastStatus = data.raast_payment?.status || trackerObj.raast_payment?.status || raastStatus;
          }
        }
      }
    }

    if (state !== 'TRACKER_ENDED') {
      return NextResponse.json({ success: true, state, raastStatus, nextAction, nextKinds, fetchError, advanceError, credited: false });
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
