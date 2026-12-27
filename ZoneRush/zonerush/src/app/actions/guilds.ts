'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSession, failTo } from '@/lib/auth';
import { guildSchema, validate } from '@/lib/validation';
import { uploadImage } from '@/lib/storage';
import { rateLimit } from '@/lib/ratelimit';
import { assertSameOrigin } from '@/lib/csrf';
import { notify } from '@/lib/notify';

/* ---------------------------------------------------------- create ------- */
export async function createGuildAction(formData: FormData) {
  assertSameOrigin();
  const { user, profile } = await requireSession();
  if (profile.guild_id) failTo('/guilds', 'ALREADY_IN_GUILD');

  const limited = await rateLimit('guild-create', 3, 3600, user.id);
  if (!limited.allowed) failTo('/guilds/new', 'RATE_LIMITED');

  const parsed = validate(guildSchema, {
    name: String(formData.get('name') ?? ''),
    tag: String(formData.get('tag') ?? ''),
    description: String(formData.get('description') ?? ''),
  });
  if (!parsed.ok) failTo('/guilds/new', parsed.error);

  const supabase = createClient();
  const { data: guildId, error } = await supabase.rpc('rpc_create_guild', {
    p_name: parsed.data.name,
    p_tag: parsed.data.tag,
    p_description: parsed.data.description || null,
  });

  if (error) {
    if (error.code === '23505' || /duplicate/i.test(error.message))
      failTo('/guilds/new', 'That guild name or tag is already taken.');
    failTo('/guilds/new', error.message);
  }

  const emblem = formData.get('emblem');
  if (emblem instanceof File && emblem.size > 0 && guildId) {
    const up = await uploadImage(emblem, 'guild-emblem', user.id);
    if (up.ok) {
      await supabase.from('guilds').update({ emblem_path: up.path }).eq('id', guildId as string);
    }
  }

  revalidatePath('/guilds');
  redirect(`/guilds/${guildId}?ok=Guild%20founded`);
}

/* ---------------------------------------------------------- invite ------- */
export async function inviteToGuildAction(formData: FormData) {
  assertSameOrigin();
  const { user, profile } = await requireSession();
  const guildId = String(formData.get('guild_id') ?? '');
  const query = String(formData.get('query') ?? '').trim();
  const back = `/guilds/${guildId}#members`;

  if (!profile.guild_id || profile.guild_id !== guildId) failTo('/guilds', 'NOT_GUILD_STAFF');

  const limited = await rateLimit('guild-invite', 30, 600, user.id);
  if (!limited.allowed) failTo(back, 'RATE_LIMITED');

  if (query.length < 2) failTo(back, 'Enter a player name or Free Fire UID');

  const admin = createAdminClient();
  const { data: target } = await admin
    .from('profiles')
    .select('id, in_game_name, name, guild_id')
    .or(`in_game_name.ilike.%${query}%,game_uid.eq.${/^\d+$/.test(query) ? query : '000000'},name.ilike.%${query}%`)
    .limit(1)
    .maybeSingle();

  if (!target) failTo(back, 'No player found with that name or UID');
  if (target!.id === user.id) failTo(back, 'CANNOT_INVITE_SELF');

  const supabase = createClient();
  const { data: inviteId, error } = await supabase.rpc('rpc_invite_to_guild', {
    p_guild: guildId,
    p_invitee: target!.id,
  });

  if (error) failTo(back, error.message);

  const { data: guild } = await supabase.from('guilds').select('name, tag').eq('id', guildId).maybeSingle();

  if (inviteId) {
    await notify({
      userIds: [target!.id],
      kind: 'guild_invite',
      title: `Guild invite — [${guild?.tag ?? 'ZR'}] ${guild?.name ?? 'A guild'}`,
      body: `${profile.in_game_name ?? 'A guild officer'} invited you to join their guild.`,
      link: '/guilds/invites',
      email: true,
      emailSubject: `You're invited to ${guild?.name ?? 'a ZoneRush guild'}`,
    }).catch((e) => console.error('[invite] notify', e));
  }

  revalidatePath(back);
  redirect(`${back.split('#')[0]}?ok=${encodeURIComponent(`Invite sent to ${target!.in_game_name ?? 'player'}`)}#members`);
}

