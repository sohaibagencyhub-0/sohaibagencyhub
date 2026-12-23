import { NextResponse } from 'next/server';
import {
  getSafepayConfig,
  createSafepayTracker,
  createSafepayPassportToken,
  createSafepayCustomer,
  normalizeSafepayPhone,
  safepayErrorSummary,
} from '@/src/lib/safepayServer';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { sanitizeString } from '@/src/lib/securitySanitizer';

// GET: is Safepay embedded checkout enabled? (No keys are ever returned.)
export async function GET(req: Request) {
  const cfg = getSafepayConfig();
  const userId = sanitizeString(new URL(req.url).searchParams.get('userId') || '').slice(0, 120);
  let profileEmail = '';
  let profilePhone = '';
  if (userId) {
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('email, phone').eq('id', userId).maybeSingle();
    profileEmail = String(profile?.email || (userId.includes('@') ? userId : '')).trim();
    // Only a phone that normalizes to Safepay's E.164 format counts as
    // present; an empty/invalid stored value returns '' so the checkout
    // shows the mobile field as required. Some accounts log in with their
    // mobile number as the id, so fall back to that.
    profilePhone = normalizeSafepayPhone(profile?.phone) || normalizeSafepayPhone(userId) || '';
  }
  return NextResponse.json({ success: true, enabled: cfg.enabled, environment: cfg.environment, profileEmail, profilePhone });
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
    const providedPhone = sanitizeString(body.phone || '').trim().slice(0, 40);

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

    // Passport token for Atoms/Raast. Customer creation itself uses the
    // merchant-secret header (see createSafepayCustomer).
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
      // Safepay customer creation requires a valid phone_number in E.164
      // (+923331234567); a missing/invalid one fails with HTTP 400
      // "phone_number not a number". Prefer the number typed at checkout,
      // then the profile's, then a mobile-number login id.
      const phone =
        normalizeSafepayPhone(providedPhone) ||
        normalizeSafepayPhone(profile?.phone) ||
        normalizeSafepayPhone(userId);
      if (!phone) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid mobile number (e.g. 0300 1234567) before paying by card.', code: 'PHONE_REQUIRED' },
          { status: 400 }
        );
      }
      // Save the email/mobile the customer typed at checkout to their
      // profile so they are never blocked again. Best effort: payment
      // still proceeds with the provided values even if the profile row
      // cannot update. Phone is stored normalized (+92...) so it is
      // directly reusable for Safepay next time.
      const profileUpdate: Record<string, string> = {};
      if (providedEmail && providedEmail !== String(profile?.email || '').trim().toLowerCase()) {
        profileUpdate.email = providedEmail;
      }
      if (phone !== normalizeSafepayPhone(profile?.phone)) {
        profileUpdate.phone = phone;
      }
      if (Object.keys(profileUpdate).length > 0) {
        const { error: profileSaveError } = await supabaseAdmin
          .from('profiles').update({ ...profileUpdate, updated_at: new Date().toISOString() }).eq('id', userId);
        if (profileSaveError) console.error('[safepay] profile email/phone save failed', profileSaveError.message);
      }
      const custRes = await createSafepayCustomer(cfg, {
        first_name: firstName || 'Customer',
        last_name: rest.join(' ') || 'Customer',
        email,
        phone_number: phone,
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
