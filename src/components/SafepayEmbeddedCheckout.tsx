'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

// Safepay embedded checkout (Cards via Safepay Atoms web component, Raast
// Dynamic QR / Request to Pay). Renders NOTHING until the server reports
// Safepay enabled (SAFEPAY_ENABLED + sandbox/production keys in env), so the
// existing JazzCash / SadaPay / Meezan methods are unchanged until then.
// The Atoms script is loaded from Safepay's CDN only after a customer opens
// the card tab on an enabled checkout. Verify the Atoms event flow against
// the sandbox account before enabling in production.

interface Props {
  userId: string;
  onCredited?: (amount: number, newBalance?: number) => void;
  onSessionStarted?: () => void;
  onPlayPop?: (freq?: number) => void;
}

type Phase = 'idle' | 'starting' | 'card' | 'raast' | 'polling' | 'done' | 'error';

// Client-side mirror of normalizeSafepayPhone in src/lib/safepayServer.ts
// (that file is server-only, so it cannot be imported here). Safepay
// customer creation requires phone_number in E.164 (+923331234567); a
// missing/invalid number fails with 400 "phone_number not a number".
// Keep both copies in sync.
function normalizePhone(raw: string): string | null {
  const ascii = String(raw || '').replace(/[٠-٩۰-۹]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
  const compact = ascii.replace(/[\s\-().]/g, '');
  if (!compact) return null;
  const pk = compact.match(/^(?:\+92|0092|92|0)?(3\d{9})$/);
  if (pk) return `+92${pk[1]}`;
  if (compact.startsWith('+92') || compact.startsWith('0092')) return null;
  if (/^\+[1-9]\d{6,14}$/.test(compact)) return compact;
  return null;
}

export default function SafepayEmbeddedCheckout({ userId, onCredited, onSessionStarted, onPlayPop }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [environment, setEnvironment] = useState<string>('sandbox');
  const [amountInput, setAmountInput] = useState<string>('500');
  const [tab, setTab] = useState<'card' | 'raast'>('card');
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState<string>('');
  const [tracker, setTracker] = useState<string>('');
  const [authToken, setAuthToken] = useState<string>('');
  const [qrPayload, setQrPayload] = useState<string>('');
  const [qrImage, setQrImage] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [diag, setDiag] = useState<string>('');
  const [identifierKind, setIdentifierKind] = useState<'IBAN' | 'RAAST_ID'>('IBAN');
  const [identifier, setIdentifier] = useState<string>('');
  const [emailInput, setEmailInput] = useState<string>('');
  const [profileEmail, setProfileEmail] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [profilePhone, setProfilePhone] = useState<string>('');
  const [rtpLocked, setRtpLocked] = useState<boolean>(false);
  const cardHostRef = useRef<HTMLDivElement | null>(null);
  const payerHostRef = useRef<HTMLDivElement | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastDiagRef = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/safepay/session?userId=${encodeURIComponent(userId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setEnabled(d?.enabled === true);
        if (d?.environment) setEnvironment(d.environment);
        if (d?.profileEmail) { setProfileEmail(d.profileEmail); setEmailInput(d.profileEmail); }
        if (d?.profilePhone) { setProfilePhone(d.profilePhone); setPhoneInput(d.profilePhone); }
      })
      .catch(() => {
        if (!cancelled) setEnabled(false);
      });
    return () => {
      cancelled = true;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [userId]);

  useEffect(() => {
    if (!qrPayload) { setQrImage(''); return; }
    QRCode.toDataURL(qrPayload, { width: 260, margin: 2 })
      .then(setQrImage).catch(() => setQrImage(''));
  }, [qrPayload]);

  if (!enabled) return null;

  const numericAmount = Math.max(0, Number(amountInput.replace(/[^0-9]/g, '')) || 0);

  const startPolling = (trackerToken: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    setPhase('polling');
    let tries = 0;
    const tick = async () => {
      tries += 1;
      if (tries > 72) {
        if (pollRef.current) clearInterval(pollRef.current);
        setSubmitting(false);
        setPhase('error');
        setMessage(`Payment confirmation is taking long. Do NOT pay again. Reference: ${trackerToken}. Last status: ${lastDiagRef.current || 'no status received'}`);
        return;
      }
      try {
        const r = await fetch(
          `/api/safepay/status?tracker=${encodeURIComponent(trackerToken)}&userId=${encodeURIComponent(userId)}`
        );
        const d = await r.json();
        const diagText = `state=${d?.state || '?'} next=${d?.nextAction || JSON.stringify(d?.nextKinds || {})}${d?.fetchError ? ` fetch=${d.fetchError}` : ''}${d?.advanceError ? ` advance=${d.advanceError}` : ''} try=${tries}`;
        lastDiagRef.current = diagText;
        setDiag(diagText);
        if (d?.state === 'TRACKER_ENDED' && d?.credited) {
          if (pollRef.current) clearInterval(pollRef.current);
          setSubmitting(false);
          setPhase('done');
          setMessage('Payment successful. Balance added to your account.');
          onCredited?.(Number(d.amount || numericAmount), d.newBalance);
        } else if (d?.needsReview) {
          if (pollRef.current) clearInterval(pollRef.current);
          setSubmitting(false);
          setPhase('error');
          setMessage(`Payment received but needs manual review. Do NOT pay again. Contact us on WhatsApp with this reference: ${trackerToken}`);
        } else if (d?.terminal) {
          if (pollRef.current) clearInterval(pollRef.current);
          setSubmitting(false); setRtpLocked(false);
          setPhase('error');
          setMessage('This payment was cancelled or expired. No balance was added. You can try again.');
        } else if (['CANCELLED', 'REJECTED', 'FAILED'].includes(d?.raastStatus)) {
          if (pollRef.current) clearInterval(pollRef.current);
          setSubmitting(false); setRtpLocked(false);
          setPhase('raast');
          setMessage('Raast request was not completed. You can try again.');
        } else {
          setMessage(`Confirming payment… (${diagText})`);
        }
      } catch {
        // keep polling
      }
    };
    void tick();
    pollRef.current = setInterval(tick, 5000);
  };

  const createSession = async (intent: 'card' | 'raast') => {
    const r = await fetch('/api/safepay/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: numericAmount, userId, intent, email: emailInput.trim(), phone: phoneInput.trim() }),
    });
    const d = await r.json();
    if (!d?.success)
      throw new Error(
        `${d?.error || 'Could not start payment.'}${d?.code ? ` (${d.code}${d?.upstreamMessage ? `: ${d.upstreamMessage}` : ''})` : ''}${d?.upstreamBody ? ` ${String(d.upstreamBody).slice(0, 600)}` : ''}`
      );
    setTracker(d.tracker);
    onSessionStarted?.();
    setAuthToken(d.authToken);
    if (d.environment) setEnvironment(d.environment);
    return d as { tracker: string; authToken: string; environment: string; safepayUser?: string };
  };

  const loadAtomsScript = () =>
    new Promise<void>((resolve, reject) => {
      if (window.customElements?.get('safepay-card-atom')) return resolve();
      document.querySelector('script[data-safepay-atoms]')?.remove();
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@sfpy/atoms@0.3.11/dist/components/index.global.js';
      script.async = true;
      script.dataset.safepayAtoms = 'true';
      script.onload = () => {
        // Wait until the web components are actually registered.
        const t = setTimeout(() => reject(new Error('Could not load card form.')), 10000);
        Promise.all([
          window.customElements.whenDefined('safepay-card-atom'),
          window.customElements.whenDefined('safepay-payer-auth-atom'),
        ]).then(() => { clearTimeout(t); resolve(); }).catch(() => reject(new Error('Could not load card form.')));
      };
      script.onerror = () => reject(new Error('Could not load card form.'));
      document.head.appendChild(script);
    });

  const startCard = async () => {
    onPlayPop?.(640);
    setMessage('');
    if (!userId) return setMessage('Please log in first so the balance can be added to your account.');
    if (numericAmount < 50) return setMessage('Minimum amount is Rs. 50.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) return setMessage('Please enter your email address above before paying by card.');
    const normalizedPhone = normalizePhone(phoneInput);
    if (!normalizedPhone) return setMessage('Please enter a valid mobile number above (e.g. 0300 1234567) before paying by card.');
    setPhase('starting');
    try {
      const session = await createSession('card');
      setProfileEmail(emailInput.trim());
      setProfilePhone(normalizedPhone);
      setPhoneInput(normalizedPhone);
      await loadAtomsScript();
      setPhase('card');
      setMessage('Loading secure card form…');
      requestAnimationFrame(() => {
        const host = cardHostRef.current;
        if (!host) return;
        host.innerHTML = '';
        const env = session.environment || environment;
        // Safe diagnostics only: never log the auth token / tracker in full.
        console.info('[safepay-atoms] mounting card atom', {
          environment: env,
          trackerPrefix: String(session.tracker || '').slice(0, 12),
          authTokenPresent: Boolean(session.authToken),
          authTokenLength: String(session.authToken || '').length,
        });
        let atomReady = false;
        const onCspViolation = (ev: SecurityPolicyViolationEvent) => {
          const blocked = String(ev.blockedURI || '');
          if (!/getsafepay/i.test(blocked) && !/frame/i.test(ev.violatedDirective || '')) return;
          console.error('[safepay-atoms] CSP blocked Safepay iframe', {
            directive: ev.violatedDirective,
            blockedOrigin: (() => { try { return new URL(blocked).origin; } catch { return blocked.slice(0, 80); } })(),
          });
          setMessage('Card form was blocked by the website security policy (CSP frame-src). Please contact support.');
        };
        document.addEventListener('securitypolicyviolation', onCspViolation);
        const readyTimer = setTimeout(() => {
          document.removeEventListener('securitypolicyviolation', onCspViolation);
          if (!atomReady) {
            const frame = host.querySelector('iframe') as HTMLIFrameElement | null;
            let frameOrigin = 'no-iframe';
            try { if (frame?.src) frameOrigin = new URL(frame.src).origin; } catch { frameOrigin = 'unparseable-src'; }
            console.error('[safepay-atoms] card atom not ready in 12s', { environment: env, frameOrigin });
            setMessage(`Card form did not load (atom not ready, iframe: ${frameOrigin}). Please try again or contact support.`);
          }
        }, 12000);
        const payer = document.createElement('safepay-payer-auth-atom') as any;
        const closeAuth = () => { payer.style.display = 'none'; };
        Object.assign(payer, {
          environment: env, tracker: session.tracker, authToken: session.authToken, user: session.safepayUser || '',
          authorizationOptions: { do_capture: true, do_card_on_file: false },
          onPayerAuthenticationSuccess: () => { closeAuth(); setDiag('payer-auth=SUCCESS'); setMessage('Bank verification complete. Confirming payment…'); startPolling(session.tracker); },
          onPayerAuthenticationFrictionless: () => { closeAuth(); setDiag('payer-auth=FRICTIONLESS'); setMessage('Confirming payment…'); startPolling(session.tracker); },
          onPayerAuthenticationFailure: () => { closeAuth(); setSubmitting(false); setPhase('card'); setMessage('Bank verification failed. Please try again.'); },
          onPayerAuthenticationRequired: () => { setDiag('payer-auth=REQUIRED'); setMessage('Please complete bank verification below.'); },
          onPayerAuthenticationUnavailable: (data: any) => { closeAuth(); setSubmitting(false); setPhase('card'); setDiag(`payer-auth=UNAVAILABLE ${JSON.stringify(data || {}).slice(0, 200)}`); setMessage('Bank verification could not be completed for this card. No balance was added. Please try again.'); },
          onSafepayError: (e: any) => { closeAuth(); setSubmitting(false); setPhase('card'); setMessage(e?.message || 'Card payment could not be completed. Please try again.'); },
        });
        payer.style.display = 'none';
        payer.style.width = '100%'; payer.style.height = '480px'; payer.style.minHeight = '480px';
        const el = document.createElement('safepay-card-atom') as any;
        // Atoms 0.3.11: string config may be kebab-case attributes
        // (environment / auth-token / tracker) OR camelCase properties;
        // callbacks/objects must be properties. We set properties before
        // appending so connectedCallback initialises with full config.
        // authToken is the short-lived passport TBT from
        // /client/passport/v1/token (example name: CLIENT_SECRET) — no
        // separate client secret is required, and the merchant secret
        // key must never be sent to the browser.
        Object.assign(el, {
          environment: env, authToken: session.authToken, tracker: session.tracker,
          validationEvent: 'submit',
          inputStyle: { fontFamily: 'Inter, system-ui, sans-serif', fontSize: '16px', color: '#111827' },
          onReady: () => {
            atomReady = true;
            clearTimeout(readyTimer);
            document.removeEventListener('securitypolicyviolation', onCspViolation);
            console.info('[safepay-atoms] card atom ready', { environment: env });
            setMessage('');
          },
          onError: (e: any) => {
            const detail = [e?.code, e?.message || e?.error].filter(Boolean).join(': ');
            console.error('[safepay-atoms] card atom error', { code: e?.code, message: e?.message || e?.error });
            setMessage(detail ? `Card form error (${detail}). Please try again.` : 'Please check your card details and try again.');
          },
          onDiscountApplied: (data: any) => { if (data?.discountBody) payer.discountBody = data.discountBody; },
          onProceedToAuthentication: (data: any) => {
            payer.deviceDataCollectionJWT = data?.accessToken;
            payer.deviceDataCollectionURL = data?.deviceDataCollectionURL;
            payer.setAttribute('device-data-collection-jwt', data?.accessToken || '');
            payer.setAttribute('device-data-collection-url', data?.deviceDataCollectionURL || '');
            setDiag(`payer-auth=PROCEED ddc=${Boolean(data?.accessToken && data?.deviceDataCollectionURL)}`);
            payer.style.display = 'block';
            startPolling(session.tracker);
            setMessage('Please complete bank verification below.');
          },
        });
        // Atoms internal root/wrapper/iframe are height:100%, so the host
        // needs an explicit height (package example uses a 2.6rem frame);
        // min-height alone can collapse the secure iframe to a grey strip.
        host.style.height = '56px';
        el.style.display = 'block'; el.style.width = '100%'; el.style.height = '56px'; el.style.minHeight = '56px';
        host.appendChild(el);
        const payerHost = payerHostRef.current;
        if (payerHost) { payerHost.innerHTML = ''; payerHost.appendChild(payer); }
        else host.appendChild(payer);
      });
    } catch (e) {
      setPhase('error');
      setMessage(e instanceof Error ? e.message : 'Could not start payment.');
    }
  };

  const submitCard = () => {
    if (submitting || phase === 'polling') return;
    setSubmitting(true);
    const el = cardHostRef.current?.querySelector('safepay-card-atom') as
      | (HTMLElement & { submit?: () => void; fetchValidity?: () => Promise<boolean> })
      | null;
    if (el?.submit) {
      const doSubmit = () => { el.submit?.(); setMessage('Processing card payment. Please complete any bank verification shown.'); };
      const fv = (el as any).fetchValidity;
      if (typeof fv === 'function') fv.call(el).then((ok: boolean) => ok ? doSubmit() : (setSubmitting(false), setMessage('Please check your card details and try again.'))).catch(doSubmit);
      else doSubmit();
    } else {
      setSubmitting(false);
      setMessage('Card form is still loading. Please wait a moment.');
    }
  };

  const startRaastQr = async () => {
    onPlayPop?.(640);
    setMessage('');
    if (!userId) return setMessage('Please log in first so the balance can be added to your account.');
    if (numericAmount < 50) return setMessage('Minimum amount is Rs. 50.');
    setPhase('starting');
    try {
      const session = await createSession('raast');
      const r = await fetch('/api/safepay/raast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracker: session.tracker, userId, kind: 'DYNAMIC_QR' }),
      });
      const d = await r.json();
      if (!d?.success)
        throw new Error(
          `${d?.error || 'Could not start Raast payment.'}${d?.code ? ` (${d.code})` : ''}${d?.upstreamBody ? ` ${String(d.upstreamBody).slice(0, 600)}` : ''}`
        );
      setQrPayload(d.qrPayload || '');
      setPhase('raast');
      setMessage('Scan this Raast QR with your banking app, or pay using IBAN / Raast ID below.');
      startPolling(session.tracker);
    } catch (e) {
      setPhase('error');
      setMessage(e instanceof Error ? e.message : 'Could not start Raast payment.');
    }
  };

  const startRtp = async () => {
    if (!tracker || !identifier.trim()) {
      setMessage('Please enter your IBAN or Raast ID.');
      return;
    }
    setMessage('');
    try {
      const r = await fetch('/api/safepay/raast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracker,
          userId,
          kind: 'RTP',
          identifierKind,
          identifier: identifier.trim(),
          actionOverride: Boolean(qrPayload),
        }),
      });
      const d = await r.json();
      if (!d?.success)
        throw new Error(
          `${d?.error || 'Could not send Raast request.'}${d?.code ? ` (${d.code})` : ''}${d?.upstreamBody ? ` ${String(d.upstreamBody).slice(0, 600)}` : ''}`
        );
      setRtpLocked(true);
      setQrPayload('');
      setMessage('Request sent. Please approve it in your banking app.');
      startPolling(tracker);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not send Raast request.');
    }
  };

  return (
    <div className="mt-4 p-4 rounded-2xl bg-white/90 border border-indigo-200 space-y-3">
      <div className="text-sm font-extrabold text-slate-900">
        Pay by Card or Raast {environment === 'sandbox' ? '(Test Mode)' : ''}
      </div>
      <div className="text-xs font-semibold text-slate-600">
        Pay inside this website. By paying you agree to our{' '}
        <a href="/terms" className="text-purple-700 hover:underline font-extrabold">Terms &amp; Conditions</a>{' '}
        and{' '}
        <a href="/refund-policy" className="text-emerald-700 hover:underline font-extrabold">Refund Policy</a>.
      </div>

      <label className="block text-xs font-extrabold text-slate-900">
        Amount (Rs.)
        <input
          type="text"
          inputMode="numeric"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9]/g, ''))}
          disabled={rtpLocked || phase === 'polling' || phase === 'card'}
          className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-indigo-300 font-bold text-sm text-slate-900"
        />
      </label>

      {tab === 'card' && (
        <label className="block text-xs font-extrabold text-slate-900">
          Email address {profileEmail ? '' : '(required for card payment)'}
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            disabled={phase === 'polling' || phase === 'card'}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-indigo-300 font-bold text-sm text-slate-900"
          />
          {!profileEmail && (
            <span className="block mt-1 text-[11px] font-semibold text-slate-600">
              Your profile has no email yet. Enter it here — it will be saved to your profile.
            </span>
          )}
        </label>
      )}

      {tab === 'card' && (
        <label className="block text-xs font-extrabold text-slate-900">
          Mobile number {profilePhone ? '' : '(required for card payment)'}
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0300 1234567"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            disabled={phase === 'polling' || phase === 'card'}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-indigo-300 font-bold text-sm text-slate-900"
          />
          {!profilePhone && (
            <span className="block mt-1 text-[11px] font-semibold text-slate-600">
              Your profile has no valid mobile number yet. Enter it here — it will be saved to your profile.
            </span>
          )}
        </label>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={rtpLocked || phase === 'polling' || submitting}
          onClick={() => setTab('card')}
          className={`flex-1 px-4 py-2.5 rounded-xl font-extrabold text-xs cursor-pointer ${tab === 'card' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 border border-slate-300'}`}
        >
          Card
        </button>
        <button
          type="button"
          disabled={rtpLocked || phase === 'polling' || submitting}
          onClick={() => setTab('raast')}
          className={`flex-1 px-4 py-2.5 rounded-xl font-extrabold text-xs cursor-pointer ${tab === 'raast' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700 border border-slate-300'}`}
        >
          Raast
        </button>
      </div>

      {tab === 'card' && phase !== 'card' && phase !== 'polling' && phase !== 'done' && (
        <button
          type="button"
          onClick={startCard}
          disabled={phase === 'starting'}
          className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-extrabold text-sm shadow-lg cursor-pointer disabled:opacity-60"
        >
          {phase === 'starting' ? 'Starting…' : `Pay Rs. ${numericAmount.toLocaleString()} by Card`}
        </button>
      )}

      {tab === 'card' && (phase === 'card' || phase === 'polling') && (
        <div className="space-y-3">
          <div ref={cardHostRef} />
          <div ref={payerHostRef} />
          <button
            type="button"
            disabled={submitting || phase === 'polling'}
            onClick={submitCard}
            className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-extrabold text-sm shadow-lg cursor-pointer"
          >
            {submitting || phase === 'polling' ? 'Processing…' : 'Pay Now'}
          </button>
        </div>
      )}

      {tab === 'raast' && phase !== 'raast' && phase !== 'polling' && phase !== 'done' && (
        <button
          type="button"
          onClick={startRaastQr}
          disabled={phase === 'starting'}
          className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm shadow-lg cursor-pointer disabled:opacity-60"
        >
          {phase === 'starting' ? 'Starting…' : `Pay Rs. ${numericAmount.toLocaleString()} by Raast`}
        </button>
      )}

      {tab === 'raast' && (phase === 'raast' || phase === 'polling') && (
        <div className="space-y-3">
          {qrPayload && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-extrabold text-slate-900 mb-1">Raast QR Code</div>
              {qrImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrImage} alt="Raast QR Code" className="mx-auto w-[220px] h-[220px]" />
              ) : (
                <div className="text-[10px] break-all font-mono text-slate-600 select-all">{qrPayload}</div>
              )}
              <button type="button" onClick={() => navigator.clipboard?.writeText(qrPayload)}
                className="mt-2 w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-extrabold cursor-pointer">
                Copy Raast QR Payload
              </button>
            </div>
          )}
          {!rtpLocked && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-900">Or pay using IBAN / Raast ID</div>
              <div className="flex gap-2">
                <select
                  value={identifierKind}
                  onChange={(e) => setIdentifierKind(e.target.value as 'IBAN' | 'RAAST_ID')}
                  className="px-3 py-2.5 rounded-xl bg-white border-2 border-indigo-300 font-bold text-xs text-slate-900"
                >
                  <option value="IBAN">IBAN</option>
                  <option value="RAAST_ID">Raast ID</option>
                </select>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={identifierKind === 'IBAN' ? 'PK00XXXX0000000000000000' : 'Your Raast ID'}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border-2 border-indigo-300 font-bold text-xs text-slate-900"
                />
              </div>
              <button
                type="button"
                onClick={startRtp}
                className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm shadow-lg cursor-pointer"
              >
                Send Raast Request
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'polling' && (
        <div className="text-xs font-bold text-slate-600">Waiting for payment confirmation…</div>
      )}
      {diag && (
        <div className="text-[11px] font-mono font-bold text-slate-500 break-all">Status: {diag}</div>
      )}
      {message && (
        <div className={`text-xs font-bold ${phase === 'done' ? 'text-emerald-700' : 'text-slate-700'}`}>
          {message}
        </div>
      )}
      {/* authToken is held only for the Atoms element above; never displayed. */}
      <span className="hidden">{authToken ? 'session-ready' : ''}</span>
    </div>
  );
}
