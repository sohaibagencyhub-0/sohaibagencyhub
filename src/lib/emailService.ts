/**
 * EmailJS Notification Service — Sohaib Agency Hub
 * Sends instant email alerts for Contact inquiries, New Orders, Payment Proofs, and VIP OTP Security.
 * Supports both Client-Side (@emailjs/browser) and Server-Side (REST API) execution.
 */

export interface EmailContactParams {
  name: string;
  phone: string;
  email?: string;
  department?: string;
  message: string;
  ticketId?: string;
}

export interface EmailOtpParams {
  toEmail: string;
  passcode: string;
  time?: string;
  purpose?: 'signup' | 'forgot_password' | 'signin' | 'login';
  name?: string;
}

export interface EmailOrderParams {
  orderId: string;
  userId: string;
  serviceTitle: string;
  packageTier: string;
  price: number;
  userInput?: string;
  customerEmail?: string;
}

export interface EmailPaymentParams {
  proofId: string;
  userId: string;
  amount: number;
  method: string;
  senderName: string;
  senderNumber: string;
  trxId: string;
  userNote?: string;
}

function getEmailCredentials() {
  const serviceId =
    process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ||
    process.env.EMAILJS_SERVICE_ID ||
    'service_g4ph26t';
  const templateId =
    process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ||
    process.env.EMAILJS_TEMPLATE_ID ||
    'template_2cnajy8';
  const publicKey =
    process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ||
    process.env.EMAILJS_PUBLIC_KEY ||
    process.env.EMAILJS_USER_ID ||
    'fVs-r1QBy4OrgmRtF';
  const privateKey =
    process.env.EMAILJS_PRIVATE_KEY ||
    process.env.EMAILJS_ACCESS_TOKEN ||
    '93cFr9zeG7vFrdBp1APjK';
  const otpTemplateId =
    process.env.EMAILJS_OTP_TEMPLATE_ID ||
    process.env.NEXT_PUBLIC_EMAILJS_OTP_TEMPLATE_ID ||
    'template_36pw4lf';
  const adminEmail =
    process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    'sohaibagencyhubofficial@gmail.com';

  return { serviceId, templateId, otpTemplateId, publicKey, privateKey, adminEmail };
}

/**
 * Universal sender using @emailjs/browser (Client) and REST API (Server)
 */
async function sendEmailViaRest(templateParams: Record<string, any>, templateIdOverride?: string): Promise<{ success: boolean; error?: string }> {
  const { serviceId, templateId: defaultTemplateId, publicKey, privateKey } = getEmailCredentials();
  const templateId = templateIdOverride || defaultTemplateId;

  if (!serviceId || !templateId || !publicKey) {
    console.warn('[EmailJS] Keys not fully configured in environment. Skipping.');
    return { success: false, error: 'EmailJS credentials not configured' };
  }

  // 1. Client-Side Browser Execution if sdk available
  if (typeof window !== 'undefined') {
    try {
      // Dynamic import to avoid SSR errors
      const emailjs = (await import('@emailjs/browser')).default;
      await emailjs.send(serviceId, templateId, templateParams, publicKey);
      return { success: true };
    } catch {
      // Fallback to server REST API
    }
  }

  // 2. Server-Side Execution via REST API
  try {
    const payload: Record<string, any> = {
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: templateParams,
    };

    if (privateKey) {
      payload.accessToken = privateKey;
    }

    const siteOrigin =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://sohaibagencyhub.vercel.app');

    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: siteOrigin,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      return { success: true };
    }

    const text = await response.text();
    console.error('[EmailJS] API error response:', text);
    return { success: false, error: text };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.error('[EmailJS] Exception:', msg);
    return { success: false, error: msg };
  }
}

/**
 * Send Contact Support Inquiry to Admin
 */
export async function sendContactInquiryEmail(data: EmailContactParams) {
  const { adminEmail } = getEmailCredentials();
  return sendEmailViaRest({
    to_name: 'Sohaib Agency Hub Admin',
    to_email: adminEmail,
    from_name: data.name || 'Client Inquiry',
    from_email: data.email || 'noreply@sohaibagencyhub.com',
    phone: data.phone || 'N/A',
    department: data.department || 'General Support',
    subject: `📩 New Ticket [${data.ticketId || 'CONTACT'}]: ${data.name}`,
    message: data.message,
    ticket_id: data.ticketId || '',
    date: new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }),
  });
}

/**
 * Send New Service Order Notification to Admin
 */
