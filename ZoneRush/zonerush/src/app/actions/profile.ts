'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireUser, failTo } from '@/lib/auth';
import { profileSchema, validate } from '@/lib/validation';
import { uploadImage } from '@/lib/storage';
import { rateLimit } from '@/lib/ratelimit';
import { assertSameOrigin } from '@/lib/csrf';

export async function saveProfileAction(formData: FormData) {
  assertSameOrigin();

  // Do not use requireSession() here: it intentionally redirects users whose
  // onboarding_complete flag is false, which would prevent the first save.
  const user = await requireUser();
  const emailVerified = Boolean(user.email_confirmed_at ?? user.confirmed_at);
  if (!emailVerified) redirect('/verify-email');

  const supabase = createClient();
  const { data: existingProfile, error: profileReadError } = await supabase
    .from('profiles')
    .select('avatar_path, onboarding_complete')
    .eq('id', user.id)
    .maybeSingle();

  if (profileReadError) failTo('/onboarding', profileReadError.message);

  const onboarded = Boolean(existingProfile?.onboarding_complete);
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
  let avatarPath = existingProfile?.avatar_path ?? null;
  let newlyUploadedAvatar: string | null = null;

  if (avatar instanceof File && avatar.size > 0) {
    const up = await uploadImage(avatar, 'avatars', user.id);
    if (!up.ok) failTo(backTo, up.code);
    avatarPath = up.path;
    newlyUploadedAvatar = up.path;
  }

  // Upsert also repairs accounts where the auth->profiles trigger did not
  // create a row. Selecting the saved row ensures the form only succeeds when
  // onboarding_complete was actually persisted.
  const { data: savedProfile, error: saveError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        name: parsed.data.name,
        in_game_name: parsed.data.in_game_name,
        game_uid: parsed.data.game_uid,
        bio: parsed.data.bio || null,
        avatar_path: avatarPath,
        onboarding_complete: true,
      },
      { onConflict: 'id' }
    )
    .select('id, onboarding_complete')
    .single();

  if (saveError || !savedProfile) {
    if (newlyUploadedAvatar) {
      await supabase.storage.from('avatars').remove([newlyUploadedAvatar]);
    }
    const message = saveError?.code === '23505'
      ? 'That Free Fire UID is already linked to another account.'
      : saveError?.message ?? 'Your profile could not be saved. Please try again.';
    failTo(backTo, message);
  }

  if (!savedProfile.onboarding_complete) {
    if (newlyUploadedAvatar) {
      await supabase.storage.from('avatars').remove([newlyUploadedAvatar]);
    }
    failTo(backTo, 'Your profile was saved, but onboarding could not be completed. Please try again.');
  }

  // Clean up the replaced object only after the new profile has been saved.
  if (
    avatarPath &&
    existingProfile?.avatar_path &&
    avatarPath !== existingProfile.avatar_path
  ) {
    await supabase.storage.from('avatars').remove([existingProfile.avatar_path]);
  }

  revalidatePath('/profile');
  revalidatePath('/tournaments');
  redirect(onboarded ? '/profile?ok=Profile%20saved' : '/tournaments?welcome=1');
}

export async function removeAvatarAction() {
  assertSameOrigin();
  const user = await requireUser();
  const supabase = createClient();

  const { data: profile } = await supabase
    .from('profiles')
    .select('avatar_path')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile?.avatar_path) redirect('/profile');

  await supabase.from('profiles').update({ avatar_path: null }).eq('id', user.id);
  await supabase.storage.from('avatars').remove([profile.avatar_path]);

  revalidatePath('/profile');
  redirect('/profile?ok=Photo%20removed');
}
