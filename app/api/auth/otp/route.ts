import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabaseAdmin } from '@/src/lib/supabaseAdmin';
import { sendOtpEmail } from '@/src/lib/emailService';

type OtpPurpose = 'signup' | 'signin' | 'forgot_password';

interface OtpRow {
  identifier: string;
  failed_attempts: number | null;
  locked_until: string | null;
  last_attempt_at: string | null;
}

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const SEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_IP_SENDS_PER_WINDOW = 20;
const MAX_VERIFY_ATTEMPTS = 5;

// Fallback only if the security_lockouts table is unavailable. The database
// rows are the shared source of truth across serverless instances.
const memoryRows = new Map<string, OtpRow>();

function getHmacSecret(): string {
  return (
    process.env.OTP_HMAC_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  );
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hmac(secret: string, value: string): string {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function emailHash(email: string): string {
  return sha256(email.toLowerCase().trim());
}

function sendRowId(email: string, purpose: OtpPurpose): string {
  return `otp-send:${purpose}:${emailHash(email)}`;
}

function ipRowId(ip: string): string {
  return `otp-ip:${sha256(ip)}`;
}

function codeRowPrefix(email: string, purpose: OtpPurpose): string {
  return `otp-code:${purpose}:${emailHash(email)}:`;
}

function codeRowId(email: string, purpose: OtpPurpose, token: string): string {
  return `${codeRowPrefix(email, purpose)}${sha256(token)}`;
}

async function loadRow(identifier: string): Promise<OtpRow | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('security_lockouts')
      .select('identifier, failed_attempts, locked_until, last_attempt_at')
      .eq('identifier', identifier)
      .maybeSingle();
    if (!error) return (data as OtpRow | null) || null;
  } catch {}
  return memoryRows.get(identifier) || null;
}

async function saveRow(row: OtpRow): Promise<void> {
  memoryRows.set(row.identifier, row);
  try {
    await supabaseAdmin.from('security_lockouts').upsert(row, { onConflict: 'identifier' });
  } catch {}
}

async function deleteRow(identifier: string): Promise<void> {
  memoryRows.delete(identifier);
  try {
    await supabaseAdmin.from('security_lockouts').delete().eq('identifier', identifier);
  } catch {}
}

async function deleteCodeRows(email: string, purpose: OtpPurpose): Promise<void> {
  const prefix = codeRowPrefix(email, purpose);
  for (const key of Array.from(memoryRows.keys())) {
    if (key.startsWith(prefix)) memoryRows.delete(key);
  }
  try {
    await supabaseAdmin.from('security_lockouts').delete().like('identifier', `${prefix}%`);
  } catch {}
}

function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  return forwarded.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

async function findProfile(email: string) {
  const { data: byId } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', email)
    .maybeSingle();
  if (byId) return byId;
  const { data: byEmail } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('email', email)
    .maybeSingle();
  return byEmail || null;
}

async function authUserExists(email: string): Promise<boolean> {
  try {
    const { data } = await supabaseAdmin.auth.admin.listUsers();
    const users = (data?.users || []) as Array<{ email?: string }>;
    return users.some((u) => u.email?.toLowerCase() === email);
  } catch {
    return false;
  }
}

function publicProfile(profile: any, email: string, nowIso: string) {
  return {
    id: profile?.id || email,
    name: profile?.full_name || email.split('@')[0],
    role: profile?.role || 'Regular Customer (Free)',
    balance: Number(profile?.balance || 0),
    status: profile?.status || 'active',
    lastLoginAt: nowIso,
  };
}

