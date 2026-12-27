'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireSession, failTo } from '@/lib/auth';
import { profileSchema, validate } from '@/lib/validation';
import { uploadImage } from '@/lib/storage';
import { rateLimit } from '@/lib/ratelimit';
import { assertSameOrigin } from '@/lib/csrf';

export async function saveProfileAction(formData: FormData) {
  assertSameOrigin();
  const { user, profile } = await requireSession();
  const onboarded = profile.onboarding_complete;
  const backTo = onboarded ? '/profile' : '/onboarding';

  const limited = await rateLimit('profile-save', 12, 300, user.id);
  if (!limited.allowed) failTo(backTo, 'RATE_LIMITED');

  const parsed = validate(profileSchema, {
    name: String(formData.get('name') ?? ''),
    in_game_name: String(formData.get('in_game_name') ?? ''),
    game_uid: String(formData.get('game_uid') ?? ''),
    bio: String(formData.get('bio') ?? ''),
  });
  if (!parsed.ok) failTo(backTo, parsed.error);

  const avatar = formData.get('avatar');
  let avatarPath = profile.avatar_path;

  if (avatar instanceof File && avatar.size > 0) {
    const up = await uploadImage(avatar, 'avatars', user.id);
    if (!up.ok) failTo(backTo, up.code);
    avatarPath = up.path;
  }

  const supabase = createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      name: parsed.data.name,
      in_game_name: parsed.data.in_game_name,
      game_uid: parsed.data.game_uid,
      bio: parsed.data.bio || null,
      avatar_path: avatarPath,
      onboarding_complete: true,
    })
    .eq('id', user.id);

  if (error) {
    if (error.code === '23505') failTo(backTo, 'That Free Fire UID is already linked to another account.');
    failTo(backTo, error.message);
  }

  // clean up the replaced object so orphans don't pile up in storage
  if (avatarPath && profile.avatar_path && avatarPath !== profile.avatar_path) {
    await supabase.storage.from('avatars').remove([profile.avatar_path]);
  }

  revalidatePath('/profile');
  revalidatePath('/tournaments');
  redirect(onboarded ? '/profile?ok=Profile%20saved' : '/tournaments?welcome=1');
}

export async function removeAvatarAction() {
  assertSameOrigin();
  const { user, profile } = await requireSession();
  if (!profile.avatar_path) redirect('/profile');

  const supabase = createClient();
  await supabase.from('profiles').update({ avatar_path: null }).eq('id', user.id);
  await supabase.storage.from('avatars').remove([profile.avatar_path]);

  revalidatePath('/profile');
  redirect('/profile?ok=Photo%20removed');
}
