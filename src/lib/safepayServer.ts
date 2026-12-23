// Safepay embedded checkout — server-only helpers.
// Disabled until SAFEPAY_ENABLED=true AND both keys are set in the server
// environment (Vercel env vars, never in code or chat):
//   SAFEPAY_ENABLED=true
//   SAFEPAY_ENVIRONMENT=sandbox        (or "production" after KYC approval)
//   SAFEPAY_API_KEY=<public API key>   (sent to Safepay as merchant_api_key)
//   SAFEPAY_SECRET_KEY=<secret key>    (server only, never sent to browser)
// Sandbox host: https://sandbox.api.getsafepay.com
// Production host: https://api.getsafepay.com
// Docs: Advanced Checkout (cards, intent CYBERSOURCE, entry_mode raw) and
// Raast overview (intent RAAST, Dynamic QR / Request to Pay).

export interface SafepayConfig {
  enabled: boolean;
  environment: 'sandbox' | 'production';
  host: string;
  apiKey: string;
  secretKey: string;
}

export function getSafepayConfig(): SafepayConfig {
  const environment =
    (process.env.SAFEPAY_ENVIRONMENT || 'sandbox').toLowerCase() === 'production'
      ? 'production'
      : 'sandbox';
  const host =
    process.env.SAFEPAY_HOST ||
    (environment === 'production'
      ? 'https://api.getsafepay.com'
      : 'https://sandbox.api.getsafepay.com');
  // Trim whitespace/quotes that can sneak in when keys are pasted into
  // Vercel env vars. NOTE: Safepay's PUBLIC merchant API key starts with
  // "sec_" (merchant_api_key: "sec_..." in Safepay's own examples); the
  // secret key is the other value, sent only in X-SFPY-MERCHANT-SECRET.
  const clean = (v: string | undefined) =>
    (v || '').trim().replace(/^["']|["']$/g, '').trim();
  const apiKey = clean(process.env.SAFEPAY_API_KEY);
  const secretKey = clean(process.env.SAFEPAY_SECRET_KEY);
  const enabled =
    (process.env.SAFEPAY_ENABLED || '').toLowerCase() === 'true' &&
    apiKey.length > 0 &&
    secretKey.length > 0;
  return { enabled, environment, host, apiKey, secretKey };
}

async function safepayFetch(
  cfg: SafepayConfig,
  path: string,
  init: { method: string; headers: Record<string, string>; body?: unknown }
): Promise<{ status: number; json: any; text: string }> {
  const res = await fetch(`${cfg.host}${path}`, {
    method: init.method,
    headers: { 'Content-Type': 'application/json', ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text().catch(() => '');
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

export type SafepayIntent = 'CYBERSOURCE' | 'RAAST';

// Create a payment tracker (session) on the server. Amount is PKR major
// units here and converted to minor units (paisa) for Safepay.
// NOTE: Safepay rejects unsupported metadata keys (e.g. "user_id" ->
// "unsupported meta key"), so metadata carries ONLY supported keys.
// Tracker ownership/amount are recorded server-side in a pending
// payment_proofs row at session creation (see session route) and verified
// against that row when crediting (see status route).
export async function createSafepayTracker(
  cfg: SafepayConfig,
  intent: SafepayIntent,
  amountPkr: number,
  user?: string
) {
  return safepayFetch(cfg, '/order/payments/v3/', {
    method: 'POST',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
    body: {
      merchant_api_key: cfg.apiKey,
      intent,
      mode: 'payment',
      entry_mode: 'raw',
      currency: 'PKR',
      amount: Math.round(amountPkr * 100),
      // Atoms e2e/reference flow creates the tracker WITH a customer
      // (user: cus_...); payer-auth enrollment stalls at
      // PAYER_AUTH_ENROLLMENT without one.
      ...(user ? { user } : {}),
      include_fees: false,
      metadata: {
        source: 'hosted',
        order_id: `wallet-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      },
    },
  });
}

// Short-lived client token (TBT, ~1 hour) used by Atoms and Raast calls.
export async function createSafepayPassportToken(cfg: SafepayConfig) {
  return safepayFetch(cfg, '/client/passport/v1/token', {
    method: 'POST',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
    body: {},
  });
}

// Initiate a Raast Dynamic QR or Request to Pay on an existing tracker.
// payerIdentifier is transient: never log it or store it.
export async function initiateSafepayRaast(
  cfg: SafepayConfig,
  tracker: string,
  authToken: string,
  kind: 'DYNAMIC_QR' | 'RTP',
  payer?: { identifierKind: 'IBAN' | 'RAAST_ID'; identifier: string },
  actionOverride?: boolean
) {
  const raast: Record<string, unknown> = { kind, expiry_in_minutes: 15 };
  if (kind === 'RTP' && payer) {
    raast.payer = {
      identifier_kind: payer.identifierKind,
      identifier: payer.identifier,
    };
  }
  const body: Record<string, unknown> = { payload: { raast } };
  if (actionOverride) body.action = 'CREATE_RAAST_PAYMENT';
  return safepayFetch(cfg, `/order/payments/v3/${encodeURIComponent(tracker)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${authToken}` },
    body,
  });
}

export async function getSafepayTrackerStatus(
  cfg: SafepayConfig,
  tracker: string,
  authToken: string
) {
  return safepayFetch(
    cfg,
    `/order/payments/v3/${encodeURIComponent(tracker)}/status`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${authToken}` },
    }
  );
}

// Full tracker read (includes next_actions). Verified against Safepay
// docs (Fetch Tracker) and @sfpy/node-core 0.4.0 Reporter.Payments.fetch:
//   GET /reporter/api/v1/payments/{tracker}
// (GET /order/payments/v3/{tracker} is POST-only for actions -> 405.)
// Auth: SDK sends x-sfpy-merchant-secret (authType "secret"); docs curl
// shows no header. We send the merchant secret, falling back to the
// passport TBT Bearer if rejected. Response: { ok, data: { token, state,
// next_actions: { CYBERSOURCE: { kind } }, purchase_totals, ... } }.
export async function getSafepayTracker(
  cfg: SafepayConfig,
  tracker: string,
  authToken: string
) {
  const path = `/reporter/api/v1/payments/${encodeURIComponent(tracker)}`;
  const bySecret = await safepayFetch(cfg, path, {
    method: 'GET',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
  });
  if (bySecret.status < 400) return bySecret;
  const byToken = await safepayFetch(cfg, path, {
    method: 'GET',
    headers: { Authorization: `Bearer ${authToken}` },
  });
  return byToken.status < 400 ? byToken : bySecret;
}

// Request authorization with combined capture. Required after frictionless
// payer authentication — without this the tracker sits in TRACKER_STARTED
// forever and polling times out with no credit.
// Verified (docs Authorization + @sfpy/node-core Order.Tracker.action):
// POST /order/payments/v3/{tracker} with {"payload":{"authorization":
// {"do_capture":true}}}; action inferred from next_actions, no root
// "action" field. Auth: merchant secret header (capture docs) / Bearer
// TBT — we try secret first, then TBT.
export async function authorizeSafepayTracker(
  cfg: SafepayConfig,
  tracker: string,
  authToken: string
) {
  // EXACT docs example (payment journeys > Authorization): payload only,
  // NO root "action" / "use_action_chaining" fields — the action is
  // inferred from next_actions. Extra root fields can reject the call.
  const body = { payload: { authorization: { do_capture: true } } };
  const bySecret = await safepayFetch(cfg, `/order/payments/v3/${encodeURIComponent(tracker)}`, {
    method: 'POST',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
    body,
  });
  if (bySecret.status < 400) return bySecret;
  const byToken = await safepayFetch(cfg, `/order/payments/v3/${encodeURIComponent(tracker)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${authToken}` },
    body,
  });
  return byToken.status < 400 ? byToken : bySecret;
}

// Capture an already-authorized payment. Verified (docs Capture):
// POST /order/payments/v3/{tracker}, header X-SFPY-MERCHANT-SECRET,
// empty JSON body {}. Success => next_actions NOOP, state TRACKER_ENDED.
export async function captureSafepayTracker(cfg: SafepayConfig, tracker: string) {
  return safepayFetch(cfg, `/order/payments/v3/${encodeURIComponent(tracker)}`, {
    method: 'POST',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
    body: {},
  });
}

// Safe upstream error summary for logs/frontend diagnosis. Includes the
// full upstream response body with secrets/tokens redacted, so a sandbox
// 500 can be diagnosed from the screen/log without another deploy cycle.
export function safepayErrorSummary(
  stage: string,
  res: { status: number; json: any; text?: string }
) {
  const redact = (s: string) =>
    s
      .replace(/sec_[A-Za-z0-9-]+/g, 'sec_[redacted]')
      .replace(
        /("(?:secret|secret_key|token|password|api_key|merchant_api_key|auth_token|access_token)"\s*:\s*")[^"]+/gi,
        '$1[redacted]'
      )
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
      .replace(/[A-Za-z0-9+/=_-]{40,}/g, '[redacted]');
  const statusObj = res.json?.status;
  const message =
    typeof statusObj?.message === 'string'
      ? statusObj.message
      : typeof res.json?.message === 'string'
        ? res.json.message
        : typeof res.json?.error === 'string'
          ? res.json.error
          : '';
  const errors = Array.isArray(statusObj?.errors)
    ? statusObj.errors.map((e: any) => redact(String(e?.message || e?.code || e))).slice(0, 5)
    : [];
  // Never echo raw HTML (e.g. a dashboard/SPA page returned with 200 by a
  // wrong path) to logs or the browser: collapse it to a short marker.
  const rawText = res.text || '';
  const isHtml = res.json == null && /<\s*(?:!doctype|html|head|body|div|script)\b/i.test(rawText);
  const rawBody =
    res.json != null
      ? JSON.stringify(res.json)
      : isHtml
        ? '[non-JSON HTML response omitted]'
        : rawText;
  return {
    code: `SAFEPAY_${stage}_${res.status}`,
    upstreamStatus: res.status,
    upstreamMessage: message ? redact(message).slice(0, 300) : undefined,
    upstreamErrors: errors.length ? errors : undefined,
    upstreamBody: rawBody ? redact(rawBody).slice(0, 2000) : undefined,
  };
}

// Normalize a phone number to the E.164 format Safepay expects for
// customer creation (docs example: "+923331234567" — WITH the leading +,
// no spaces/dashes). Sending a missing/invalid phone_number fails customer
// creation with HTTP 400 ("phone_number not a number"), so callers must
// require a non-null result before creating a customer.
// Accepts Pakistani mobiles typed as 0300 1234567, 3001234567,
// 923001234567, 00923001234567 or +92 300 1234567 (separators and
// Arabic-Indic digits tolerated), plus other international +<digits>.
// Returns null for anything else (empty, too short/long, letters, PK
// landlines) so the checkout can ask the customer for a valid mobile.
export function normalizeSafepayPhone(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const ascii = String(raw).replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
  const compact = ascii.replace(/[\s\-().]/g, '');
  if (!compact) return null;
  // Pakistani mobile: country 92 + 10 digits starting with 3.
  const pk = compact.match(/^(?:\+92|0092|92|0)?(3\d{9})$/);
  if (pk) return `+92${pk[1]}`;
  // A +92/0092 number that is not a valid PK mobile is invalid, not a
  // generic international number (e.g. missing a digit).
  if (compact.startsWith('+92') || compact.startsWith('0092')) return null;
  // Any other international number already in +<country><number> form.
  if (/^\+[1-9]\d{6,14}$/.test(compact)) return compact;
  return null;
}

// Create a (guest) Safepay customer. Verified against Safepay docs
// (Merchant Shoppers / Express Checkout curl) and @sfpy/node-core 0.4.0
// Customers.Object (basePath "/user" + path "/customers/v1/"):
//   POST {sandbox: https://sandbox.api.getsafepay.com |
//         production: https://api.getsafepay.com}/user/customers/v1/
//   Auth: X-SFPY-MERCHANT-SECRET header (authType "secret"), NOT the
//   passport TBT Bearer. Body fields are sent directly (the SDK docs'
//   { payload: {...} } wrapper is not part of the wire format; the curl
//   example posts the fields at top level).
//   Response: data.token (cus_...) used as tracker `user` and payer-auth
//   atom `user`.
// NOTE: POST /customers/v1/ (missing /user) returns the dashboard HTML
// with HTTP 200 and no token — that was the SAFEPAY_CUSTOMER_200 failure.
export async function createSafepayCustomer(
  cfg: SafepayConfig,
  customer: { first_name: string; last_name: string; email: string; phone_number?: string }
) {
  // Docs expect E.164 (+923331234567). Only send phone_number when it
  // normalizes to a valid number — an invalid value makes Safepay reject
  // the whole customer with 400 "phone_number not a number". (The session
  // route requires a valid phone up front; this is defence in depth.)
  const phone = normalizeSafepayPhone(customer.phone_number);
  const { phone_number: _ignored, ...rest } = customer;
  return safepayFetch(cfg, '/user/customers/v1/', {
    method: 'POST',
    headers: { 'X-SFPY-MERCHANT-SECRET': cfg.secretKey },
    body: {
      ...rest,
      ...(phone ? { phone_number: phone } : {}),
      country: 'PK',
      is_guest: true,
    },
  });
}
