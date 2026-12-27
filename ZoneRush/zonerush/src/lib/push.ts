import * as webpush from 'web-push';
import { createAdminClient } from './supabase/admin';

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@zonerush.gg', pub, priv);
  configured = true;
  return true;
}

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

/**
 * Fan a push message out to every device a set of users has registered.
 * Dead subscriptions (404/410) are pruned automatically.
 */
export async function sendPushToUsers(userIds: string[], payload: PushPayload) {
  if (!userIds.length || !configure()) return { sent: 0, pruned: 0 };

  const admin = createAdminClient();
  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .in('user_id', userIds);

  if (error || !subs?.length) return { sent: 0, pruned: 0 };

  const body = JSON.stringify(payload);
  const dead: string[] = [];
  let sent = 0;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 12 }
        );
        sent++;
      } catch (err: unknown) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) dead.push(s.id);
        else console.warn('[push] failed', status, (err as Error)?.message);
      }
    })
  );

  if (dead.length) await admin.from('push_subscriptions').delete().in('id', dead);
  return { sent, pruned: dead.length };
}
