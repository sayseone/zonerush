import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notify } from '@/lib/notify';
import { formatDateTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

/**
 * Scheduled job (run every 5 minutes):
 *   1. releases room details to approved players exactly 20 minutes before start
 *   2. sends the "starting soon" reminder
 *
 * Protect with:  Authorization: Bearer $CRON_SECRET
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get('authorization');

  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = Date.now();
  const results: Record<string, number> = { roomReleased: 0, reminded: 0, emailsQueued: 0 };

  /* ---------------------------------------------- room details release -- */
  // visible_at <= now < starts_at  and not yet announced
  const { data: roomReady } = await admin
    .from('tournaments')
    .select('id, name, starts_at, room_id, room_visible_at, room_set_at')
    .not('room_id', 'is', null)
    .lte('room_visible_at', new Date(now).toISOString())
    .gte('starts_at', new Date(now).toISOString());

  for (const t of roomReady ?? []) {
    const { data: entries } = await admin
      .from('tournament_entries')
      .select('user_id')
      .eq('tournament_id', t.id)
      .eq('status', 'approved');

    if (!entries?.length) continue;

    // idempotency: only announce once per tournament
    const { count } = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('kind', 'room_released')
      .contains('data', { tournament_id: t.id });

    if (count && count > 0) continue;

    await notify({
      userIds: entries.map((e) => e.user_id),
      kind: 'room_released',
      title: `Room details are live — ${t.name}`,
      body: `Room ID and password are now visible on the tournament page. Match starts ${formatDateTime(t.starts_at)}.`,
      link: `/tournaments/${t.id}`,
      data: { tournament_id: t.id },
      email: true,
      emailSubject: `Room details released: ${t.name}`,
    });
    results.roomReleased++;
  }

  /* ------------------------------------------------------- reminders --- */
  // starts within the next 30 minutes and not yet reminded
  const { data: soon } = await admin
    .from('tournaments')
    .select('id, name, starts_at')
    .is('reminder_sent_at', null)
    .lte('starts_at', new Date(now + 30 * 60 * 1000).toISOString())
    .gte('starts_at', new Date(now).toISOString());

  for (const t of soon ?? []) {
    const { data: entries } = await admin
      .from('tournament_entries')
      .select('user_id')
      .eq('tournament_id', t.id)
      .eq('status', 'approved');

    if (entries?.length) {
      await notify({
        userIds: entries.map((e) => e.user_id),
        kind: 'reminder',
        title: `${t.name} starts soon`,
        body: `Your match begins at ${formatDateTime(t.starts_at)}. Room details are on the tournament page.`,
        link: `/tournaments/${t.id}`,
        data: { tournament_id: t.id },
      });
      results.reminded += entries.length;
    }

    await admin.from('tournaments').update({ reminder_sent_at: new Date().toISOString() }).eq('id', t.id);
  }

  /* --------------------------------------------- housekeeping (cheap) --- */
  await admin.rpc('prune_rate_limits');
  await admin
    .from('email_outbox')
    .delete()
    .lt('created_at', new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString())
    .in('status', ['sent', 'skipped']);

  return NextResponse.json({ ok: true, ranAt: new Date().toISOString(), ...results });
}
