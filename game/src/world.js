// VEILWARD — simulation. Pure rules, no rendering, no DOM.
// A survey ship charts a seeded star sector: 8 planets to survey, ore and
// crystals to mine, a home station to refuel and repair at, asteroid belts
// that bite, and a discovery log that is the mission's record.
import {
  CRYSTAL_PER_MINE, DOCK_RANGE, DRAG, FUEL_BURN, FUEL_MAX, HULL_MAX,
  MAX_SPEED, MINE_TIME, ORE_PER_MINE, PLANET_COUNT, SCAN_RANGE, SCAN_TIME,
  STEP, SUN_SCOOP_RANGE, THRUST, WORLD_H, WORLD_W,
} from './config.js';
import { makeRng, pick, range, rangeInt } from './random.js';

const PLANET_NAMES = [
  'Veyra Prime', 'Kessho', 'Thalor', 'Ibmara', 'Ostryn',
  'Cael-9', 'Nymira', 'Duskfall',
];
const PLANET_COLORS = [
  '#c96a3b', '#7fb069', '#4f8fc9', '#b04f8a',
  '#d9a441', '#5bc0be', '#8e6cc9', '#e07856',
];
const PLANET_KINDS = ['ore', 'crystal', 'ore', 'crystal', 'ore', 'crystal', 'ore', 'crystal'];
const PLANET_BLURBS = [
  'Rust-red deserts, ferrite dunes as far as the eye can see.',
  'Jade highlands veined with raw xenocrystal.',
  'A blue marble wrapped in storm bands — calm at the poles.',
  'Violet steppes under a thin, humming sky.',
  'Amber badlands, old impact glass glittering at noon.',
  'Teal shallows; the tide never fully goes out.',
  'A ringed giant in miniature, shepherd moons in tow.',
  'Twilight world — one side always burning, one always frozen.',
];
const ANOMALY_NAMES = ['Derelict "Long Night"', 'Signal Beacon K-7', 'Comet Voss'];
const ANOMALY_BLURBS = [
  'A dead freighter, holds still sealed. Its manifest is a poem.',
  'A repeating signal in a dead language — someone was counting.',
  'An ice giant in miniature, shedding glitter as it falls sunward.',
];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const star = { x: WORLD_W * 0.42, y: WORLD_H * 0.44, r: 130 };
  const station = { x: 620, y: 560, r: 46 };

  const planets = [];
  for (let i = 0; i < PLANET_COUNT; i += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 200) {
      tries += 1;
      x = range(rng, 420, WORLD_W - 420);
      y = range(rng, 380, WORLD_H - 380);
      ok = Math.hypot(x - star.x, y - star.y) > 560
        && Math.hypot(x - station.x, y - station.y) > 520
        && planets.every((p) => Math.hypot(x - p.x, y - p.y) > 640);
    }
    planets.push({
      id: i, name: PLANET_NAMES[i], kind: PLANET_KINDS[i], color: PLANET_COLORS[i],
      blurb: PLANET_BLURBS[i], x, y, r: range(rng, 52, 78),
      surveyed: false, minesLeft: 2, orbitA: rng() * Math.PI * 2,
    });
  }

  const anomalies = [];
  for (let i = 0; i < 3; i += 1) {
    let x = 0;
    let y = 0;
    let ok = false;
    let tries = 0;
    while (!ok && tries < 200) {
      tries += 1;
      x = range(rng, 420, WORLD_W - 420);
      y = range(rng, 380, WORLD_H - 380);
      ok = Math.hypot(x - star.x, y - star.y) > 480
        && planets.every((p) => Math.hypot(x - p.x, y - p.y) > 460)
        && anomalies.every((a) => Math.hypot(x - a.x, y - a.y) > 500);
    }
    anomalies.push({
      id: i, name: ANOMALY_NAMES[i], blurb: ANOMALY_BLURBS[i],
      x, y, r: 34, surveyed: false,
    });
  }

  // Two asteroid belts: rings of drifting rock around the star.
  const asteroids = [];
  for (let b = 0; b < 2; b += 1) {
    const beltR = b === 0 ? 780 : 1350;
    const count = b === 0 ? 34 : 44;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + range(rng, -0.05, 0.05);
      const rr = beltR + range(rng, -90, 90);
      asteroids.push({
        x: star.x + Math.cos(a) * rr, y: star.y + Math.sin(a) * rr,
        r: range(rng, 9, 22), a, rr, speed: range(rng, 0.008, 0.02) * (b === 0 ? 1 : -1),
        spin: range(rng, -1, 1),
      });
    }
  }

  // Background stars (fixed, deterministic).
  const bgStars = [];
  for (let i = 0; i < 260; i += 1) {
    bgStars.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), s: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  }

  return {
    seed, time: 0, star, station, planets, anomalies, asteroids, bgStars,
    ship: { x: station.x + 120, y: station.y + 60, vx: 0, vy: 0, angle: -0.6, r: 14 },
    fuel: FUEL_MAX, hull: HULL_MAX,
    ore: 0, crystal: 0, data: 0,
    surveyed: 0, sitesFound: 0,
    log: [{ t: 0, text: 'Departed Waystation Halcyon. The Far Reach awaits.' }],
    events: [], over: false, victory: false, victoryTime: 0,
    scan: null, // { target, progress }
    mine: null, // { target, progress }
    docked: false, flare: 0, flareWarn: 0, flares: 0,
    stats: { scans: 0, mines: 0, hits: 0, docked: 0, distance: 0 },
  };
}

