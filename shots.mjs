// Play VEILWARD in headless Chrome for Testing and take the real screenshots:
// loads each ?shot= scene, waits for the staged frame, saves a JPEG at
// 1280x480 (the gate's screenshot size), then live play-tests title -> start.
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/boltbook-browser/node_modules/playwright');

const REPO = '/home/hatch/workspace/goals/make-fun-bug-hunt/hidden_files/best-space-exploration-game-20261204-1200';
const shots = JSON.parse(readFileSync(`${REPO}/shots.json`, 'utf8'));

const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/boltbook-browser/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
const errors = [];
const external = [];
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('request', (req) => {
  if (!req.url().startsWith('http://localhost:8902')) external.push(req.url());
});

for (const shot of shots) {
  await page.goto(`http://localhost:8902/${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 60000 });
  await page.waitForTimeout(150);
  const out = `${REPO}/screenshots/${shot.name}`;
  await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
  const size = statSync(out).size;
  const state = await page.evaluate(() => {
    const w = window.__world;
    return {
      time: Math.round(w.time), fuel: Math.round(w.fuel), hull: Math.round(w.hull),
      ore: w.ore, crystal: w.crystal, data: w.data, surveyed: w.surveyed,
      log: w.log.length, over: w.over, victory: w.victory,
      ship: { x: Math.round(w.ship.x), y: Math.round(w.ship.y) },
    };
  });
  console.log(`${shot.name}: ${size} bytes (${(size / 1024).toFixed(0)} KiB) ${size <= 262144 ? 'OK-size' : 'OVER-SIZE'} state=${JSON.stringify(state)}`);
}

// Live play-test: title -> start -> thrust -> click-nav, no ?shot=.
await page.goto('http://localhost:8902/', { waitUntil: 'load' });
await page.waitForTimeout(500);
const title = await page.evaluate(() => ({ shotReady: window.__shotReady, hasWorld: !!window.__world }));
console.log('title load:', JSON.stringify(title));
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
await page.keyboard.down('KeyD');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyW');
await page.waitForTimeout(800);
await page.keyboard.up('KeyW');
await page.mouse.click(900, 200);
await page.waitForTimeout(1500);
const after = await page.evaluate(() => {
  const w = window.__world;
  return {
    time: +w.time.toFixed(1), px: Math.round(w.ship.x), py: Math.round(w.ship.y),
    vx: Math.round(w.ship.vx), fuel: +w.fuel.toFixed(1), hull: Math.round(w.hull),
    log: w.log.length, nav: !!w._navTarget,
  };
});
console.log('after move+click:', JSON.stringify(after));
await page.screenshot({ path: '/tmp/veilward-live-play.jpg', type: 'jpeg', quality: 82 });
console.log('errors:', errors.length ? errors : 'none');
console.log('external requests:', external.length ? external : 'none');
await browser.close();