export async function POST(req: Request) {
  try {
    const secret = getHmacSecret();
    if (!secret) {
      return NextResponse.json(
        { success: false, error: 'OTP is not configured on the server yet. Please contact support.' },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, email, purpose, otp, verificationToken, password, fullName, phone } = body;
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'A valid email address is required for OTP.' },
        { status: 400 }
      );
    }

    const cleanPurpose: OtpPurpose =
      purpose === 'forgot_password'
        ? 'forgot_password'
        : purpose === 'signin' || purpose === 'login'
        ? 'signin'
        : 'signup';

    // ─────────────────────────────────────────────────────────────
    // 1. SEND / RESEND OTP (email only; code is never returned)
    // ─────────────────────────────────────────────────────────────
    if (action === 'send' || action === 'resend') {
      const now = Date.now();
      const sendId = sendRowId(cleanEmail, cleanPurpose);
      const ipId = ipRowId(clientIp(req));
      const [sendRow, ipRow] = await Promise.all([loadRow(sendId), loadRow(ipId)]);

      const lastSentAt = sendRow?.last_attempt_at
        ? new Date(sendRow.last_attempt_at).getTime()
        : 0;
      if (lastSentAt && now - lastSentAt < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - lastSentAt)) / 1000);
        return NextResponse.json(
          {
            success: false,
            error: `Please wait ${retryAfterSeconds} seconds before requesting a new OTP code.`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }

      const windowEnd = sendRow?.locked_until ? new Date(sendRow.locked_until).getTime() : 0;
      const sendCount = windowEnd > now ? Number(sendRow?.failed_attempts || 0) : 0;
      if (sendCount >= MAX_SENDS_PER_WINDOW) {
        return NextResponse.json(
          { success: false, error: 'Too many OTP codes requested. Please try again after some time.' },
          { status: 429 }
        );
      }

      const ipWindowEnd = ipRow?.locked_until ? new Date(ipRow.locked_until).getTime() : 0;
      const ipSendCount = ipWindowEnd > now ? Number(ipRow?.failed_attempts || 0) : 0;
      if (ipSendCount >= MAX_IP_SENDS_PER_WINDOW) {
        return NextResponse.json(
          { success: false, error: 'Too many OTP requests from this connection. Please try again later.' },
          { status: 429 }
        );
      }

      const existingProfile = await findProfile(cleanEmail);
      if (cleanPurpose === 'signup' && existingProfile) {
        return NextResponse.json(
          { success: false, error: 'An account with this email already exists. Please Sign In instead.' },
          { status: 400 }
        );
      }
      if (cleanPurpose !== 'signup' && !existingProfile && !(await authUserExists(cleanEmail))) {
        return NextResponse.json(
          {
            success: false,
            error:
              cleanPurpose === 'signin'
                ? 'No account registered with this email. Please create an account first.'
                : 'No account registered with this email address. Please check your spelling or create an account.',
          },
          { status: 404 }
        );
      }
      if (existingProfile?.status === 'banned') {
        return NextResponse.json(
          { success: false, error: 'This account is suspended. Please contact support on WhatsApp.' },
          { status: 403 }
        );
      }

      const generatedOtp = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
      const nonce = crypto.randomBytes(16).toString('hex');
      const expiresAt = now + OTP_TTL_MS;
      const signature = hmac(
        secret,
        `${cleanEmail}:${cleanPurpose}:${generatedOtp}:${expiresAt}:${nonce}`
      );
      const token = `${expiresAt}.${nonce}.${signature}`;

      // A fresh code invalidates every earlier code for this email + purpose.
      await deleteCodeRows(cleanEmail, cleanPurpose);
      await saveRow({
        identifier: codeRowId(cleanEmail, cleanPurpose, token),
        failed_attempts: 0,
        locked_until: new Date(expiresAt).toISOString(),
        last_attempt_at: new Date(now).toISOString(),
      });

      const emailResult = await sendOtpEmail({
        toEmail: cleanEmail,
        passcode: generatedOtp,
        time: '10 minutes',
        purpose: cleanPurpose,
        name: fullName || cleanEmail.split('@')[0],
      });

      if (!emailResult?.success) {
        await deleteRow(codeRowId(cleanEmail, cleanPurpose, token));
        return NextResponse.json(
          { success: false, error: 'OTP email could not be sent. Please try again.' },
          { status: 502 }
        );
      }

      await Promise.all([
        saveRow({
          identifier: sendId,
          failed_attempts: sendCount + 1,
          locked_until: new Date(windowEnd > now ? windowEnd : now + SEND_WINDOW_MS).toISOString(),
          last_attempt_at: new Date(now).toISOString(),
        }),
        saveRow({
          identifier: ipId,
          failed_attempts: ipSendCount + 1,
          locked_until: new Date(ipWindowEnd > now ? ipWindowEnd : now + SEND_WINDOW_MS).toISOString(),
          last_attempt_at: new Date(now).toISOString(),
        }),
      ]);

      return NextResponse.json({
        success: true,
        message: `6-digit OTP code sent to ${cleanEmail}`,
        verificationToken: token,
        expiresAt,
        resendAfterSeconds: 60,
      });
    }

    // ─────────────────────────────────────────────────────────────
    // 2. VERIFY OTP (one-time, latest code only, attempt-limited)
    // ─────────────────────────────────────────────────────────────
    if (action === 'verify') {
      const cleanOtp = String(otp || '').trim();
      if (!/^\d{6}$/.test(cleanOtp)) {
        return NextResponse.json(
          { success: false, error: 'Please enter all 6 digits of your OTP code.' },
          { status: 400 }
        );
      }
      if (!verificationToken) {
        return NextResponse.json(
          { success: false, error: 'Missing verification token. Please request a new OTP code.' },
          { status: 400 }
        );
      }

      const token = String(verificationToken);
      const parts = token.split('.');
      if (parts.length !== 3) {
        return NextResponse.json(
          { success: false, error: 'Invalid OTP session. Please request a new code.' },
          { status: 400 }
        );
      }
      const [expiresAtStr, nonce, signature] = parts;
      const expiresAt = Number(expiresAtStr);
      if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
        await deleteRow(codeRowId(cleanEmail, cleanPurpose, token));
        return NextResponse.json(
          { success: false, error: 'OTP code has expired. Please request a new code.' },
          { status: 400 }
        );
      }

      const rowId = codeRowId(cleanEmail, cleanPurpose, token);
      const row = await loadRow(rowId);
      if (!row) {
        return NextResponse.json(
          { success: false, error: 'This OTP code is no longer valid. Please request a new code.' },
          { status: 400 }
        );
      }
      const attempts = Number(row.failed_attempts || 0);
      if (attempts >= MAX_VERIFY_ATTEMPTS) {
        await deleteRow(rowId);
        return NextResponse.json(
          { success: false, error: 'Too many wrong OTP attempts. Please request a new code.' },
          { status: 429 }
        );
      }

      const expected = hmac(
        secret,
        `${cleanEmail}:${cleanPurpose}:${cleanOtp}:${expiresAt}:${nonce}`
      );
      if (!safeEqual(expected, signature)) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
          await deleteRow(rowId);
          return NextResponse.json(
            { success: false, error: 'Too many wrong OTP attempts. Please request a new code.' },
            { status: 429 }
          );
        }
        await saveRow({
          ...row,
          failed_attempts: nextAttempts,
          last_attempt_at: new Date().toISOString(),
        });
        return NextResponse.json(
          { success: false, error: 'Invalid OTP code. Please check your email and try again.' },
          { status: 400 }
        );
      }

      // One-time use: consume before completing the account action.
      await deleteRow(rowId);
      const nowIso = new Date().toISOString();

      if (cleanPurpose === 'signup') {
        const existingProfile = await findProfile(cleanEmail);
        if (existingProfile) {
          return NextResponse.json(
            { success: false, error: 'An account with this email already exists. Please Sign In instead.' },
            { status: 400 }
          );
        }
        const displayName = String(fullName || '').trim() || cleanEmail.split('@')[0];
        let insertResult = await supabaseAdmin
          .from('profiles')
          .insert({
            id: cleanEmail,
            full_name: displayName,
            email: cleanEmail,
            phone: phone?.trim() || null,
            role: 'Regular Customer (Free)',
            balance: 0,
            status: 'active',
            ban_reason: '',
            last_login_at: nowIso,
            created_at: nowIso,
            updated_at: nowIso,
          })
          .select()
          .maybeSingle();

        if (
          insertResult.error &&
          (insertResult.error.message?.includes('column') ||
            insertResult.error.message?.includes('schema cache'))
        ) {
          insertResult = await supabaseAdmin
            .from('profiles')
            .insert({
              id: cleanEmail,
              full_name: displayName,
              email: cleanEmail,
              role: 'Regular Customer (Free)',
              balance: 0,
              created_at: nowIso,
              updated_at: nowIso,
            })
            .select()
            .maybeSingle();
        }

        if (insertResult.error || !insertResult.data) {
          return NextResponse.json(
            { success: false, error: 'Account could not be created. Please try again.' },
            { status: 500 }
          );
        }

        if (password && String(password).trim().length >= 6) {
          try {
            await supabaseAdmin.auth.admin.createUser({
              email: cleanEmail,
              password: String(password).trim(),
              email_confirm: true,
              user_metadata: { full_name: displayName },
            });
          } catch {}
        }

        return NextResponse.json({
          success: true,
          message: 'Account verified and created successfully!',
          profile: publicProfile(insertResult.data, cleanEmail, nowIso),
        });
      }

      const profile = await findProfile(cleanEmail);
      if (profile?.status === 'banned') {
        return NextResponse.json(
          { success: false, error: 'This account is suspended. Please contact support on WhatsApp.' },
          { status: 403 }
        );
      }

      if (cleanPurpose === 'forgot_password') {
        const cleanNewPass = String(password || '').trim();
        if (cleanNewPass.length < 6) {
          return NextResponse.json(
            { success: false, error: 'New password must be at least 6 characters long.' },
            { status: 400 }
          );
        }
        try {
          const { data: userList } = await supabaseAdmin.auth.admin.listUsers();
          const users = (userList?.users || []) as Array<{ id: string; email?: string }>;
          const authUser = users.find((u) => u.email?.toLowerCase() === cleanEmail);
          if (authUser) {
            await supabaseAdmin.auth.admin.updateUserById(authUser.id, { password: cleanNewPass });
          } else {
            await supabaseAdmin.auth.admin.createUser({
              email: cleanEmail,
              password: cleanNewPass,
              email_confirm: true,
            });
          }
        } catch {}
      }

      let activeProfile = profile;
      if (!activeProfile) {
        const displayName = String(fullName || '').trim() || cleanEmail.split('@')[0];
        const insertRes = await supabaseAdmin
          .from('profiles')
          .insert({
            id: cleanEmail,
            full_name: displayName,
            email: cleanEmail,
            role: 'Regular Customer (Free)',
            balance: 0,
            status: 'active',
            last_login_at: nowIso,
            created_at: nowIso,
            updated_at: nowIso,
          })
          .select()
          .maybeSingle();
        activeProfile = insertRes?.data || null;
        if (!activeProfile) {
          return NextResponse.json(
            { success: false, error: 'Profile could not be loaded. Please try again.' },
            { status: 500 }
          );
        }
      } else {
        await supabaseAdmin
          .from('profiles')
          .update({ last_login_at: nowIso, updated_at: nowIso })
          .eq('id', activeProfile.id);
      }

      return NextResponse.json({
        success: true,
        message:
          cleanPurpose === 'forgot_password'
            ? 'Password reset successfully! Welcome back.'
            : 'OTP verified successfully! Welcome back.',
        profile: publicProfile(activeProfile, cleanEmail, nowIso),
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
  } catch (err: unknown) {
    console.error('[OTP Route] Exception:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { success: false, error: 'Server error in OTP route. Please try again.' },
      { status: 500 }
    );
  }
}
