# Branded OTP Email — EmailJS Dashboard Setup (one-time)

The site code already sends every OTP variable (`heading`, `intro`,
`passcode`, `time`, `message_html`, clean text `message`). EmailJS renders
the email from a template stored in the EmailJS dashboard, so the branded
design needs this one-time dashboard step. Until it is done, OTP emails use
the old shared template but with a clean message and the code shown once.

## Steps

1. Open https://dashboard.emailjs.com → **Email Templates** → **Create New Template**.
   (Do NOT edit the existing shared template — contact/order/payment emails use it.)
2. Template settings:
   - **Subject:** `{{subject}}`
   - **To Email:** `{{to_email}}`
   - **From Name:** `Sohaib Agency Hub`
   - **From Name:** `Sohaib Agency Hub`
   - **From Email:** `info@sohaibagencyhub-official.com`
   - **Reply To:** `info@sohaibagencyhub-official.com`
3. Switch the content editor to **HTML** (code view) and paste the HTML below.
4. Save, copy the new **Template ID**.
5. In Vercel project `sohaibagencyhub-site` → Settings → Environment Variables,
   add `EMAILJS_OTP_TEMPLATE_ID` = the new Template ID, then redeploy.
6. Test: site → Login → email OTP. The email should arrive as the branded
   card below. In Gmail, press-and-hold the big code → **Copy**, then on the
   site tap **📋 Paste Code** (or long-press the first OTP box → Paste).

## Template HTML (paste in EmailJS)

```html
<!doctype html>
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
<div style="font-size:19px;font-weight:800;color:#1e1b2e;">{{heading}}</div>
<p style="font-size:14px;line-height:1.55;color:#55506b;margin:10px 0 0;">Assalam-o-Alaikum {{to_name}},<br>{{intro}}</p>
</td></tr>
<tr><td style="padding:18px 24px 6px;text-align:center;">
<div style="display:inline-block;background:#fdf2f8;border:2px dashed #ec4899;border-radius:16px;padding:16px 26px;">
<span style="font-family:'Courier New',monospace;font-size:36px;font-weight:800;letter-spacing:8px;color:#be185d;">{{passcode}}</span>
</div>
<div style="font-size:13px;font-weight:700;color:#be185d;margin-top:12px;">📋 Code ko dabaa kar rakhein, phir Copy karein</div>
<div style="font-size:12px;color:#8a84a3;margin-top:3px;">Press and hold the code, then tap Copy</div>
<div style="margin-top:16px;">
<a href="https://sohaibagencyhub.site/login" style="display:inline-block;background:linear-gradient(90deg,#ec4899,#a855f7);color:#ffffff;font-size:15px;font-weight:800;text-decoration:none;padding:13px 30px;border-radius:999px;">Login Page Kholein →</a>
</div>
</td></tr>
<tr><td style="padding:14px 24px 24px;text-align:center;">
<p style="font-size:13px;line-height:1.55;color:#55506b;margin:0;">This code is valid for <b>{{time}}</b>.<br>
If you did not request this code, ignore this email — your account stays safe.</p>
</td></tr>
<tr><td style="background:#faf7ff;border-top:1px solid #eadff5;padding:16px 24px;text-align:center;">
<a href="https://sohaibagencyhub.site" style="color:#a855f7;font-size:13px;font-weight:700;text-decoration:none;">sohaibagencyhub.site</a>
<div style="font-size:11px;color:#8a84a3;margin-top:4px;">Sohaib Agency Hub — Digital services, delivered fast.</div>
</td></tr>
</table>
</td></tr></table>
</body></html>
```

## Why there is no one-tap Copy button in the email

Gmail (and every major mail app) blocks JavaScript in email, so a real
one-tap copy button cannot work inside an email. The working copy flow is:
press-and-hold the big code → Copy → site OTP screen → **📋 Paste Code**
button fills all six boxes. The code is deliberately NOT put in the login
link URL, so it never lands in browser history or server logs.

## Sender must be info@sohaibagencyhub-official.com

The site code now sends `from_email` / `reply_to` =
`info@sohaibagencyhub-official.com` for every OTP email. EmailJS can only
actually send *from* that address if the EmailJS **service** is connected to
that mailbox:

- If the current EmailJS service is a **Gmail** service, Gmail overrides the
  From address with the connected Gmail account — OTPs will keep arriving
  from Gmail no matter what the template says.
- Fix (one-time, in EmailJS dashboard): **Email Services → Add New Service →
  Custom SMTP** with Zoho settings:
  - SMTP host: `smtp.zoho.com`, port `465`, SSL on
  - Username: `info@sohaibagencyhub-official.com`
  - Password: a Zoho **app password** for the info mailbox (create it in Zoho
    Mail → Settings → Security → App Passwords; enter it only in the EmailJS
    dashboard, never in chat)
  - Then point the OTP template at this service (or set
    `EMAILJS_OTP_TEMPLATE_ID` to a template on this service) and redeploy.

DNS check (2026-12-22, public): SPF `v=spf1 include:spf.efwd.spaceship.net
include:zohomail.com ~all`, DKIM `zmail._domainkey` present, DMARC
`p=none`. Sending through Zoho as info@ will pass SPF + DKIM alignment.
Do not change MX records (info@ mail forwarding to Gmail depends on them).
