import { createAdminClient } from './supabase/admin';
import { sendPushToUsers } from './push';

export type NotifyKind =
  | 'new_tournament'
  | 'join_request'
  | 'join_confirmed'
  | 'join_rejected'
  | 'room_released'
  | 'reminder'
  | 'result'
  | 'guild_invite'
  | 'system';

export type NotifyInput = {
  userIds: string[];
  kind: NotifyKind;
  title: string;
  body: string;
  link?: string;
  data?: Record<string, unknown>;
  /** also deliver by email */
  email?: boolean;
  emailSubject?: string;
  emailBody?: string;
};

/**
 * Single entry point for every outbound notification.
 * Writes an in-app row, fires native web-push, and queues email — each channel
 * failing independently so one outage can't swallow the others.
 */
export async function notify(input: NotifyInput) {
  const ids = [...new Set(input.userIds.filter(Boolean))];
  if (!ids.length) return { inApp: 0, push: 0, email: 0 };

  const admin = createAdminClient();

  const rows = ids.map((user_id) => ({
    user_id,
    kind: input.kind,
    title: input.title,
    body: input.body,
    link: input.link ?? null,
    data: input.data ?? {},
  }));

  const { error } = await admin.from('notifications').insert(rows);
  if (error) console.error('[notify] insert failed', error.message);

  let push = 0;
  try {
    const res = await sendPushToUsers(ids, {
      title: input.title,
      body: input.body,
      url: input.link ?? '/notifications',
      tag: `${input.kind}-${input.link ?? 'zr'}`,
    });
    push = res.sent;
  } catch (e) {
    console.error('[notify] push failed', e);
  }

  let email = 0;
  if (input.email) {
    const { data: profiles } = await admin
      .from('profiles')
      .select('id')
      .in('id', ids);

    if (profiles?.length) {
      const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const emailById = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? '']));

      const mailRows = profiles
        .map((p) => ({
          user_id: p.id,
          to_email: emailById.get(p.id) ?? '',
          subject: input.emailSubject ?? input.title,
          body: input.emailBody ?? renderEmail(input.title, input.body, input.link),
          kind: input.kind,
          status: 'queued' as const,
        }))
        .filter((r) => r.to_email);

      if (mailRows.length) {
        await admin.from('email_outbox').insert(mailRows);
        email = await flushOutbox(mailRows.length);
      }
    }
  }

  return { inApp: ids.length, push, email };
}

function renderEmail(title: string, body: string, link?: string) {
  const url = link ? `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${link}` : '';
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0B0E14;color:#E8ECF3;padding:32px;border-radius:16px">
  <div style="font-size:12px;letter-spacing:.18em;color:#FF6A2B;font-weight:700">ZONERUSH</div>
  <h2 style="margin:10px 0 8px;font-size:20px">${escapeHtml(title)}</h2>
  <p style="margin:0 0 18px;color:#9AA6B8;line-height:1.6">${escapeHtml(body)}</p>
  ${url ? `<a href="${url}" style="display:inline-block;background:#FF6A2B;color:#0B0E14;font-weight:700;padding:11px 20px;border-radius:10px;text-decoration:none">Open ZoneRush</a>` : ''}
</div>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/**
 * Drains queued email through Resend when configured. Without an API key the
 * rows are marked `skipped` so nothing silently disappears.
 */
export async function flushOutbox(limit = 25): Promise<number> {
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from('email_outbox')
    .select('id, to_email, subject, body')
    .eq('status', 'queued')
    .order('created_at')
    .limit(limit);

  if (!rows?.length) return 0;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    await admin
      .from('email_outbox')
      .update({ status: 'skipped', error: 'RESEND_API_KEY not configured' })
      .in('id', rows.map((r) => r.id));
    return 0;
  }

  let sent = 0;
  for (const row of rows) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'ZoneRush <no-reply@zonerush.gg>',
          to: [row.to_email],
          subject: row.subject,
          html: row.body,
        }),
      });
      if (res.ok) {
        sent++;
        await admin.from('email_outbox').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', row.id);
      } else {
        const text = await res.text();
        await admin.from('email_outbox').update({ status: 'failed', error: text.slice(0, 400) }).eq('id', row.id);
      }
    } catch (e) {
      await admin.from('email_outbox').update({ status: 'failed', error: String(e).slice(0, 400) }).eq('id', row.id);
    }
  }
  return sent;
}
