import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Crown, Shield, Swords, Trophy } from 'lucide-react';
import { requireSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { signedUrl } from '@/lib/storage';
import { Avatar, Badge, Card, CardHeader } from '@/components/ui';
import { formatDateTime, guildProgress } from '@/lib/utils';

export const metadata = { title: 'Player' };

export default async function PlayerPage({ params }: { params: { id: string } }) {
  const { user } = await requireSession();
  const supabase = createClient();

  const { data: player } = await supabase
    .from('profiles')
    .select('id, name, in_game_name, avatar_path, bio, guild_id, created_at')
    .eq('id', params.id)
    .maybeSingle();

  if (!player) notFound();

  const [avatar, guildRes, winsRes, entriesRes] = await Promise.all([
    signedUrl('avatars', player.avatar_path),
    player.guild_id
      ? supabase.from('guilds').select('id, name, tag, level, xp').eq('id', player.guild_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from('tournament_results').select('position, tournament_id').eq('position', 1).limit(50),
    supabase
      .from('tournament_entries')
      .select('id, tournaments(name, starts_at, id)')
      .eq('user_id', player.id)
      .eq('status', 'approved')
      .limit(20),
  ]);

  const guild = guildRes.data as { id: string; name: string; tag: string; level: number; xp: number } | null;
  const entries = (entriesRes.data ?? []) as unknown as {
    id: string;
    tournaments: { id: string; name: string; starts_at: string } | null;
  }[];

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/tournaments" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 transition hover:text-ember">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </Link>

      <Card className="mt-3 overflow-hidden">
        <div className="flex items-center gap-4 bg-gradient-to-r from-ember/10 via-transparent to-ice/10 p-5">
          <Avatar src={avatar} name={player.in_game_name ?? player.name} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-black text-white">{player.in_game_name ?? player.name}</h1>
            <p className="text-[12.5px] text-slate-400">{player.name}</p>
            {guild && (
              <Link href={`/guilds/${guild.id}`} className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-semibold text-ember hover:underline">
                <Shield className="h-3 w-3" /> [{guild.tag}] {guild.name} · Level {guildProgress(guild.xp).level}
              </Link>
            )}
          </div>
        </div>

        {player.bio && <p className="border-t border-white/[0.06] p-5 text-[13px] leading-relaxed text-slate-300">{player.bio}</p>}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Recent brackets"
          subtitle={user.id === player.id ? 'Your confirmed entries' : `${player.name?.split(' ')[0] ?? 'Their'} confirmed entries`}
          action={<Swords className="h-4 w-4 text-slate-500" />}
        />
        <ul className="p-5 pt-3">
          {entries.length === 0 && <p className="text-[12.5px] text-slate-500">No confirmed entries yet.</p>}
          {entries.map((e) => (
            <li key={e.id} className="border-b border-white/[0.05] py-2 last:border-0">
              <Link href={`/tournaments/${e.tournaments?.id}`} className="group flex items-center justify-between gap-3">
                <span className="truncate text-[12.5px] font-semibold text-slate-200 group-hover:text-ember">
                  {e.tournaments?.name}
                </span>
                <span className="shrink-0 text-[11px] text-slate-600">
                  {e.tournaments?.starts_at ? formatDateTime(e.tournaments.starts_at) : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
