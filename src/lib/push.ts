import * as webpush from 'web-push';
import { supabaseAdmin } from './supabaseAdmin';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
if (PUBLIC_KEY && PRIVATE_KEY) {
  webpush.setVapidDetails('mailto:info@sohaibagencyhub-official.com', PUBLIC_KEY, PRIVATE_KEY);
}

export async function sendPushToRole(role: string, title: string, body: string, url = '/') {
  if (!PUBLIC_KEY || !PRIVATE_KEY) return { sent: 0, error: 'push keys missing' };
  const { data, error } = await supabaseAdmin.from('push_subscriptions').select('*').eq('role', role);
  if (error || !data) return { sent: 0, error: error?.message || 'no subscriptions' };
  let sent = 0;
  for (const row of data as any[]) {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({ title, body, url })
      );
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) {
        await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', row.endpoint);
      }
    }
  }
  return { sent };
}
