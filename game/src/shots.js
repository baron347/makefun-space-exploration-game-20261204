// Staged screenshot scenes behind ?shot=launch|survey|mining|return&seed=N.
// Each one plays the real rules forward from a fresh world, steered by an
// autopilot (fly to a body, brake, scan, mine, scoop fuel at the star when
// low), so every frame is what real play looks like and the same seed always
// gives the same frame. Nothing here draws or fakes a scene: the renderer
// draws the world the autopilot actually reached.
import { STEP } from './config.js';
import { step } from './world.js';

const SCAN_RANGE = 150;

function autopilotInput(world, target, wantStop) {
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

function runFor(world, seconds, pilot) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    step(world, STEP, pilot(world));
    if (world.over || world.victory) break;
  }
}

// One step toward the target, refuelling at the star first when fuel is low.
// Returns false when the world ended.
function stepToward(world, target, wantStop) {
  const s = world.ship;
  if (world.fuel < 30 && target !== world.star) {
    const ds = Math.hypot(world.star.x - s.x, world.star.y - s.y);
    if (ds > world.star.r + 260) {
      step(world, STEP, autopilotInput(world, world.star, false));
    } else {
      step(world, STEP, { move: { x: 0, y: 0 }, navTarget: null, actions: [] });
    }
  } else {
    step(world, STEP, autopilotInput(world, target, wantStop));
  }
  return !(world.over || world.victory);
}

function surveyBody(world, body, maxSeconds = 150) {
  const steps = Math.round(maxSeconds / STEP);
  let scanSent = false;
  for (let i = 0; i < steps; i += 1) {
    if (body.surveyed) return true;
    const s = world.ship;
    const d = Math.hypot(body.x - s.x, body.y - s.y) - body.r;
    const input = autopilotInput(world, body, true);
    if (d <= SCAN_RANGE && !scanSent) {
      input.actions.push({ type: 'scan' });
      scanSent = true;
    }
    if (world.fuel < 30 && body !== world.star) {
      const ds = Math.hypot(world.star.x - s.x, world.star.y - s.y);
      if (ds > world.star.r + 260) {
        step(world, STEP, autopilotInput(world, world.star, false));
      } else {
        step(world, STEP, { move: { x: 0, y: 0 }, navTarget: null, actions: [] });
      }
    } else {
      step(world, STEP, input);
    }
    if (world.over || world.victory) return false;
  }
  return body.surveyed;
}

function minePlanet(world, planet, times) {
  for (let n = 0; n < times; n += 1) {
    if (planet.minesLeft <= 0) return true;
    const before = planet.minesLeft;
    const steps = Math.round(150 / STEP);
    let mineSent = false;
    let done = false;
    for (let i = 0; i < steps; i += 1) {
      const s = world.ship;
      const d = Math.hypot(planet.x - s.x, planet.y - s.y) - planet.r;
      const input = autopilotInput(world, planet, true);
      if (d <= SCAN_RANGE && !mineSent && planet.surveyed) {
        input.actions.push({ type: 'mine' });
        mineSent = true;
      }
      if (world.fuel < 30) {
        const ds = Math.hypot(world.star.x - s.x, world.star.y - s.y);
        if (ds > world.star.r + 260) {
          step(world, STEP, autopilotInput(world, world.star, false));
        } else {
          step(world, STEP, { move: { x: 0, y: 0 }, navTarget: null, actions: [] });
        }
      } else {
        step(world, STEP, input);
      }
      if (planet.minesLeft < before) { done = true; break; }
      if (world.over || world.victory) return false;
    }
    if (!done) return false;
  }
  return true;
}

function flyTo(world, point, maxSeconds) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const s = world.ship;
    if (Math.hypot(point.x - s.x, point.y - s.y) < 60) return true;
    if (!stepToward(world, point, false)) return false;
  }
  return false;
}

export function stageShot(world, name, input) {
  const planets = world.planets;
  const byDist = [...planets].sort(
    (a, b) => Math.hypot(a.x - world.ship.x, a.y - world.ship.y)
      - Math.hypot(b.x - world.ship.x, b.y - world.ship.y),
  );
  if (name === 'launch') {
    // Lift off and set course for the nearest world.
    runFor(world, 9, (w) => autopilotInput(w, byDist[0], false));
    world._navTarget = { x: byDist[0].x, y: byDist[0].y };
    input.navTarget = world._navTarget;
  } else if (name === 'survey') {
    surveyBody(world, byDist[0]);
    // Drift on toward the next world with the log showing the survey.
    runFor(world, 6, (w) => autopilotInput(w, byDist[1], false));
    world._navTarget = { x: byDist[1].x, y: byDist[1].y };
    input.navTarget = world._navTarget;
  } else if (name === 'mining') {
    const ore = byDist.find((p) => p.kind === 'ore') || byDist[0];
    surveyBody(world, ore);
    minePlanet(world, ore, 2);
    const crystal = byDist.find((p) => p.kind === 'crystal' && p !== ore) || byDist[1];
    surveyBody(world, crystal);
    minePlanet(world, crystal, 1);
  } else if (name === 'return') {
    // Chart most of the sector, harvest along the way, then head home.
    for (const p of byDist.slice(0, 6)) {
      surveyBody(world, p);
      if (p.kind === 'ore') minePlanet(world, p, 1);
      if (world.over || world.victory) break;
    }
    // One anomaly for the log, then set course for Halcyon.
    surveyBody(world, world.anomalies[0]);
    flyTo(world, { x: world.station.x + 500, y: world.station.y + 300 }, 40);
    world._navTarget = { x: world.station.x, y: world.station.y };
    input.navTarget = world._navTarget;
  }
}
