// The backup file, end to end at iPhone size: save through the share sheet (stubbed, as
// on an iPhone), save as a download (desktop), then restore into an empty copy.
import { readFileSync } from 'node:fs';
import { launch, phone, desktop, BASE, SHOTS } from './lib.mjs';

const seed = {
  'arcade:stats:klondike-1': JSON.stringify({ played: 9, won: 4, streak: 1, bestStreak: 3 }),
  'arcade:2048:best': JSON.stringify(5120),
  'arcade:opt:sound': JSON.stringify('quiet'),
  'arcade:audio:pack': JSON.stringify(2),
};
const fail = m => { console.error('FAIL', m); process.exitCode = 1; };
const browser = await launch();

// 1. iPhone: the share sheet gets the file.
const a = await phone(browser);
await a.page.addInitScript(() => {
  navigator.canShare = d => !!(d && d.files);
  navigator.share = async d => { window.__shared = { name: d.files[0].name, type: d.files[0].type, text: await d.files[0].text() }; };
});
await a.page.goto(BASE);
await a.page.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, seed);
await a.page.reload();
await a.page.waitForTimeout(1200);
await a.page.screenshot({ path: SHOTS + '/backup-home.png' });
await a.page.tap('#btn-backup');
await a.page.waitForTimeout(400);
await a.page.screenshot({ path: SHOTS + '/backup-dialog.png' });
await a.page.getByRole('button', { name: 'Save a backup file' }).tap();
let shared = null;
for (let i = 0; i < 20 && !shared; i++) { await a.page.waitForTimeout(100); shared = await a.page.evaluate(() => window.__shared || null); }
if (!shared) fail('nothing was shared');
else {
  const b = JSON.parse(shared.text);
  console.log('shared', shared.name, shared.type, Object.keys(b.data).join(', '));
  if (b.data['2048:best'] !== 5120) fail('2048 best missing');
  if ('audio:pack' in b.data) fail('audio:pack should stay on the device');
}

// 2. Desktop: a download.
const d = await desktop(browser);
await d.page.goto(BASE);
await d.page.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, seed);
await d.page.reload();
await d.page.waitForTimeout(800);
await d.page.click('#btn-backup');
const [dl] = await Promise.all([d.page.waitForEvent('download'), d.page.getByRole('button', { name: 'Save a backup file' }).click()]);
const file = SHOTS + '/' + dl.suggestedFilename();
await dl.saveAs(file);
console.log('downloaded', dl.suggestedFilename());

// 3. iPhone, a fresh copy: restore the file, after a wrong file is refused.
const c = await phone(browser);
await c.page.goto(BASE);
await c.page.evaluate(() => localStorage.setItem('arcade:opt:sound', '"off"'));
await c.page.waitForTimeout(800);
await c.page.tap('#btn-backup');
let [chooser] = await Promise.all([c.page.waitForEvent('filechooser'), c.page.getByRole('button', { name: 'Restore from a file' }).tap()]);
await chooser.setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
await c.page.waitForTimeout(400);
await c.page.screenshot({ path: SHOTS + '/backup-refused.png' });
if (!(await c.page.getByText('not an Arcade backup').count())) fail('a wrong file was not refused');
await c.page.getByRole('button', { name: 'Close' }).tap();
[chooser] = await Promise.all([c.page.waitForEvent('filechooser'), c.page.getByRole('button', { name: 'Restore from a file' }).tap()]);
await chooser.setFiles({ name: dl.suggestedFilename(), mimeType: 'application/json', buffer: readFileSync(file) });
await c.page.waitForTimeout(400);
await c.page.screenshot({ path: SHOTS + '/backup-confirm.png' });
await Promise.all([c.page.waitForEvent('load'), c.page.getByRole('button', { name: 'Restore', exact: true }).tap()]);
await c.page.waitForTimeout(1000);
const after = await c.page.evaluate(() => ({ best: localStorage.getItem('arcade:2048:best'), sound: localStorage.getItem('arcade:opt:sound'), label: document.getElementById('btn-sound').textContent }));
console.log('restored', after);
if (after.best !== '5120' || after.label !== 'Sound: Quiet') fail('restore did not take');
await c.page.screenshot({ path: SHOTS + '/backup-restored.png' });

for (const x of [a, d, c]) if (x.errors.length) console.log(x.errors.join('\n'));
console.log(process.exitCode ? 'FAILED' : 'all good');
await browser.close();
