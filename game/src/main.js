// VEILWARD — entry point: frame loop, screens, camera, and the wiring
// between input, simulation, renderer and sound. `?shot=<name>&seed=<n>`
// stages a screenshot scene instead of starting the title screen.
import { STEP, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { createWorld, step } from './world.js';
import { drawScene } from './render.js';
import { attachInput, createInput, drainActions, moveVector } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');

const world = createWorld(seed);
window.__world = world;
window.__shotReady = false;

const input = createInput();
let screen = shotName ? 'play' : 'title';
let paused = false;
let cam = { x: 0, y: 0 };

function worldFromScreen(sx, sy) {
  const scaleX = canvas.width / canvas.clientWidth;
  const scaleY = canvas.height / canvas.clientHeight;
  return { x: cam.x + sx * scaleX, y: cam.y + sy * scaleY };
}

attachInput(input, canvas, {
  onStart() {
    if (screen === 'title') screen = 'play';
  },
  onPause() {
    if (screen === 'play') paused = !paused;
  },
  onMute() { setMuted(!isMuted()); },
  onRestart() {
    if (world.over || world.victory) {
      const fresh = createWorld(seed);
      Object.keys(world).forEach((k) => delete world[k]);
      Object.assign(world, fresh);
      window.__world = world;
      screen = 'play';
    }
  },
  onClick(sx, sy) {
    if (screen === 'title') { screen = 'play'; return; }
    if (screen !== 'play' || paused) return;
    const w = worldFromScreen(sx, sy);
    input.navTarget = w;
    world._navTarget = w;
  },
});

const SOUNDS = {
  scan: () => sfx.scan(),
  mine: () => sfx.mine(),
  dock: () => sfx.dock(),
  refuel: () => sfx.refuel(),
  repair: () => sfx.repair(),
  hit: () => sfx.hit(),
  win: () => sfx.win(),
  lose: () => sfx.lose(),
  discover: () => sfx.discover(),
  denied: () => sfx.denied(),
  flare: () => sfx.flare(),
};

function playEvents() {
  for (const name of world.events) {
    const fn = SOUNDS[name];
    if (fn) fn();
  }
  world.events.length = 0;
}

function updateCamera() {
  if (screen === 'title') {
    const a = world.time * 0.04;
    cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, world.star.x + Math.cos(a) * 700 - VIEW_W / 2));
    cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, world.star.y + Math.sin(a) * 450 - VIEW_H / 2));
    return;
  }
  const s = world.ship;
  cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, s.x - VIEW_W / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, s.y - VIEW_H / 2));
}

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === 'play' && !paused) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      step(world, STEP, {
        move: moveVector(input),
        navTarget: input.navTarget,
        actions: drainActions(input),
      });
      // Keep the renderer's nav marker in sync.
      world._navTarget = input.navTarget;
      playEvents();
    }
  } else if (screen === 'title') {
    world.time += dt;
  }
  updateCamera();
  drawScene(ctx, world, cam, screen);
  if (paused && screen === 'play') {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', VIEW_W / 2, VIEW_H / 2);
    ctx.textAlign = 'left';
  }
  requestAnimationFrame(frame);
}

if (shotName) {
  stageShot(world, shotName, input);
  // Stage synchronously, then draw once and signal readiness.
  updateCamera();
  drawScene(ctx, world, cam, 'play');
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
