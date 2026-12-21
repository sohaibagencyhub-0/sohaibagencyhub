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
  const adminEmail =
    process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    'sohaibagencyhubofficial@gmail.com';

  return { serviceId, templateId, publicKey, privateKey, adminEmail };
}

/**
 * Universal sender using @emailjs/browser (Client) and REST API (Server)
 */
async function sendEmailViaRest(templateParams: Record<string, any>): Promise<{ success: boolean; error?: string }> {
  const { serviceId, templateId, publicKey, privateKey } = getEmailCredentials();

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
 * Send 6-Digit VIP OTP Security Verification Code
 */
export async function sendOtpEmail(data: EmailOtpParams) {
  const isForgot = data.purpose === 'forgot_password';
  const isLogin = data.purpose === 'signin' || data.purpose === 'login';
  const subject = isForgot
    ? 'Sohaib Agency Hub - Your password reset OTP code'
    : isLogin
    ? 'Sohaib Agency Hub - Your login OTP code'
    : 'Sohaib Agency Hub - Your OTP verification code';

  const message = isForgot
    ? `Your VIP Password Reset code is ${data.passcode}. This code is valid for ${data.time || '10 minutes'}. If you did not request this, please disregard.`
    : isLogin
    ? `Your 1-time VIP Sign In verification code is ${data.passcode}. Valid for ${data.time || '10 minutes'}. Enter this code to sign in to your VIP Account.`
    : `Welcome to Sohaib Agency Hub! Your VIP account registration verification code is ${data.passcode}. Valid for ${data.time || '10 minutes'}.`;

  return sendEmailViaRest({
    to_name: data.name || 'User',
    to_email: data.toEmail,
    email: data.toEmail,
    user_email: data.toEmail,
    recipient: data.toEmail,
    reply_to: data.toEmail,
    to: data.toEmail,
    send_to: data.toEmail,
    from_name: 'Sohaib Agency Hub',
    from_email: 'sohaibagencyhubofficial@gmail.com',
    passcode: data.passcode,
    time: data.time || '10 minutes',
    subject: subject,
    message: message,
    date: new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' }),
  });
}