export async function respondInviteAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const inviteId = String(formData.get('invite_id') ?? '');
  const accept = String(formData.get('accept') ?? '') === '1';

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_respond_invite', {
    p_invite: inviteId,
    p_accept: accept,
  });
  if (error) failTo('/guilds/invites', error.message);

  revalidatePath('/guilds');
  revalidatePath('/guilds/invites');
  redirect(`/guilds?ok=${accept ? 'Welcome%20to%20the%20guild' : 'Invite%20declined'}`);
}

/* ---------------------------------------------------------- members ------ */
export async function leaveGuildAction() {
  assertSameOrigin();
  const { } = await requireSession();
  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_leave_guild');
  if (error) failTo('/guilds', error.message);

  revalidatePath('/guilds');
  redirect('/guilds?ok=You%20left%20the%20guild');
}

export async function setMemberRoleAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const guildId = String(formData.get('guild_id') ?? '');
  const targetId = String(formData.get('user_id') ?? '');
  const role = String(formData.get('role') ?? 'member');

  if (!['officer', 'member'].includes(role)) failTo(`/guilds/${guildId}#members`, 'Invalid role');

  const supabase = createClient();
  const { error } = await supabase.rpc('rpc_set_member_role', {
    p_user: targetId,
    p_role: role,
  });
  if (error) failTo(`/guilds/${guildId}#members`, error.message);

  revalidatePath(`/guilds/${guildId}`);
  redirect(`/guilds/${guildId}?ok=Member%20updated#members`);
}

export async function kickMemberAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const guildId = String(formData.get('guild_id') ?? '');
  const targetId = String(formData.get('user_id') ?? '');

  const supabase = createClient();
  const { data: guild } = await supabase
    .from('guilds')
    .select('leader_id')
    .eq('id', guildId)
    .maybeSingle();

  if (!guild || guild.leader_id !== user.id) failTo(`/guilds/${guildId}`, 'ONLY_LEADER');
  if (targetId === user.id) failTo(`/guilds/${guildId}`, 'You cannot remove yourself');

  // removing the membership row clears profiles.guild_id through the sync trigger
  const { error } = await supabase
    .from('guild_members')
    .delete()
    .eq('guild_id', guildId)
    .eq('user_id', targetId);

  if (error) failTo(`/guilds/${guildId}#members`, error.message);

  revalidatePath(`/guilds/${guildId}`);
  redirect(`/guilds/${guildId}?ok=Member%20removed#members`);
}

export async function updateGuildAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const guildId = String(formData.get('guild_id') ?? '');

  const supabase = createClient();
  const { data: guild } = await supabase
    .from('guilds')
    .select('leader_id')
    .eq('id', guildId)
    .maybeSingle();
  if (!guild || guild.leader_id !== user.id) failTo(`/guilds/${guildId}`, 'ONLY_LEADER');

  const parsed = validate(guildSchema, {
    name: String(formData.get('name') ?? ''),
    tag: String(formData.get('tag') ?? ''),
    description: String(formData.get('description') ?? ''),
  });
  if (!parsed.ok) failTo(`/guilds/${guildId}`, parsed.error);

  const { error } = await supabase
    .from('guilds')
    .update({
      name: parsed.data.name,
      tag: parsed.data.tag,
      description: parsed.data.description || null,
    })
    .eq('id', guildId);

  if (error) failTo(`/guilds/${guildId}`, error.message);

  revalidatePath(`/guilds/${guildId}`);
  redirect(`/guilds/${guildId}?ok=Guild%20updated`);
}
