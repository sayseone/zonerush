'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSession, failTo } from '@/lib/auth';
import { tournamentSchema, roomSchema, teamNameSchema, validate } from '@/lib/validation';
import { uploadImage, signedUrl } from '@/lib/storage';
import { rateLimit } from '@/lib/ratelimit';
import { assertSameOrigin } from '@/lib/csrf';
import { notify } from '@/lib/notify';
import { MODES, type TournamentMode } from '@/lib/types';
import { formatDateTime, inr } from '@/lib/utils';

/* ---------------------------------------------------------- create ------- */
export async function createTournamentAction(formData: FormData) {
  assertSameOrigin();
  const { user, profile } = await requireSession();

  const limited = await rateLimit('tournament-create', 5, 3600, user.id);
  if (!limited.allowed) failTo('/tournaments/new', 'RATE_LIMITED');

  const mode = String(formData.get('mode') ?? 'br_squad') as TournamentMode;
  const parsed = validate(tournamentSchema, {
    name: String(formData.get('name') ?? ''),
    mode,
    map: String(formData.get('map') ?? ''),
    starts_at: String(formData.get('starts_at') ?? ''),
    team_slots: formData.get('team_slots'),
    entry_fee: formData.get('entry_fee') ?? 0,
    rules: String(formData.get('rules') ?? ''),
    prize_description: String(formData.get('prize_description') ?? ''),
  });
  if (!parsed.ok) failTo('/tournaments/new', parsed.error);

  const data = parsed.data;
  const meta = MODES[data.mode];

  let qrPath: string | null = null;
  const qr = formData.get('qr');
  if (qr instanceof File && qr.size > 0) {
    const up = await uploadImage(qr, 'tournament-qr', user.id);
    if (!up.ok) failTo('/tournaments/new', up.code === 'UPLOAD_TOO_LARGE' ? 'UPLOAD_TOO_LARGE' : 'UPLOAD_BAD_TYPE');
    qrPath = up.path;
  }

  const supabase = createClient();
  const { data: inserted, error } = await supabase
    .from('tournaments')
    .insert({
      creator_id: user.id,
      name: data.name,
      mode: data.mode,
      map: data.map,
      starts_at: new Date(data.starts_at).toISOString(),
      team_slots: data.team_slots,
      max_team_size: meta.teamSize,
      entry_fee: data.entry_fee,
      rules: data.rules || null,
      prize_description: data.prize_description || null,
      qr_path: qrPath,
      status: 'open',
    })
    .select('id, name, mode, starts_at, entry_fee')
    .single();

  if (error || !inserted) {
    failTo('/tournaments/new', error?.message ?? 'Could not create the tournament');
  }

  // ── notify the whole community about the new bracket ──────────────────────
  try {
    const admin = createAdminClient();
    const { data: others } = await admin
      .from('profiles')
      .select('id')
      .neq('id', user.id)
      .eq('onboarding_complete', true)
      .limit(2000);

    if (others?.length) {
      await notify({
        userIds: others.map((o) => o.id),
        kind: 'new_tournament',
        title: `New ${meta.short} tournament: ${inserted.name}`,
        body: `${formatDateTime(inserted.starts_at)} · ${inserted.entry_fee > 0 ? inr(inserted.entry_fee) + ' entry' : 'Free entry'} · by ${profile.name ?? 'a host'}`,
        link: `/tournaments/${inserted.id}`,
        data: { tournament_id: inserted.id },
        email: true,
        emailSubject: `New tournament: ${inserted.name}`,
      });
    }
  } catch (e) {
    console.error('[createTournament] notify failed', e);
  }

  revalidatePath('/tournaments');
  redirect(`/tournaments/${inserted.id}?ok=Tournament%20created`);
}

