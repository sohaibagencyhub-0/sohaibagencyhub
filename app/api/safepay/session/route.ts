import { NextResponse } from 'next/server';
import {
  getSafepayConfig,
  createSafepayTracker,
  createSafepayPassportToken,
  createSafepayCustomer,
  safepayErrorSummary,
} from '@/src/lib/safepayServer';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { sanitizeString } from '@/src/lib/securitySanitizer';

// GET: is Safepay embedded checkout enabled? (No keys are ever returned.)
export async function GET(req: Request) {
  const cfg = getSafepayConfig();
  const userId = sanitizeString(new URL(req.url).searchParams.get('userId') || '').slice(0, 120);
  let profileEmail = '';
  if (userId) {
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('email').eq('id', userId).maybeSingle();
    profileEmail = String(profile?.email || (userId.includes('@') ? userId : '')).trim();
  }
  return NextResponse.json({ success: true, enabled: cfg.enabled, environment: cfg.environment, profileEmail });
}

// POST { amount, userId, intent: 'card' | 'raast' }
// Creates a tracker + short-lived client token on the server.
// The secret key never leaves the server.
export async function POST(req: Request) {
  const cfg = getSafepayConfig();
  if (!cfg.enabled) {
    return NextResponse.json(
      { success: false, enabled: false, error: 'Safepay is not enabled yet.' },
      { status: 503 }
    );
  }
  try {
    const body = await req.json().catch(() => ({}));
    const amount = Math.floor(Number(body.amount));
    const userId = sanitizeString(body.userId || '').slice(0, 120);
    const intent = body.intent === 'raast' ? 'RAAST' : 'CYBERSOURCE';
    const providedEmail = sanitizeString(body.email || '').trim().toLowerCase().slice(0, 160);

    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Please log in first so the balance can be added to your account.' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount < 50 || amount > 1000000) {
      return NextResponse.json(
        { success: false, error: 'Amount must be between Rs. 50 and Rs. 1,000,000.' },
        { status: 400 }
      );
    }

    // Passport first: needed to create the Safepay customer that the
    // tracker and payer-auth atom must carry (reference Atoms flow).
    const passportRes = await createSafepayPassportToken(cfg);
    const authToken = passportRes.json?.data;
    if (!authToken || typeof authToken !== 'string') {
      const diag = safepayErrorSummary('PASSPORT', passportRes);
      console.error('[safepay] passport token failed', diag);
      return NextResponse.json(
        { success: false, error: 'Could not start Safepay payment. Please try again.', ...diag },
        { status: 502 }
      );
    }

    let safepayUser = '';
    if (intent === 'CYBERSOURCE') {
      const { data: profile } = await supabaseAdmin
        .from('profiles').select('full_name, email, phone').eq('id', userId).maybeSingle();
      const email = String(providedEmail || profile?.email || (userId.includes('@') ? userId : '')).trim().toLowerCase();
      const fullName = String(profile?.full_name || userId.split('@')[0] || 'Customer').trim();
      const [firstName, ...rest] = fullName.split(/\s+/);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid email address before paying by card.', code: 'EMAIL_REQUIRED' },
          { status: 400 }
        );
      }
      // Save the email the customer typed at checkout to their profile so
      // they are never blocked again. Best effort: payment still proceeds
      // with the provided email even if the profile row cannot update.
      if (providedEmail && providedEmail !== String(profile?.email || '').trim().toLowerCase()) {
        const { error: emailSaveError } = await supabaseAdmin
          .from('profiles').update({ email: providedEmail, updated_at: new Date().toISOString() }).eq('id', userId);
        if (emailSaveError) console.error('[safepay] profile email save failed', emailSaveError.message);
      }
      const custRes = await createSafepayCustomer(cfg, authToken, {
        first_name: firstName || 'Customer',
        last_name: rest.join(' ') || 'Customer',
        email,
        ...(profile?.phone ? { phone_number: String(profile.phone) } : {}),
      });
      safepayUser = custRes.json?.data?.token || '';
      if (!safepayUser) {
        const diag = safepayErrorSummary('CUSTOMER', custRes);
        console.error('[safepay] customer creation failed', diag);
        return NextResponse.json(
          { success: false, error: 'Could not start Safepay payment. Please try again.', ...diag },
          { status: 502 }
        );
      }
    }

    const trackerRes = await createSafepayTracker(cfg, intent, amount, safepayUser || undefined);
    const tracker = trackerRes.json?.data?.tracker?.token;
    if (!tracker) {
      const diag = safepayErrorSummary('TRACKER', trackerRes);
      console.error('[safepay] tracker creation failed', diag);
      return NextResponse.json(
        { success: false, error: 'Could not start Safepay payment. Please try again.', ...diag },
        { status: 502 }
      );
    }
    if (intent === 'RAAST' && trackerRes.json?.data?.capabilities?.RAAST !== true) {
      return NextResponse.json(
        { success: false, error: 'Raast is not available on this Safepay account yet.' },
        { status: 502 }
      );
    }

    // Record tracker ownership + amount server-side BEFORE handing the
    // tracker to the browser. Safepay metadata cannot carry user_id
    // (unsupported meta key), so this pending ledger row is how the status
    // route verifies who to credit and for how much. Fail closed: if the
    // row cannot be stored, do not start a payment we could not credit.
    const { error: ledgerError } = await supabaseAdmin
      .from('payment_proofs')
      .insert({
        id: `safepay-${tracker}`,
        user_id: userId,
        amount,
        method: intent === 'RAAST' ? 'Safepay Raast' : 'Safepay Card',
        sender_account_name: '',
        sender_account_number: '',
        trx_id: tracker,
        screenshot_url: '',
        status: 'pending',
        user_note: `Safepay embedded checkout (${cfg.environment}) - awaiting payment, do not approve manually`,
        created_at: new Date().toISOString(),
      });
    if (!ledgerError && intent === 'CYBERSOURCE') {
      // A new card attempt supersedes earlier unpaid card attempts by the
      // same user, so stale pending rows do not pile up in history/admin.
      // Raast rows are NOT superseded: an earlier QR may still be paid.
      await supabaseAdmin.from('payment_proofs')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString(),
          user_note: `Safepay embedded checkout (${cfg.environment}) - superseded by a new card attempt` })
        .eq('user_id', userId).eq('method', 'Safepay Card').eq('status', 'pending')
        .neq('id', `safepay-${tracker}`);
    }
    if (ledgerError) {
      console.error('[safepay] pending ledger insert failed', ledgerError.message);
      return NextResponse.json(
        {
          success: false,
          error: 'Could not start Safepay payment. Please try again.',
          code: 'SAFEPAY_LEDGER_FAILED',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      enabled: true,
      environment: cfg.environment,
      tracker,
      authToken,
      safepayUser,
      amount,
    });
  } catch (err) {
    console.error('[safepay] session exception', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { success: false, error: 'Could not start Safepay payment. Please try again.', code: 'SAFEPAY_SESSION_EXCEPTION' },
      { status: 500 }
    );
  }
}