export async function sendOrderNotificationEmail(data: EmailOrderParams) {
  const { adminEmail } = getEmailCredentials();
  return sendEmailViaRest({
    to_name: 'Sohaib Agency Hub Admin',
    to_email: adminEmail,
    from_name: data.userId,
    from_email: data.customerEmail || 'orders@sohaibagencyhub.com',
    subject: `🛍️ New Order [${data.orderId}]: ${data.serviceTitle} (Rs. ${data.price})`,
    order_id: data.orderId,
    service_title: data.serviceTitle,
    package_tier: data.packageTier,
    price: `Rs. ${data.price.toLocaleString()}`,
    user_id: data.userId,
    user_input: data.userInput || 'None',
    message: `New purchase by ${data.userId} for ${data.serviceTitle} (${data.packageTier}). Amount: Rs. ${data.price}`,
    date: new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }),
  });
}

/**
 * Send Wallet Deposit / Payment Proof Notification to Admin
 */
export async function sendPaymentProofEmail(data: EmailPaymentParams) {
  const { adminEmail } = getEmailCredentials();
  return sendEmailViaRest({
    to_name: 'Sohaib Agency Hub Admin',
    to_email: adminEmail,
    from_name: data.senderName,
    subject: `💰 New Deposit Proof [${data.proofId}]: Rs. ${data.amount} via ${data.method}`,
    proof_id: data.proofId,
    user_id: data.userId,
    amount: `Rs. ${data.amount.toLocaleString()}`,
    method: data.method,
    sender_name: data.senderName,
    sender_number: data.senderNumber,
    trx_id: data.trxId,
    user_note: data.userNote || 'Wallet Top-Up',
    message: `Customer ${data.senderName} (${data.senderNumber}) submitted deposit proof of Rs. ${data.amount} via ${data.method}. Trx ID: ${data.trxId}`,
    date: new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }),
  });
}

/**
 * Branded OTP email (HTML receipt/card style + clean plain-text fallback).
 * The HTML is passed to EmailJS as {{message_html}} / {{{message_html}}};
 * see EMAILJS_OTP_TEMPLATE.md for the one-time dashboard template setup.
 * Until that template is set, the clean text `message` (code shown once by
 * the existing template's code line) keeps the current template tidy.
 */
export function buildOtpEmail(data: EmailOtpParams) {
  const isForgot = data.purpose === 'forgot_password';
  const isLogin = data.purpose === 'signin' || data.purpose === 'login';
  const heading = isForgot
    ? 'Reset your password'
    : isLogin
    ? 'Your login code'
    : 'Verify your email';
  const intro = isForgot
    ? 'Use this code to reset your Sohaib Agency Hub password.'
    : isLogin
    ? 'Use this code to sign in to your Sohaib Agency Hub account.'
    : 'Welcome to Sohaib Agency Hub. Use this code to verify your email and create your account.';
  const subject = `Your verification code — Sohaib Agency Hub`;
  const validity = data.time || '10 minutes';
  const name = (data.name || '').trim();

  const text = [
    `Sohaib Agency Hub`,
    ``,
    heading,
    ``,
    intro,
    ``,
    `Your code: ${data.passcode}`,
    `(Code ko dabaa kar Copy karein / Press and hold the code to copy)`,
    `Login page: https://sohaibagencyhub.site/login`,
    ``,
    `This code is valid for ${validity}. If you did not request it, ignore this email.`,
    ``,
    `https://sohaibagencyhub.site`,
  ].join('\n');

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"></head>
<body style="margin:0;padding:0;background:#f4f1fa;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1fa;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #eadff5;">
<tr><td style="background:linear-gradient(90deg,#ec4899,#a855f7);padding:22px 24px;text-align:center;">
<img src="https://sohaibagencyhub.site/icons/icon-192.png" width="56" height="56" alt="Sohaib Agency Hub" style="border-radius:14px;background:#ffffff;">
<div style="color:#ffffff;font-size:20px;font-weight:800;margin-top:10px;">Sohaib Agency Hub</div>
<div style="color:#ffe4f1;font-size:12px;margin-top:2px;">sohaibagencyhub.site</div>
</td></tr>
<tr><td style="padding:26px 24px 8px;text-align:center;">
<div style="font-size:19px;font-weight:800;color:#1e1b2e;">${heading}</div>
<p style="font-size:14px;line-height:1.55;color:#55506b;margin:10px 0 0;">${name ? `Assalam-o-Alaikum ${name},<br>` : ''}${intro}</p>
</td></tr>
<tr><td style="padding:18px 24px 6px;text-align:center;">
<div style="display:inline-block;background:#fdf2f8;border:2px dashed #ec4899;border-radius:16px;padding:16px 26px;">
<span style="font-family:'Courier New',monospace;font-size:36px;font-weight:800;letter-spacing:8px;color:#be185d;">${data.passcode}</span>
</div>
<div style="font-size:13px;font-weight:700;color:#be185d;margin-top:12px;">📋 Code ko dabaa kar rakhein, phir Copy karein</div>
<div style="font-size:12px;color:#8a84a3;margin-top:3px;">Press and hold the code, then tap Copy</div>
<div style="margin-top:16px;">
<a href="https://sohaibagencyhub.site/login" style="display:inline-block;background:linear-gradient(90deg,#ec4899,#a855f7);color:#ffffff;font-size:15px;font-weight:800;text-decoration:none;padding:13px 30px;border-radius:999px;">Login Page Kholein →</a>
</div>
</td></tr>
<tr><td style="padding:14px 24px 24px;text-align:center;">
<p style="font-size:13px;line-height:1.55;color:#55506b;margin:0;">This code is valid for <b>${validity}</b>.<br>
If you did not request this code, ignore this email — your account stays safe.</p>
</td></tr>
<tr><td style="background:#faf7ff;border-top:1px solid #eadff5;padding:16px 24px;text-align:center;">
<a href="https://sohaibagencyhub.site" style="color:#a855f7;font-size:13px;font-weight:700;text-decoration:none;">sohaibagencyhub.site</a>
<div style="font-size:11px;color:#8a84a3;margin-top:4px;">Sohaib Agency Hub — Digital services, delivered fast.</div>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject, heading, intro, text, html, validity };
}