/* ------------------------------------------------------------ join ------- */
export async function createTeamAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');
  const teamNameRaw = String(formData.get('team_name') ?? '');

  const limited = await rateLimit('join-team', 20, 600, user.id);
  if (!limited.allowed) failTo(`/tournaments/${tournamentId}`, 'RATE_LIMITED');

  const nameCheck = teamNameSchema.safeParse(teamNameRaw);
  if (!nameCheck.success && teamNameRaw.trim().length > 0) {
    failTo(`/tournaments/${tournamentId}`, nameCheck.error.issues[0].message);
  }

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_create_team', {
    p_tournament: tournamentId,
    p_team_name: teamNameRaw.trim() || 'Team',
  });

  if (error) failTo(`/tournaments/${tournamentId}`, error.message);

  await notifyCreator(tournamentId, user.id);
  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=Team%20created%20—%20waiting%20for%20host%20approval`);
}

export async function joinTeamAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');
  const teamId = String(formData.get('team_id') ?? '');

  const limited = await rateLimit('join-team', 20, 600, user.id);
  if (!limited.allowed) failTo(`/tournaments/${tournamentId}`, 'RATE_LIMITED');

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_join_team', {
    p_tournament: tournamentId,
    p_team: teamId,
  });

  if (error) failTo(`/tournaments/${tournamentId}`, error.message);

  await notifyCreator(tournamentId, user.id);
  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=Request%20sent%20to%20the%20host`);
}

async function notifyCreator(tournamentId: string, actorId: string) {
  try {
    const admin = createAdminClient();
    const { data: t } = await admin
      .from('tournaments')
      .select('creator_id, name')
      .eq('id', tournamentId)
      .maybeSingle();
    const { data: actor } = await admin
      .from('profiles')
      .select('name, in_game_name')
      .eq('id', actorId)
      .maybeSingle();

    if (t && t.creator_id !== actorId) {
      await notify({
        userIds: [t.creator_id],
        kind: 'join_request',
        title: 'New entry request',
        body: `${actor?.in_game_name ?? 'A player'} wants to join ${t.name}.`,
        link: `/tournaments/${tournamentId}#entries`,
        data: { tournament_id: tournamentId },
      });
    }
  } catch (e) {
    console.error('[notifyCreator]', e);
  }
}

/* ---------------------------------------------------------- review ------- */
export async function reviewEntryAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');
  const entryId = String(formData.get('entry_id') ?? '');
  const status = String(formData.get('status') ?? '');
  const back = `/tournaments/${tournamentId}#entries`;

  if (!['approved', 'rejected'].includes(status)) failTo(back, 'Invalid action');

  const supabase = createClient();

  // authorisation is enforced again inside rpc_set_entry_status
  const { data: entry } = await supabase
    .from('tournament_entries')
    .select('user_id')
    .eq('id', entryId)
    .maybeSingle();

  const { error } = await supabase.rpc('rpc_set_entry_status', {
    p_entry: entryId,
    p_status: status,
  });
  if (error) failTo(back, error.message);

  const { data: t } = await supabase
    .from('tournaments')
    .select('name, starts_at, mode')
    .eq('id', tournamentId)
    .maybeSingle();

  if (entry?.user_id && t) {
    const approved = status === 'approved';
    await notify({
      userIds: [entry.user_id],
      kind: approved ? 'join_confirmed' : 'join_rejected',
      title: approved ? `You're in — ${t.name}` : `Entry declined — ${t.name}`,
      body: approved
        ? `Your slot is confirmed. Match starts ${formatDateTime(t.starts_at)}. Room ID and password drop 20 minutes before.`
        : `The host declined your entry for ${t.name}.`,
      link: `/tournaments/${tournamentId}`,
      data: { tournament_id: tournamentId },
      email: true,
      emailSubject: approved ? `Slot confirmed: ${t.name}` : `Entry declined: ${t.name}`,
    }).catch((e) => console.error('[reviewEntry] notify', e));
  }

  revalidatePath(`/tournaments/${tournamentId}`);
  revalidatePath(back);
  redirect(`${back.split('#')[0]}?ok=${encodeURIComponent(approved(status))}#entries`);
}

const approved = (s: string) => (s === 'approved' ? 'Player approved' : 'Entry declined');

export async function withdrawEntryAction(formData: FormData) {
  assertSameOrigin();
  const { } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');
  const entryId = String(formData.get('entry_id') ?? '');

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_set_entry_status', {
    p_entry: entryId,
    p_status: 'withdrawn',
  });
  if (error) failTo(`/tournaments/${tournamentId}`, error.message);

  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=You%20left%20the%20tournament`);
}

/* ------------------------------------------------------------ room ------- */
export async function setRoomAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');

  const limited = await rateLimit('set-room', 20, 300, user.id);
  if (!limited.allowed) failTo(`/tournaments/${tournamentId}#room`, 'RATE_LIMITED');

  const parsed = validate(roomSchema, {
    room_id: String(formData.get('room_id') ?? ''),
    room_password: String(formData.get('room_password') ?? ''),
  });
  if (!parsed.ok) failTo(`/tournaments/${tournamentId}#room`, parsed.error);

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_set_room', {
    p_tournament: tournamentId,
    p_room_id: parsed.data.room_id,
    p_password: parsed.data.room_password,
  });
  if (error) failTo(`/tournaments/${tournamentId}#room`, error.message);

  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=Room%20details%20saved%20—%20they%20unlock%2020%20minutes%20before%20start#room`);
}

