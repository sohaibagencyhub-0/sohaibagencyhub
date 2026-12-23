import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { sanitizeString } from '@/src/lib/securitySanitizer';
import {
  getSafepayConfig,
  createSafepayPassportToken,
  initiateSafepayRaast,
  safepayErrorSummary,
} from '@/src/lib/safepayServer';

// POST { tracker, kind: 'DYNAMIC_QR' | 'RTP', identifierKind?, identifier?, actionOverride? }
// The payer identifier is passed straight to Safepay and never stored or logged.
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
    const tracker = typeof body.tracker === 'string' ? body.tracker : '';
    const kind = body.kind === 'RTP' ? 'RTP' : 'DYNAMIC_QR';
    if (!tracker.startsWith('track_')) {
      return NextResponse.json({ success: false, error: 'Invalid payment session.' }, { status: 400 });
    }

    // Only the owner of our pending Safepay Raast ledger row may initiate.
    const userId = sanitizeString(body.userId || '').slice(0, 120);
    const { data: own } = await supabaseAdmin.from('payment_proofs')
      .select('id, user_id, status, method').eq('id', `safepay-${tracker}`).maybeSingle();
    if (!own || own.user_id !== userId || own.status !== 'pending' || own.method !== 'Safepay Raast') {
      return NextResponse.json({ success: false, error: 'Invalid payment session.' }, { status: 400 });
    }

    let payer: { identifierKind: 'IBAN' | 'RAAST_ID'; identifier: string } | undefined;
    if (kind === 'RTP') {
      const identifierKind = body.identifierKind === 'RAAST_ID' ? 'RAAST_ID' : 'IBAN';
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      if (!identifier) {
        return NextResponse.json(
          { success: false, error: 'Please enter your IBAN or Raast ID.' },
          { status: 400 }
        );
      }
      payer = { identifierKind, identifier };
    }

    const passportRes = await createSafepayPassportToken(cfg);
    const authToken = passportRes.json?.data;
    if (!authToken || typeof authToken !== 'string') {
      const diag = safepayErrorSummary('PASSPORT', passportRes);
      console.error('[safepay] raast passport failed', diag);
      return NextResponse.json(
        { success: false, error: 'Could not start Raast payment. Please try again.', ...diag },
        { status: 502 }
      );
    }

    const res = await initiateSafepayRaast(
      cfg,
      tracker,
      authToken,
      kind,
      payer,
      body.actionOverride === true
    );
    const raastPayment =
      res.json?.data?.raast_payment || res.json?.data?.tracker?.raast_payment;
    if (!raastPayment) {
      const diag = safepayErrorSummary('RAAST', res);
      console.error('[safepay] raast initiation failed', diag);
      return NextResponse.json(
        {
          success: false,
          error: 'Could not start Raast payment. Please check the details and try again.',
          ...diag,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      status: raastPayment.status || 'INITIATED',
      kind: raastPayment.kind || kind,
      qrPayload: raastPayment.qr_code?.code || null,
      expiresAtSeconds: raastPayment.expires_at?.seconds || null,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Could not start Raast payment. Please try again.' },
      { status: 500 }
    );
  }
}
