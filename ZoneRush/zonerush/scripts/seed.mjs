/**
 * Seeds ZoneRush with demo players, guilds and tournaments.
 * Uses the service-role key so passwords go through GoTrue properly.
 *
 *   node scripts/seed.mjs
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PASSWORD = 'ZoneRush@2026';

const PLAYERS = [
  { key: 'host', email: 'host@zonerush.gg', name: 'Karan Verma', ign: 'ZR_Karan', uid: '1122334455', bio: 'Hosting every weekend since 2023.' },
  { key: 'aarav', email: 'aarav@zonerush.gg', name: 'Aarav Sharma', ign: 'ZR_Aarav', uid: '2200110011', bio: 'Aggressive rusher. Bermuda main.' },
  { key: 'ishita', email: 'ishita@zonerush.gg', name: 'Ishita Rao', ign: 'ZR_Ishita', uid: '3300110022', bio: 'Support / utility. Call me for revives.' },
  { key: 'rohan', email: 'rohan@zonerush.gg', name: 'Rohan Das', ign: 'ZR_Rohan', uid: '4400110033', bio: 'Sniper. Ask before pushing.' },
  { key: 'kabir', email: 'kabir@zonerush.gg', name: 'Kabir Menon', ign: 'ZR_Kabir', uid: '5500110044', bio: 'Entry fragger, CS specialist.' },
  { key: 'meera', email: 'meera@zonerush.gg', name: 'Meera Nair', ign: 'RV_Meera', uid: '6600110055', bio: 'Rival Squad captain.' },
  { key: 'dev', email: 'dev@zonerush.gg', name: 'Dev Patel', ign: 'RV_Dev', uid: '7700110066', bio: 'IGL for Rival Wolves.' },
  { key: 'sana', email: 'sana@zonerush.gg', name: 'Sana Khan', ign: 'ZR_Sana', uid: '8800110077', bio: 'Free agent looking for a guild.' },
];

const hours = (n) => new Date(Date.now() + n * 3600_000).toISOString();

async function main() {
  console.log('→ clearing old demo data');
  await admin.from('tournaments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('guild_xp_events').delete().neq('id', 0);
  await admin.from('guild_invites').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await admin.from('guild_members').delete().neq('user_id', '00000000-0000-0000-0000-000000000000');
  await admin.from('guilds').delete().neq('id', '00000000-0000-0000-0000-000000000000');

  const existing = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of existing.data?.users ?? []) {
    if (u.email?.endsWith('@zonerush.gg')) await admin.auth.admin.deleteUser(u.id);
  }

  console.log('→ creating players');
  const ids = {};
  for (const p of PLAYERS) {
    const { data, error } = await admin.auth.admin.createUser({
      email: p.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { name: p.name },
    });
    if (error) throw new Error(`${p.email}: ${error.message}`);
    ids[p.key] = data.user.id;

    await admin
      .from('profiles')
      .update({
        name: p.name,
        in_game_name: p.ign,
        game_uid: p.uid,
        bio: p.bio,
        onboarding_complete: true,
      })
      .eq('id', data.user.id);
  }

  console.log('→ creating guilds');
  const { data: nova } = await admin
    .from('guilds')
    .insert({
      name: 'Nova Legion',
      tag: 'NOVA',
      description: 'We push every night at 9pm IST. Squad mains only.',
      leader_id: ids.host,
      xp: 1250,
      level: 4,
      member_cap: 28,
    })
    .select()
    .single();

  const { data: rival } = await admin
    .from('guilds')
    .insert({
      name: 'Rival Squad',
      tag: 'RIVL',
      description: 'Clash Squad specialists. 7 rounds, no mercy.',
      leader_id: ids.meera,
      xp: 540,
      level: 3,
      member_cap: 26,
    })
    .select()
    .single();

  await admin.from('guild_members').insert([
    { guild_id: nova.id, user_id: ids.host, role: 'leader' },
    { guild_id: nova.id, user_id: ids.aarav, role: 'officer' },
    { guild_id: nova.id, user_id: ids.ishita, role: 'member' },
    { guild_id: nova.id, user_id: ids.rohan, role: 'member' },
    { guild_id: nova.id, user_id: ids.kabir, role: 'member' },
    { guild_id: rival.id, user_id: ids.meera, role: 'leader' },
    { guild_id: rival.id, user_id: ids.dev, role: 'officer' },
  ]);

  console.log('→ creating tournaments');

  async function makeTournament(t, teams) {
    const { data: tour, error } = await admin
      .from('tournaments')
      .insert({
        creator_id: ids.host,
        name: t.name,
        mode: t.mode,
        map: t.map,
        // seed entries while the bracket is still "in the future", then backdate
        starts_at: new Date(t.starts_at).getTime() < Date.now() ? hours(1) : t.starts_at,
        team_slots: t.team_slots,
        max_team_size: t.max_team_size,
        entry_fee: t.entry_fee,
        rules: t.rules,
        prize_description: t.prize,
        status: 'open',
      })
      .select()
      .single();
    if (error) throw new Error(`${t.name}: ${error.message}`);

    for (const team of teams) {
      const { data: tm, error: teamErr } = await admin
        .from('teams')
        .insert({ tournament_id: tour.id, name: team.name, captain_id: ids[team.captain] })
        .select()
        .single();
      if (teamErr) throw new Error(`${t.name} / ${team.name}: ${teamErr.message}`);

      for (const memberKey of team.members) {
        const { data: entry, error: entryErr } = await admin
          .from('tournament_entries')
          .insert({
            tournament_id: tour.id,
            team_id: tm.id,
            user_id: ids[memberKey],
            game_uid: '000000',
            ign: 'x',
            status: 'pending',
          })
          .select('id')
          .single();
        if (entryErr) {
          console.warn(`   ! ${team.name} / ${memberKey}: ${entryErr.message}`);
          continue;
        }
        if (team.approve !== false && memberKey !== team.pending) {
          await admin
            .from('tournament_entries')
            .update({ status: 'approved', reviewed_by: ids.host, reviewed_at: new Date().toISOString() })
            .eq('id', entry.id);
        }
      }
    }

    if (t.finalStatus) await admin.from('tournaments').update({ status: t.finalStatus }).eq('id', tour.id);
    if (tour.starts_at !== t.starts_at) {
      await admin.from('tournaments').update({ starts_at: t.starts_at }).eq('id', tour.id);
    }
    return tour;
  }

  const squad = await makeTournament(
    {
      name: 'Sunday Squad Rush · Week 12',
      mode: 'br_squad',
      map: 'Bermuda',
      starts_at: hours(2.5),
      team_slots: 12,
      max_team_size: 4,
      entry_fee: 50,
      rules:
        'No emulators, no triggers, no teaming with other squads.\nRoom ID drops 20 minutes before start.\nScreenshot your final placement.\nLate joins are not allowed once the room is locked.',
      prize:
        '1st place — ₹800\n2nd place — ₹400\n3rd place — ₹200\nMVP of the lobby gets a free entry next week.',
    },
    [
      { name: 'Nova Alpha', captain: 'aarav', members: ['aarav', 'ishita', 'rohan', 'kabir'] },
      { name: 'Rival Wolves', captain: 'meera', members: ['meera', 'dev'], approve: true },
    ]
  );

  await makeTournament(
    {
      name: 'Clash Squad Night — 4v4',
      mode: 'cs_4v4',
      map: 'Bermuda · Clash Squad Arena',
      starts_at: hours(5),
      team_slots: 2,
      max_team_size: 4,
      entry_fee: 0,
      rules: 'Best of 7 rounds. Standard CS loadout.\nNo gloo wall spam outside the buy zone.\nBoth teams must be in the room 5 minutes early.',
      prize: 'Winner takes the ZoneRush CS crown + 300 guild XP.',
    },
    [
      { name: 'Nova Vipers', captain: 'kabir', members: ['kabir', 'aarav', 'rohan'], approve: true },
      { name: 'Rival Phantoms', captain: 'dev', members: ['dev'], approve: false, pending: 'dev' },
    ]
  );

  await makeTournament(
    {
      name: 'Solo Storm — Bermuda',
      mode: 'br_solo',
      map: 'Bermuda',
      starts_at: hours(26),
      team_slots: 50,
      max_team_size: 1,
      entry_fee: 20,
      rules: 'Solo only. No revives from teammates.\nCamping the final zone is allowed.\nEmulator players are banned permanently.',
      prize: '1st — ₹500\n2nd — ₹250\n3rd — ₹100',
    },
    [
      { name: 'ZR_Aarav', captain: 'aarav', members: ['aarav'] },
      { name: 'ZR_Sana', captain: 'sana', members: ['sana'] },
      { name: 'RV_Meera', captain: 'meera', members: ['meera'] },
      { name: 'ZR_Rohan', captain: 'rohan', members: ['rohan'], approve: false, pending: 'rohan' },
    ]
  );

  await makeTournament(
    {
      name: 'Duo Drop — Purgatory',
      mode: 'br_duo',
      map: 'Purgatory',
      starts_at: hours(50),
      team_slots: 25,
      max_team_size: 2,
      entry_fee: 30,
      rules: 'Duos only. Same guild required to pair up.\nRoom details 20 minutes before start.',
      prize: '1st — ₹600\n2nd — ₹300\n3rd — ₹150',
    },
    [{ name: 'Nova Duo', captain: 'ishita', members: ['ishita', 'rohan'] }]
  );

  const finals = await makeTournament(
    {
      name: 'Friday Squad Finals',
      mode: 'br_squad',
      map: 'Kalahari',
      starts_at: hours(-30),
      team_slots: 12,
      max_team_size: 4,
      entry_fee: 50,
      rules: 'Finals lobby. Invite only.',
      prize: '1st — ₹1500 · 2nd — ₹700 · 3rd — ₹300',
    },
    [
      { name: 'Nova Alpha', captain: 'aarav', members: ['aarav', 'ishita', 'rohan', 'kabir'] },
      { name: 'Rival Wolves', captain: 'meera', members: ['meera', 'dev'] },
    ]
  );

  // publish results for the finished tournament
  const { data: teams } = await admin.from('teams').select('id, name').eq('tournament_id', finals.id);
  const novaTeam = teams.find((t) => t.name === 'Nova Alpha');
  const rivalTeam = teams.find((t) => t.name === 'Rival Wolves');

  await admin.from('tournament_results').insert([
    { tournament_id: finals.id, position: 1, team_id: novaTeam.id, awarded_by: ids.host },
    { tournament_id: finals.id, position: 2, team_id: rivalTeam.id, awarded_by: ids.host },
  ]);
  await admin.from('tournaments').update({ status: 'completed' }).eq('id', finals.id);

  // a few seed notifications for the host so the alerts feed isn't empty
  await admin.from('notifications').insert([
    {
      user_id: ids.host,
      kind: 'join_request',
      title: 'New entry request',
      body: 'RV_Dev wants to join Rival Phantoms in Clash Squad Night — 4v4.',
      link: `/tournaments/${squad.id}`,
    },
    {
      user_id: ids.host,
      kind: 'system',
      title: 'Welcome to ZoneRush',
      body: 'Your demo data is ready. Try approving an entry or releasing room details.',
      link: '/tournaments',
    },
  ]);

  console.log('\n✓ Seed complete');
  console.log(`  ${PLAYERS.length} players · 2 guilds · 5 tournaments`);
  console.log(`  Sign in as host@zonerush.gg / ${PASSWORD}\n`);
}

main().catch((e) => {
  console.error('Seed failed:', e);
  process.exit(1);
});