/**
 * Send OTP via Resend (free tier) FROM info@sohaibagencyhub-official.com.
 * Server-only: RESEND_API_KEY must be a server env var (never NEXT_PUBLIC_).
 * Returns null when Resend is not configured, so caller falls back to EmailJS.
 */
async function sendOtpViaResend(
  data: EmailOtpParams,
  subject: string,
  text: string,
  html: string
): Promise<{ success: boolean; error?: string } | null> {
  if (typeof window !== 'undefined') return null;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  const from =
    process.env.OTP_FROM_EMAIL ||
    'Sohaib Agency Hub <info@sohaibagencyhub-official.com>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [data.toEmail],
        reply_to: 'info@sohaibagencyhub-official.com',
        subject,
        html,
        text,
      }),
    });
    if (response.ok) return { success: true };
    const body = await response.text();
    console.error('[Resend] OTP send failed:', response.status, body.slice(0, 300));
    return { success: false, error: `Resend ${response.status}` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.error('[Resend] Exception:', msg);
    return { success: false, error: msg };
  }
}

/**
 * Send 6-Digit OTP Verification Code (branded HTML + clean text fallback)
 * Provider order: Resend (info@ sender, when RESEND_API_KEY is set and the
 * domain is verified) -> EmailJS Gmail fallback (branded template).
 */
export async function sendOtpEmail(data: EmailOtpParams) {
  const { otpTemplateId } = getEmailCredentials();
  const { subject, heading, intro, text, html, validity } = buildOtpEmail(data);

  const resendResult = await sendOtpViaResend(data, subject, text, html);
  if (resendResult?.success) return resendResult;
  // Resend not configured or failed (e.g. domain not verified yet):
  // fall through to EmailJS so the OTP still arrives.

  // Clean one-line message WITHOUT the code: the current shared EmailJS
  // template prints the code itself, so the code appears exactly once.
  const message = `${intro} Your code is below and is valid for ${validity}. If you did not request this code, ignore this email.`;

  return sendEmailViaRest(
    {
      to_name: data.name || 'Customer',
      to_email: data.toEmail,
      email: data.toEmail,
      user_email: data.toEmail,
      recipient: data.toEmail,
      reply_to: 'info@sohaibagencyhub-official.com',
      to: data.toEmail,
      send_to: data.toEmail,
      from_name: 'Sohaib Agency Hub',
      from_email: 'info@sohaibagencyhub-official.com',
      sender_email: 'info@sohaibagencyhub-official.com',
      passcode: data.passcode,
      otp_code: data.passcode,
      heading,
      intro,
      time: validity,
      subject,
      message,
      message_text: text,
      message_html: html,
      html_message: html,
      otp_html: html,
      date: new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }),
    },
    otpTemplateId
  );
}
