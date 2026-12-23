import { NextResponse } from 'next/server';
import {
  getSafepayConfig,
  createSafepayTracker,
  createSafepayPassportToken,
  safepayErrorSummary,
} from '@/src/lib/safepayServer';
import { sanitizeString } from '@/src/lib/securitySanitizer';

// GET: is Safepay embedded checkout enabled? (No keys are ever returned.)
export async function GET() {
  const cfg = getSafepayConfig();
  return NextResponse.json({ success: true, enabled: cfg.enabled, environment: cfg.environment });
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

    const trackerRes = await createSafepayTracker(cfg, intent, amount, userId);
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

    return NextResponse.json({
      success: true,
      enabled: true,
      environment: cfg.environment,
      tracker,
      authToken,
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
