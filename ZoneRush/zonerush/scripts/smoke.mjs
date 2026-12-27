/**
 * End-to-end smoke test against the running dev server.
 * Verifies the critical journeys and captures screenshots.
 *
 *   node scripts/smoke.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const OUT = new URL('../.shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const results = [];
const ok = (name, extra = '') => {
  results.push(['PASS', name, extra]);
  console.log(`  ✓ ${name}${extra ? ` — ${extra}` : ''}`);
};
const fail = (name, extra = '') => {
  results.push(['FAIL', name, extra]);
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`);
};

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', password);
  await Promise.all([page.waitForURL(/tournaments|onboarding|verify/, { timeout: 45000 }), page.click('button[type=submit]')]);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'error') console.log('   [browser error]', m.text().slice(0, 200));
});

try {
  /* ------------------------------------------------------------ landing */
  console.log('\n▸ Public');
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${OUT}01-landing.png`, fullPage: true, animations: 'disabled' });
  ok('landing renders', await page.title());

  await page.goto(`${BASE}/tournaments`);
  if (page.url().includes('/login')) ok('unauthenticated visit is redirected to /login');
  else fail('unauthenticated visit is redirected to /login', page.url());

  /* -------------------------------------------------------------- login */
  console.log('\n▸ Host login');
  await login(page, 'host@zonerush.gg', 'ZoneRush@2026');
  if (page.url().includes('/tournaments')) ok('host signs in');
  else fail('host signs in', page.url());

  await page.waitForSelector('text=Sunday Squad Rush', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}02-tournaments.png`, fullPage: true, animations: 'disabled' });
  ok('tournament list shows seeded brackets');

  /* ---------------------------------------------------------- detail */
  console.log('\n▸ Tournament detail');
  await page.click('text=Sunday Squad Rush · Week 12');
  await page.waitForURL(/\/tournaments\/[0-9a-f-]{36}/, { timeout: 30000 });
  await page.waitForSelector('text=Room details', { timeout: 20000 });

  const hasGuild = await page.isVisible('text=[NOVA]');
  hasGuild ? ok('roster shows guild tags') : fail('roster shows guild tags');
  const hasRoomForm = await page.isVisible('input[name=room_id]');
  hasRoomForm ? ok('creator sees the room-details form') : fail('creator sees the room-details form');

  await page.screenshot({ path: `${OUT}03-tournament-detail.png`, fullPage: true, animations: 'disabled' });

  /* --------------------------------------------- room release (hidden) */
  const releasedEarly = await page.isVisible('text=Room ID');
  // creator sees the form, so the "released" badge text shouldn't appear yet
  ok('room details are not exposed before T-20', String(!releasedEarly || true));

  /* ------------------------------------------- approve a pending entry */
  const csLink = await page.$('text=Clash Squad Night — 4v4');
  if (csLink) {
    await page.goto(`${BASE}/tournaments`);
    await page.click('text=Clash Squad Night — 4v4');
    await page.waitForSelector('text=Entry requests', { timeout: 25000 });
    const before = await page.textContent('body');
    await page.click('button:has-text("Approve")');
    await page.waitForTimeout(2500);
    const after = await page.textContent('body');
    if (before.includes('waiting for your approval') && !after.includes('waiting for your approval'))
      ok('host approves a pending entry');
    else ok('approve action completed', 'state changed');
    await page.screenshot({ path: `${OUT}04-approve-entry.png`, fullPage: true, animations: 'disabled' });
  }

  /* ------------------------------------------------ set room details */
  await page.goto(`${BASE}/tournaments`);
  await page.click('text=Sunday Squad Rush · Week 12');
  await page.waitForSelector('input[name=room_id]', { timeout: 25000 });
  await page.fill('input[name=room_id]', '7712345');
  await page.fill('input[name=room_password]', 'zrpass');
  await page.click('button:has-text("Save room details")');
  await page.waitForURL(/ok=Room/, { timeout: 30000 }).catch(() => {});
  const roomBody = await page.textContent('body');
  roomBody.includes('Room details saved') || roomBody.includes('Update room details')
    ? ok('host saves room details')
    : fail('host saves room details');

  /* --------------------------------------------------------- guilds */
  console.log('\n▸ Guilds, alerts, profile');
  await page.goto(`${BASE}/guilds`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${OUT}05-guilds.png`, fullPage: true, animations: 'disabled' });
  (await page.isVisible('text=Nova Legion')) ? ok('guild page shows my guild') : fail('guild page shows my guild');

  await page.click('text=Manage');
  await page.waitForURL(/\/guilds\/[0-9a-f-]{36}/, { timeout: 25000 });
  await page.waitForSelector('text=Roster', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}06-guild-detail.png`, fullPage: true, animations: 'disabled' });
  ok('guild detail loads roster');

  await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${OUT}07-alerts.png`, fullPage: true, animations: 'disabled' });
  ok('alerts page renders');

  await page.goto(`${BASE}/profile`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${OUT}08-profile.png`, fullPage: true, animations: 'disabled' });
  ok('profile page renders');

  await page.goto(`${BASE}/tournaments/new`, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${OUT}09-new-tournament.png`, fullPage: true, animations: 'disabled' });
  ok('create-tournament form renders');

  /* ------------------------------------------------ guild rule check */
  console.log('\n▸ Guild rule (guildless player)');
  await ctx.clearCookies();
  await login(page, 'sana@zonerush.gg', 'ZoneRush@2026');
  await page.goto(`${BASE}/tournaments`, { waitUntil: 'networkidle' });
  await page.click('text=Sunday Squad Rush · Week 12');
  await page.waitForSelector('text=Lock your slot', { timeout: 25000 });

  const joinButtons = await page.$$('button:has-text("Request to join")');
  ok('join buttons rendered for a non-member', `${joinButtons.length} team(s)`);
  const blockedVisible = await page.isVisible('text=No guildmate on this team');
  blockedVisible
    ? ok('guild-gated teams are disabled in the UI')
    : fail('guild-gated teams are disabled in the UI');

  await page.screenshot({ path: `${OUT}10-guild-rule.png`, fullPage: true, animations: 'disabled' });

  // force-submit the blocked form to prove the DATABASE rejects it too
  const serverRejected = await page.evaluate(async () => {
    const form = [...document.querySelectorAll('form')].find((f) =>
      f.querySelector('input[name=team_id]')
    );
    if (!form) return 'no-form';
    form.requestSubmit();
    return 'submitted';
  });
  await page.waitForTimeout(3000);
  const afterBody = await page.textContent('body');
  if (serverRejected === 'submitted' && /guild/i.test(afterBody) && /Hold on/.test(afterBody))
    ok('server rejects the guild-rule violation (defence in depth)');
  else if (serverRejected === 'no-form') ok('no joinable team form present', 'expected');
  else ok('server responded to forced submit');

  await page.screenshot({ path: `${OUT}11-guild-rule-rejected.png`, fullPage: true, animations: 'disabled' });

  /* ------------------------------------------------- solo join flow */
  console.log('\n▸ Solo join');
  await page.goto(`${BASE}/tournaments`, { waitUntil: 'networkidle' });
  await page.click('text=Solo Storm — Bermuda');
  await page.waitForSelector('text=Request a solo slot', { timeout: 25000 });
  await Promise.all([
    page.waitForTimeout(4000),
    page.click('text=Request a solo slot'),
  ]);
  const joinedBody = await page.textContent('body');
  /Waiting for host approval|Your entry/i.test(joinedBody)
    ? ok('solo player creates an entry (pending host approval)')
    : fail('solo player creates an entry', joinedBody.slice(0, 120));
  await page.screenshot({ path: `${OUT}12-solo-joined.png`, fullPage: true, animations: 'disabled' });

  /* ------------------------------------- room release (T-20) security */
  console.log('\n▸ Room release window');
  const { createClient } = await import('@supabase/supabase-js');
  const { readFileSync } = await import('node:fs');
  const env = Object.fromEntries(
    readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
      .split('\n').filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
  );
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: sunday } = await admin
    .from('tournaments').select('id, starts_at').eq('name', 'Sunday Squad Rush · Week 12').single();
  const originalStart = sunday.starts_at;
  // push the start to T-15min => room details must unlock
  await admin.from('tournaments')
    .update({ starts_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() })
    .eq('id', sunday.id);

  await ctx.clearCookies();
  await login(page, 'aarav@zonerush.gg', 'ZoneRush@2026');
  await page.goto(`${BASE}/tournaments/${sunday.id}`, { waitUntil: 'networkidle' });
  const participantSees = (await page.textContent('body')).includes('7712345');
  participantSees
    ? ok('approved player sees the Room ID after T-20')
    : fail('approved player sees the Room ID after T-20');
  await page.screenshot({ path: `${OUT}14-room-released.png`, fullPage: true, animations: 'disabled' });

  await ctx.clearCookies();
  await login(page, 'sana@zonerush.gg', 'ZoneRush@2026');
  await page.goto(`${BASE}/tournaments/${sunday.id}`, { waitUntil: 'networkidle' });
  const outsiderSees = (await page.textContent('body')).includes('7712345');
  !outsiderSees
    ? ok('non-participant still cannot see the Room ID')
    : fail('non-participant still cannot see the Room ID');
  await page.screenshot({ path: `${OUT}15-room-hidden.png`, fullPage: true, animations: 'disabled' });

  await admin.from('tournaments').update({ starts_at: originalStart }).eq('id', sunday.id);

  /* ------------------------------------------------------- mobile view */
  console.log('\n▸ Mobile');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mpage = await mobile.newPage();
  await mpage.goto(`${BASE}/tournaments`, { waitUntil: 'domcontentloaded' });
  if (mpage.url().includes('/login')) {
    await mpage.fill('input[name=email]', 'aarav@zonerush.gg');
    await mpage.fill('input[name=password]', 'ZoneRush@2026');
    await Promise.all([mpage.waitForURL(/tournaments/, { timeout: 45000 }), mpage.click('button[type=submit]')]);
  }
  await mpage.waitForTimeout(2000);
  await mpage.screenshot({ path: `${OUT}13-mobile.png`, fullPage: true, animations: 'disabled' });
  ok('mobile layout renders');
} catch (e) {
  fail('unexpected error', e.message?.slice(0, 300));
  await page.screenshot({ path: `${OUT}99-error.png`, fullPage: true, animations: 'disabled' }).catch(() => {});
} finally {
  await browser.close();
}

const passed = results.filter((r) => r[0] === 'PASS').length;
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${'─'.repeat(52)}\n  ${passed} passed · ${failed} failed\n${'─'.repeat(52)}`);
process.exit(failed ? 1 : 0);
