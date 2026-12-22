# OTP from info@ — Resend free setup (zero money)

Chosen provider: **Resend Free** — 3,000 emails/month, 100/day, no credit
card, no provider logo/footer on emails. Code already switches: when
`RESEND_API_KEY` (server-only env) is set and the domain is verified, OTP
emails send via Resend FROM `Sohaib Agency Hub <info@sohaibagencyhub-official.com>`;
until then (or if Resend fails) the branded EmailJS Gmail template is the
fallback, so OTPs keep arriving.

## One-time setup (needs account + DNS approval)

1. Create free account at resend.com (no card). Use the official Gmail.
2. Domains → Add Domain → `sohaibagencyhub-official.com` (root domain, so
   From can be info@sohaibagencyhub-official.com).
3. Add the DNS records Resend shows, at Spaceship DNS. They sit on the
   `send` subdomain + DKIM selector, so root MX/SPF (Zoho + forwarding)
   are NOT touched:
   - MX  `send` → value shown by Resend (priority 10)
   - TXT `send` → `v=spf1 include:amazonses.com ~all` (or exact value shown)
   - TXT `resend._domainkey` → DKIM public key shown by Resend
   Note (checked 2026-12-22): a `resend._domainkey` TXT and `send`
   subdomain records already exist in DNS — if Resend shows the domain as
   already added/verified in the account, reuse it; otherwise replace
   those records with the new account's exact values.
   Existing DMARC `v=DMARC1; p=none;` at `_dmarc` is fine, leave it.
4. Click Verify in Resend; wait until domain shows Verified.
5. API Keys → Create API Key (Sending access). Put it in Vercel project
   `sohaibagencyhub-site` → Settings → Environment Variables as
   `RESEND_API_KEY` (Production, server-only — never NEXT_PUBLIC_).
   Optional `OTP_FROM_EMAIL` overrides the From line.
6. Redeploy, then test: site Login → email OTP → email should arrive
   FROM info@sohaibagencyhub-official.com, branded card, Paste Code works.

Limits: 100 OTP emails/day, 3,000/month on free. If a day exceeds 100,
Resend rejects and code falls back to EmailJS automatically.
