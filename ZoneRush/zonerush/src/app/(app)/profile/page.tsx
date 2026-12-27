import Link from 'next/link';
import { BadgeCheck, Mail, Shield, Swords, Trophy } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { signedUrl } from '@/lib/storage';
import { Avatar, Badge, Card, CardHeader, Field } from '@/components/ui';
import { ImagePicker } from '@/components/ImagePicker';
import { SubmitButton } from '@/components/SubmitButton';
import { QueryAlert } from '@/components/QueryAlert';
import { PushToggle } from '@/components/PushToggle';
import { saveProfileAction, removeAvatarAction } from '@/app/actions/profile';
import { formatDateTime } from '@/lib/utils';

export const metadata = { title: 'Your profile' };

export default async function ProfilePage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const { user, profile } = await requireSession();
  const supabase = createClient();

  const [avatar, guildRes, joinedRes, hostedRes] = await Promise.all([
    signedUrl('avatars', profile.avatar_path),
    profile.guild_id
      ? supabase.from('guilds').select('id, name, tag, level, xp').eq('id', profile.guild_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('tournament_entries')
      .select('id, status, tournaments(name, starts_at, id)')
      .eq('user_id', user.id)
      .eq('status', 'approved')
      .limit(20),
    supabase.from('tournaments').select('id, name, status').eq('creator_id', user.id).limit(20),
  ]);

  const guild = guildRes.data as { id: string; name: string; tag: string; level: number; xp: number } | null;
  const joined = (joinedRes.data ?? []) as unknown as {
    id: string;
    tournaments: { id: string; name: string; starts_at: string } | null;
  }[];
  const hosted = (hostedRes.data ?? []) as { id: string; name: string; status: string }[];

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-black tracking-tight text-white">Your profile</h1>
      <p className="mt-1 text-[13.5px] text-slate-400">This is what hosts see when you request a slot.</p>

      <QueryAlert err={searchParams.err} ok={searchParams.ok} className="mt-4" />

      {/* identity card */}
      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 border-b border-white/[0.06] bg-gradient-to-r from-ember/10 via-transparent to-ice/10 p-5">
          <Avatar src={avatar} name={profile.name} size={64} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-black text-white">{profile.in_game_name ?? profile.name}</h2>
              <Badge tone="volt">
                <BadgeCheck className="h-3 w-3" /> Verified
              </Badge>
            </div>
            <p className="mt-0.5 text-[12.5px] text-slate-400">
              {profile.name} · UID <span className="font-mono text-slate-300">{profile.game_uid}</span>
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-slate-500">
              <Mail className="h-3 w-3" /> {user.email}
            </p>
          </div>
          {guild && (
            <Link
              href={`/guilds/${guild.id}`}
              className="rounded-xl border border-white/10 bg-ink/60 px-3 py-2 transition hover:bg-ink"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Guild</p>
              <p className="text-[13px] font-bold text-white">
                [{guild.tag}] {guild.name}
              </p>
              <p className="text-[10.5px] text-ember">Level {guild.level}</p>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-b border-white/[0.06]">
          {[
            { icon: Swords, label: 'Brackets played', value: joined.length },
            { icon: Trophy, label: 'Tournaments hosted', value: hosted.length },
            { icon: Shield, label: 'Guild level', value: guild?.level ?? '—' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="p-4 text-center">
              <Icon className="mx-auto h-4 w-4 text-slate-500" />
              <p className="mt-1.5 text-lg font-black text-white">{value}</p>
              <p className="text-[10.5px] uppercase tracking-wider text-slate-500">{label}</p>
            </div>
          ))}
        </div>

        <div className="p-5">
          <form action={saveProfileAction} className="space-y-5">
            <ImagePicker name="avatar" label="Profile picture" initialUrl={avatar} hint="Private bucket · max 5 MB" />

            <Field label="Your name" htmlFor="name" hint="Letters and spaces only.">
              <input
                id="name"
                name="name"
                required
                minLength={2}
                maxLength={24}
                pattern="[A-Za-z][A-Za-z ]*"
                defaultValue={profile.name ?? ''}
                className="zr-input"
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="In-game name" htmlFor="ign">
                <input
                  id="ign"
                  name="in_game_name"
                  required
                  minLength={3}
                  maxLength={20}
                  defaultValue={profile.in_game_name ?? ''}
                  className="zr-input"
                />
              </Field>
              <Field label="Game UID" htmlFor="uid" hint="Changing this affects future entries only.">
                <input
                  id="uid"
                  name="game_uid"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6,15}"
                  defaultValue={profile.game_uid ?? ''}
                  className="zr-input"
                />
              </Field>
            </div>

            <Field label="Bio" htmlFor="bio">
              <textarea
                id="bio"
                name="bio"
                rows={3}
                maxLength={160}
                defaultValue={profile.bio ?? ''}
                className="zr-input resize-none"
              />
            </Field>

            <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
          </form>

          {profile.avatar_path && (
            <form action={removeAvatarAction} className="mt-2">
              <button className="text-[12px] font-semibold text-slate-500 transition hover:text-rose-400">
                Remove profile picture
              </button>
            </form>
          )}
        </div>
      </Card>

      {/* notifications */}
      <Card className="mt-4">
        <CardHeader title="Notifications" subtitle="Match reminders, room drops and results" />
        <div className="p-5 pt-3">
          <PushToggle vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''} />
          <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">
            We also email you for entry confirmations, room releases and results. Configure Resend in your env to
            switch email delivery on.
          </p>
        </div>
      </Card>

      {/* history */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader title="Your brackets" subtitle={`${joined.length} approved entries`} />
          <ul className="p-5 pt-3">
            {joined.length === 0 && <p className="text-[12.5px] text-slate-500">No confirmed entries yet.</p>}
            {joined.slice(0, 8).map((j) => (
              <li key={j.id} className="border-b border-white/[0.05] py-2 last:border-0">
                <Link href={`/tournaments/${j.tournaments?.id}`} className="group block">
                  <p className="truncate text-[12.5px] font-semibold text-slate-200 group-hover:text-ember">
                    {j.tournaments?.name ?? 'Tournament'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {j.tournaments?.starts_at ? formatDateTime(j.tournaments.starts_at) : ''}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="You host" subtitle={`${hosted.length} tournaments`} />
          <ul className="p-5 pt-3">
            {hosted.length === 0 && <p className="text-[12.5px] text-slate-500">You haven&apos;t hosted yet.</p>}
            {hosted.slice(0, 8).map((h) => (
              <li key={h.id} className="border-b border-white/[0.05] py-2 last:border-0">
                <Link href={`/tournaments/${h.id}`} className="group flex items-center justify-between gap-2">
                  <span className="truncate text-[12.5px] font-semibold text-slate-200 group-hover:text-ember">
                    {h.name}
                  </span>
                  <Badge tone={h.status === 'completed' ? 'muted' : 'volt'}>{h.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