function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 60) world.log.splice(0, world.log.length - 60);
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function nearestBody(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const p of world.planets) {
    const d = dist(x, y, p.x, p.y) - p.r;
    if (d < bestD) { bestD = d; best = { kind: 'planet', body: p, d }; }
  }
  for (const a of world.anomalies) {
    const d = dist(x, y, a.x, a.y) - a.r;
    if (d < bestD) { bestD = d; best = { kind: 'anomaly', body: a, d }; }
  }
  return best;
}

export function step(world, dt, input) {
  if (world.over || world.victory) return;
  world.time += dt;
  const ship = world.ship;

  // Solar flare cycle: warning at 70s, flare 70-76s, then quiet.
  const cycle = world.time % 90;
  world.flareWarn = cycle > 62 && cycle <= 70 ? 70 - cycle : 0;
  const flaring = cycle > 70 && cycle <= 76;
  if (flaring && world.flare === 0) {
    world.flares += 1;
    addLog(world, 'SOLAR FLARE — radiation rising. Shield behind rock or ride it out.');
    world.events.push('flare');
  }
  world.flare = flaring ? 1 : 0;

  // --- steering -----------------------------------------------------------
  let ax = 0;
  let ay = 0;
  const keys = input.move || { x: 0, y: 0 };
  if (keys.x !== 0 || keys.y !== 0) {
    ax = keys.x;
    ay = keys.y;
  } else if (input.navTarget) {
    const dx = input.navTarget.x - ship.x;
    const dy = input.navTarget.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 26) {
      const want = Math.min(1, d / 220);
      ax = (dx / d) * want;
      ay = (dy / d) * want;
    } else {
      input.navTarget = null;
    }
  }
  const mag = Math.hypot(ax, ay);
  if (mag > 0.01) {
    if (world.fuel > 0) {
      const nx = ax / Math.max(1, mag);
      const ny = ay / Math.max(1, mag);
      const thrust = Math.min(1, mag);
      ship.vx += nx * THRUST * thrust * dt;
      ship.vy += ny * THRUST * thrust * dt;
      world.fuel = Math.max(0, world.fuel - FUEL_BURN * thrust * dt);
      ship.angle = Math.atan2(ship.vy, ship.vx);
    } else if (world.fuel === 0 && !world._fuelWarned) {
      world._fuelWarned = true;
      addLog(world, 'FUEL EMPTY — drifting. Scoop near the star or dock at Halcyon.');
      world.events.push('denied');
    }
  }

  // Drag + speed cap + integrate.
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > MAX_SPEED) { ship.vx *= MAX_SPEED / sp; ship.vy *= MAX_SPEED / sp; }
  const ox = ship.x;
  const oy = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  world.stats.distance += Math.hypot(ship.x - ox, ship.y - oy);

  // World bounds: soft bounce.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Asteroids drift along their belts.
  for (const a of world.asteroids) {
    a.a += a.speed * dt;
    a.x = world.star.x + Math.cos(a.a) * a.rr;
    a.y = world.star.y + Math.sin(a.a) * a.rr;
  }

  // Asteroid collision: damage scales with impact speed, then a bounce.
  // A short immunity window after a hit stops one rock from chewing the
  // hull over several frames while the ship slides past it.
  world._hitCd = Math.max(0, (world._hitCd || 0) - dt);
  for (const a of world.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < ship.r + a.r && world._hitCd <= 0) {
      const impact = Math.hypot(ship.vx, ship.vy);
      const dmg = Math.max(1, impact * 0.03);
      world.hull = Math.max(0, world.hull - dmg);
      world._hitCd = 2;
      world.stats.hits += 1;
      world.events.push('hit');
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.x = a.x + nx * (ship.r + a.r + 2);
      ship.y = a.y + ny * (ship.r + a.r + 2);
      ship.vx = nx * Math.max(120, impact * 0.6);
      ship.vy = ny * Math.max(120, impact * 0.6);
      addLog(world, `Hull strike — asteroid impact, -${dmg.toFixed(0)} hull.`);
      break;
    }
  }

  // Flare damage while exposed (not docked, not in a planet's shadow).
  if (flaring) {
    const nearPlanet = world.planets.some((p) => dist(ship.x, ship.y, p.x, p.y) < p.r + 220);
    if (!world.docked && !nearPlanet) {
      world.hull = Math.max(0, world.hull - 1.2 * dt);
    }
  }

  // Sun scoop: slow refuel near the star.
  const dStar = dist(ship.x, ship.y, world.star.x, world.star.y) - world.star.r;
  if (dStar < SUN_SCOOP_RANGE && world.fuel < FUEL_MAX) {
    world.fuel = Math.min(FUEL_MAX, world.fuel + 5 * dt);
  }

  // Docking at the station.
  const dStation = dist(ship.x, ship.y, world.station.x, world.station.y);
  world.docked = dStation < DOCK_RANGE + world.station.r;
  if (world.docked && !world._wasDocked) {
    world.stats.docked += 1;
    world.events.push('dock');
    addLog(world, 'Docked at Waystation Halcyon.');
    // Victory: every planet surveyed, then come home.
    if (world.surveyed >= PLANET_COUNT) {
      world.victory = true;
      world.victoryTime = world.time;
      world.events.push('win');
      addLog(world, 'MISSION COMPLETE — all eight worlds charted. The Far Reach is mapped.');
    }
  }
  world._wasDocked = world.docked;

  // --- actions ------------------------------------------------------------
  for (const act of input.actions || []) {
    if (act.type === 'scan') {
      const near = nearestBody(world, ship.x, ship.y, SCAN_RANGE);
      if (near && !near.body.surveyed) {
        world.scan = { target: near, progress: world.scan && world.scan.target.body === near.body ? world.scan.progress : 0 };
      } else if (near && near.body.surveyed) {
        addLog(world, `${near.body.name} is already charted.`);
        world.events.push('denied');
      } else {
        world.events.push('denied');
      }
    } else if (act.type === 'mine') {
      const near = nearestBody(world, ship.x, ship.y, SCAN_RANGE);
      if (near && near.kind === 'planet' && near.body.surveyed && near.body.minesLeft > 0) {
        world.mine = { target: near, progress: world.mine && world.mine.target.body === near.body ? world.mine.progress : 0 };
      } else if (near && near.kind === 'planet' && !near.body.surveyed) {
        addLog(world, `${near.body.name} must be surveyed first — press E to scan.`);
        world.events.push('denied');
      } else if (near && near.kind === 'planet' && near.body.minesLeft <= 0) {
        addLog(world, `${near.body.name} is mined out.`);
        world.events.push('denied');
      } else {
        world.events.push('denied');
      }
    } else if (act.type === 'refuel') {
      if (world.docked && world.ore >= 1 && world.fuel < FUEL_MAX - 1) {
        world.ore -= 1;
        world.fuel = Math.min(FUEL_MAX, world.fuel + 12);
        world.events.push('refuel');
        addLog(world, `Bartered 1 ore for fuel (+12). Fuel ${Math.round(world.fuel)}.`);
      } else {
        world.events.push('denied');
      }
    } else if (act.type === 'repair') {
      if (world.docked && world.ore >= 10 && world.hull < HULL_MAX - 1) {
        world.ore -= 10;
        world.hull = Math.min(HULL_MAX, world.hull + 25);
        world.events.push('repair');
        addLog(world, `Hull patched with 10 ore (+25). Hull ${Math.round(world.hull)}.`);
      } else {
        world.events.push('denied');
      }
    } else if (act.type === 'cancel') {
      world.scan = null;
      world.mine = null;
    }
  }

  // Scan progress: hold position near the body.
  if (world.scan) {
    const t = world.scan.target;
    const d = dist(ship.x, ship.y, t.body.x, t.body.y) - t.body.r;
    if (d > SCAN_RANGE + 40 || t.body.surveyed) {
      world.scan = null;
    } else {
      world.scan.progress += dt / SCAN_TIME;
      if (world.scan.progress >= 1) {
        const b = t.body;
        b.surveyed = true;
        world.data += 25;
        world.stats.scans += 1;
        world.events.push('scan');
        if (t.kind === 'planet') {
          world.surveyed += 1;
          addLog(world, `SURVEYED ${b.name} — ${b.blurb} Data +25. (${world.surveyed}/${PLANET_COUNT} worlds)`);
        } else {
          world.sitesFound += 1;
          addLog(world, `DISCOVERED ${b.name} — ${b.blurb} Data +25.`);
        }
        world.scan = null;
      }
    }
  }

  // Mine progress.
  if (world.mine) {
    const t = world.mine.target;
    const d = dist(ship.x, ship.y, t.body.x, t.body.y) - t.body.r;
    if (d > SCAN_RANGE + 40 || !t.body.surveyed || t.body.minesLeft <= 0) {
      world.mine = null;
    } else {
      world.mine.progress += dt / MINE_TIME;
      if (world.mine.progress >= 1) {
        const b = t.body;
        b.minesLeft -= 1;
        world.stats.mines += 1;
        world.events.push('mine');
        if (b.kind === 'ore') {
          world.ore += ORE_PER_MINE;
          addLog(world, `Mined ${b.name} — ferrite ore +${ORE_PER_MINE}. (${b.minesLeft} vein${b.minesLeft === 1 ? '' : 's'} left)`);
        } else {
          world.crystal += CRYSTAL_PER_MINE;
          addLog(world, `Mined ${b.name} — xenocrystal +${CRYSTAL_PER_MINE}. (${b.minesLeft} vein${b.minesLeft === 1 ? '' : 's'} left)`);
        }
        world.mine = null;
      }
    }
  }

  // Defeat: hull gone, or stranded with no fuel and no ore to barter.
  if (world.hull <= 0) {
    world.over = true;
    world.events.push('lose');
    addLog(world, 'Hull breach — the ship is lost. The Reach keeps its secrets.');
  } else if (world.fuel <= 0 && world.ore <= 0 && !world.docked
    && Math.hypot(ship.vx, ship.vy) < 8 && dStar > SUN_SCOOP_RANGE) {
    world.over = true;
    world.events.push('lose');
    addLog(world, 'Stranded — no fuel, no ore to barter. The mission ends here.');
  }
}

export { STEP };
