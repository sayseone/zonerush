/**
 * Fast post-recovery verification: proves the app actually renders live data
 * for a signed-in user (auth cookies + RLS + PostgREST + signed storage URLs).
 *
 *   node scripts/verify.mjs
 */
import { chromium } from 'playwright';

const BASE = 'http://localhost:3000';
const checks = [];
const t = (name, pass, extra = '') => {
  checks.push([pass, name, extra]);
  console.log(`  ${pass ? '✓' : '✗'} ${name}${extra ? ` — ${extra}` : ''}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const serverErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error' && !/Extra attributes|Download the React/.test(m.text()))
    serverErrors.push(m.text().slice(0, 160));
});

try {
  /* ------------------------------------------------------------ public */
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  t('landing page loads', (await page.title()).includes('ZoneRush'), await page.title());

  await page.goto(`${BASE}/tournaments`, { waitUntil: 'domcontentloaded' });
  t('unauthenticated /tournaments redirects to login', page.url().includes('/login'));

  /* ------------------------------------------------------------- login */
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('input[name=email]', 'host@zonerush.gg');
  await page.fill('input[name=password]', 'ZoneRush@2026');
  await page.click('button[type=submit]');
  await page.waitForURL(/\/tournaments/, { timeout: 60000 });
  t('host signs in', true);

  /* --------------------------------------------------- live data (RLS) */
  await page.waitForSelector('text=Sunday Squad Rush', { timeout: 60000 });
  const listBody = await page.textContent('body');
  t('tournaments render from the database', listBody.includes('Sunday Squad Rush'));
  t('all five seeded brackets listed', ['Clash Squad Night', 'Solo Storm', 'Duo Drop', 'Friday Squad Finals']
    .every((n) => listBody.includes(n)));
  t('no empty-state fallback', !listBody.includes('No tournaments yet'));

  await page.screenshot({ path: '.shots/00-verified-list.png', fullPage: true, animations: 'disabled' });

  /* ---------------------------------------------------- detail + room */
  await page.click('text=Sunday Squad Rush · Week 12');
  await page.waitForURL(/\/tournaments\/[0-9a-f-]{36}/, { timeout: 60000 });
  await page.waitForSelector('text=Room details', { timeout: 60000 });

  const detail = await page.textContent('body');
  t('roster shows guild tags', detail.includes('[NOVA]') && detail.includes('[RIVL]'));
  t('creator sees host controls', detail.includes('Host controls'));
  t('room details not exposed at T-2h', !detail.includes('7712345'));
  // Sunday has no pending entries — the pending one lives on the CS bracket
  await page.goto(`${BASE}/tournaments`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Clash Squad Night', { timeout: 60000 });
  const csHref = await page.getAttribute('a:has-text("Clash Squad Night")', 'href');
  await page.goto(`${BASE}${csHref}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Room details', { timeout: 60000 });
  const csBody = await page.textContent('body');
  t('pending entry surfaces in the host queue', csBody.includes('Entry requests') && csBody.includes('waiting for your approval'));

  /* signed URLs for the private avatar bucket */
  const avatarImgs = await page.$$eval('img', (els) =>
    els.map((e) => e.getAttribute('src') ?? '').filter((s) => s.includes('/storage/v1/object/sign/'))
  );
  t('private avatars served via signed URLs', avatarImgs.length > 0, `${avatarImgs.length} signed`);

  await page.screenshot({ path: '.shots/00-verified-detail.png', fullPage: true, animations: 'disabled' });

  /* ---------------------------------------------------- alerts/profile */
  await page.goto(`${BASE}/notifications`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Alerts', { timeout: 30000 });
  t('alerts page renders seeded notifications', (await page.textContent('body')).includes('Welcome to ZoneRush'));

  await page.goto(`${BASE}/guilds`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=Nova Legion', { timeout: 30000 });
  t('guild page loads my guild', true);

  await page.goto(`${BASE}/profile`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=ZR_Karan', { timeout: 30000 });
  t('profile page loads', true);

  t('no server-side render errors in console', serverErrors.length === 0, serverErrors[0] ?? '');
} catch (e) {
  t('unexpected failure', false, e.message.slice(0, 220));
  await page.screenshot({ path: '.shots/00-verify-error.png', fullPage: true, animations: 'disabled' }).catch(() => {});
} finally {
  await browser.close();
}

const passed = checks.filter((c) => c[0]).length;
console.log(`\n  ${passed}/${checks.length} checks passed`);
process.exit(passed === checks.length ? 0 : 1);