/* ---------------------------------------------------------- results ------ */
export async function setResultsAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');

  const limited = await rateLimit('set-results', 20, 600, user.id);
  if (!limited.allowed) failTo(`/tournaments/${tournamentId}#results`, 'RATE_LIMITED');

  const winner = String(formData.get('winner') ?? '') || null;
  const second = String(formData.get('second') ?? '') || null;
  const third = String(formData.get('third') ?? '') || null;

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_set_results', {
    p_tournament: tournamentId,
    p_winner: winner,
    p_second: second,
    p_third: third,
  });
  if (error) failTo(`/tournaments/${tournamentId}#results`, error.message);

  // ── announce to every participant ────────────────────────────────────────
  try {
    const admin = createAdminClient();
    const { data: t } = await admin
      .from('tournaments')
      .select('name')
      .eq('id', tournamentId)
      .maybeSingle();

    const { data: results } = await admin
      .from('tournament_results')
      .select('position, teams(name)')
      .eq('tournament_id', tournamentId)
      .order('position');

    const { data: entries } = await admin
      .from('tournament_entries')
      .select('user_id')
      .eq('tournament_id', tournamentId)
      .eq('status', 'approved');

    const line = (results ?? [])
      .map((r) => {
        const team = r.teams as unknown as { name: string } | null;
        return `#${r.position} ${team?.name ?? 'Team'}`;
      })
      .join(' · ');

    if (entries?.length && t) {
      await notify({
        userIds: entries.map((e) => e.user_id),
        kind: 'result',
        title: `Results are out — ${t.name}`,
        body: line || 'The host published the final standings.',
        link: `/tournaments/${tournamentId}#results`,
        data: { tournament_id: tournamentId },
        email: true,
        emailSubject: `Final results: ${t.name}`,
      });
    }
  } catch (e) {
    console.error('[setResults] notify', e);
  }

  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=Results%20published#results`);
}

/* --------------------------------------------------------- lifecycle ----- */
export async function setTournamentStatusAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');
  const status = String(formData.get('status') ?? '');

  if (!['open', 'locked', 'live', 'cancelled'].includes(status)) failTo(`/tournaments/${tournamentId}`, 'Invalid status');

  const supabase = createClient();
  const { data: t } = await supabase
    .from('tournaments')
    .select('creator_id')
    .eq('id', tournamentId)
    .maybeSingle();

  // belt and braces: RLS also enforces creator_id = auth.uid()
  if (!t || t.creator_id !== user.id) failTo(`/tournaments/${tournamentId}`, 'ONLY_CREATOR');

  const { error } = await supabase.from('tournaments').update({ status }).eq('id', tournamentId);
  if (error) failTo(`/tournaments/${tournamentId}`, error.message);

  revalidatePath(`/tournaments/${tournamentId}`);
  redirect(`/tournaments/${tournamentId}?ok=Tournament%20updated`);
}

export async function deleteTournamentAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const tournamentId = String(formData.get('tournament_id') ?? '');

  const supabase = createClient();
  const { data: t } = await supabase
    .from('tournaments')
    .select('creator_id, qr_path, status')
    .eq('id', tournamentId)
    .maybeSingle();

  if (!t || t.creator_id !== user.id) failTo(`/tournaments/${tournamentId}`, 'ONLY_CREATOR');
  if (t!.status !== 'open') failTo(`/tournaments/${tournamentId}`, 'Only open tournaments can be deleted');

  if (t!.qr_path) await supabase.storage.from('tournament-qr').remove([t!.qr_path]);
  await supabase.from('tournaments').delete().eq('id', tournamentId);

  revalidatePath('/tournaments');
  redirect('/tournaments?ok=Tournament%20deleted');
}

/* ------------------------------------------------------- qr helpers ------ */
export async function getQrUrlAction(path: string) {
  const { } = await requireSession();
  return signedUrl('tournament-qr', path);
}
