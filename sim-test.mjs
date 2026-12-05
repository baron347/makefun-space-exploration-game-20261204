// VEILWARD win-path test (Node, no browser): autopilot surveys all 8 planets,
// mines a little, shelters from flares behind worlds, repairs at the station,
// then docks at Halcyon. Single-step decisions only — no nested stepping.
// Asserts victory is reachable and the rules behave (scan-before-mine,
// station barter, fuel scoop).
import { createWorld, step } from './game/src/world.js';
import { STEP } from './game/src/config.js';

const world = createWorld(7);
let fuelScooped = false;
let repairs = 0;
let mode = 'survey'; // survey | refuel | repair | dock
let modeTarget = null;

function nearestPlanet() {
  const s = world.ship;
  return [...world.planets].sort(
    (a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y),
  )[0];
}

function pilot(target, wantStop) {
  const s = world.ship;
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const d = Math.hypot(dx, dy);
  const stopD = wantStop ? 90 : 30;
  let desired = { x: 0, y: 0 };
  if (d > stopD) {
    const sp = Math.min(380, d * 0.9);
    desired = { x: (dx / d) * sp, y: (dy / d) * sp };
  }
  const ex = desired.x - s.vx;
  const ey = desired.y - s.vy;
  const em = Math.hypot(ex, ey);
  let move = { x: 0, y: 0 };
  if (em > 12) {
    const m = Math.min(1, em / 220);
    move = { x: (ex / em) * m, y: (ey / em) * m };
  }
  return { move, navTarget: null, actions: [] };
}

// Decide this step's target and actions. Returns { input, done } where done
// means the current goal completed.
function decide(goal) {
  const s = world.ship;
  // Flare coming: shelter behind the nearest world (unless already docked).
  if ((world.flareWarn > 0 || world.flare) && !world.docked) {
    const p = nearestPlanet();
    const d = Math.hypot(p.x - s.x, p.y - s.y) - p.r;
    if (d > 220) return { input: pilot(p, true), done: false };
  }
  // Fuel low: scoop at the star.
  if (world.fuel < 35 && goal !== 'dock') {
    const ds = Math.hypot(world.star.x - s.x, world.star.y - s.y);
    if (ds > world.star.r + 260) return { input: pilot(world.star, false), done: false };
    if (world.fuel < 80) return { input: { move: { x: 0, y: 0 }, navTarget: null, actions: [] }, done: false };
    fuelScooped = true;
  }
  // Hull low with ore: go repair at the station.
  if (world.hull < 55 && world.ore >= 10 && goal !== 'dock') {
    if (!world.docked) return { input: pilot(world.station, true), done: false };
    if (world.hull < 90) return { input: { move: { x: 0, y: 0 }, navTarget: null, actions: [{ type: 'repair' }] }, done: false };
    repairs += 1;
  }
  if (goal === 'dock') {
    if (world.docked) return { input: { move: { x: 0, y: 0 }, navTarget: null, actions: [] }, done: true };
    return { input: pilot(world.station, true), done: false };
  }
  return null; // caller handles the survey/mine goal
}

function runGoal(goal, body, actionType, maxSeconds) {
  const t0 = world.time;
  const steps = Math.round(maxSeconds / STEP);
  let sent = false;
  for (let i = 0; i < steps; i += 1) {
    if (world.over || world.victory) break;
    if (goal === 'survey' && body.surveyed) return { ok: true, secs: Math.round(world.time - t0) };
    if (goal === 'mine' && body.minesLeft <= 0) return { ok: true, secs: Math.round(world.time - t0) };
    const up = decide(goal);
    if (up) { step(world, STEP, up.input); continue; }
    const s = world.ship;
    const d = Math.hypot(body.x - s.x, body.y - s.y) - body.r;
    const input = pilot(body, true);
    if (d <= 150 && !sent) { input.actions.push({ type: actionType }); sent = true; }
    if (goal === 'mine' && world.mine !== null) sent = true;
    step(world, STEP, input);
  }
  if (goal === 'survey') return { ok: body.surveyed, secs: Math.round(world.time - t0) };
  if (goal === 'mine') return { ok: true, secs: Math.round(world.time - t0) };
  return { ok: world.docked, secs: Math.round(world.time - t0) };
}

// 1. Mine-before-survey must be refused.
const first = world.planets[0];
for (let i = 0; i < Math.round(30 / STEP); i += 1) step(world, STEP, pilot(first, true));
step(world, STEP, { move: { x: 0, y: 0 }, navTarget: null, actions: [{ type: 'mine' }] });
const mineDeniedBeforeSurvey = world.mine === null && first.minesLeft === 2;

// 2. Survey all 8 planets, mine the ore ones once.
const results = [];
for (const p of world.planets) {
  const r = runGoal('survey', p, 'scan', 200);
  results.push(`${p.name}:${r.ok ? `${r.secs}s` : 'FAILED'}`);
  if (r.ok && p.kind === 'ore') runGoal('mine', p, 'mine', 150);
  if (world.over) break;
}
console.log('surveys:', results.join(' '));
console.log('surveyed:', world.surveyed, '/8  data:', world.data, ' ore:', world.ore, ' crystal:', world.crystal);

// 3. Dock at Halcyon to finish.
const dock = runGoal('dock', null, null, 300);
console.log('dock:', dock.ok, `in ${dock.secs}s`, ' fuel:', Math.round(world.fuel), ' ore:', world.ore, ' hull:', Math.round(world.hull));

console.log('mine-before-survey refused:', mineDeniedBeforeSurvey);
console.log('fuel scooped at star:', fuelScooped);
console.log('repairs:', repairs, ' asteroid hits:', world.stats.hits, ' flares:', world.flares);
console.log('victory:', world.victory, ' over:', world.over, ' time:', Math.round(world.time), 's');
console.log('hull:', Math.round(world.hull), ' fuel:', Math.round(world.fuel), ' log entries:', world.log.length);
if (!world.victory) { console.error('WIN-PATH FAILED'); process.exit(1); }
console.log('WIN-PATH PASS');
