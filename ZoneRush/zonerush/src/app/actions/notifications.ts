'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireSession } from '@/lib/auth';
import { assertSameOrigin } from '@/lib/csrf';

export async function markAllReadAction() {
  assertSameOrigin();
  const { user } = await requireSession();
  const supabase = createClient();
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('read_at', null);

  revalidatePath('/notifications');
  revalidatePath('/tournaments');
  redirect('/notifications?ok=All%20caught%20up');
}

export async function markOneReadAction(formData: FormData) {
  assertSameOrigin();
  const { user } = await requireSession();
  const id = String(formData.get('id') ?? '');
  const link = String(formData.get('link') ?? '/notifications');

  const supabase = createClient();
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id);

  revalidatePath('/notifications');
  redirect(link.startsWith('/') ? link : '/notifications');
}
