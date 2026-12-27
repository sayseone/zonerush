/**
 * Uploads the generated demo avatars + guild emblems into the PRIVATE storage
 * buckets and wires the paths onto the seeded profiles / guilds.
 *
 *   node scripts/seed-media.mjs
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

const SRC = '/tmp/zr-avatars';
const PLAYERS = ['host', 'aarav', 'ishita', 'rohan', 'kabir', 'meera', 'dev', 'sana'];

const { data: users } = await admin.auth.admin.listUsers({ perPage: 200 });
const bySlug = new Map(
  (users?.users ?? [])
    .filter((u) => u.email?.endsWith('@zonerush.gg'))
    .map((u) => [u.email.split('@')[0], u.id])
);

console.log('→ uploading avatars to the private `avatars` bucket');
for (const slug of PLAYERS) {
  const uid = bySlug.get(slug);
  if (!uid) {
    console.warn(`  ! no user for ${slug}`);
    continue;
  }

  const body = readFileSync(`${SRC}/${slug}.png`);
  const path = `${uid}/seed-${slug}.png`;

  const { error: upErr } = await admin.storage
    .from('avatars')
    .upload(path, body, { contentType: 'image/png', upsert: true, cacheControl: '3600' });

  if (upErr) {
    console.warn(`  ! ${slug}: ${upErr.message}`);
    continue;
  }

  const { error: updErr } = await admin.from('profiles').update({ avatar_path: path }).eq('id', uid);
  if (updErr) console.warn(`  ! profile ${slug}: ${updErr.message}`);
  else console.log(`  ✓ ${slug} -> ${path}`);
}

console.log('→ uploading guild emblems to the private `guild-emblem` bucket');
const { data: guilds } = await admin.from('guilds').select('id, tag, leader_id');

for (const g of guilds ?? []) {
  const slug = g.tag.toLowerCase();
  const body = readFileSync(`${SRC}/${slug === 'rivl' ? 'rivl' : 'nova'}-emblem.png`);
  const path = `${g.leader_id}/emblem-${slug}.png`;

  const { error: upErr } = await admin.storage
    .from('guild-emblem')
    .upload(path, body, { contentType: 'image/png', upsert: true, cacheControl: '3600' });

  if (upErr) {
    console.warn(`  ! ${g.tag}: ${upErr.message}`);
    continue;
  }

  await admin.from('guilds').update({ emblem_path: path }).eq('id', g.id);
  console.log(`  ✓ [${g.tag}] -> ${path}`);
}

/* confirm the buckets really are private */
const { data: buckets } = await admin.storage.listBuckets();
for (const b of buckets ?? []) {
  console.log(`  bucket ${b.name}: public=${b.public} limit=${b.file_size_limit}`);
}

console.log('\n✓ media seeded');
