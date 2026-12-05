// VEILWARD — canvas renderer. Draws only what the world holds: starfield,
// star, planets, anomalies, station, asteroids, ship, HUD and discovery log.
import { SUN_SCOOP_RANGE, VIEW_H, VIEW_W } from './config.js';
import { nearestBody } from './world.js';

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

function drawPlanet(ctx, p, cam, time) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, p.r * 0.6, x, y, p.r * 1.7);
  glow.addColorStop(0, p.color + '55');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, p.r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const g = ctx.createRadialGradient(x - p.r * 0.35, y - p.r * 0.35, p.r * 0.1, x, y, p.r);
  g.addColorStop(0, p.color);
  g.addColorStop(1, '#101018');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, y - p.r * 0.4 + i * p.r * 0.4, p.r * 0.92, p.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.kind === 'crystal') {
    ctx.fillStyle = 'rgba(190,240,255,0.85)';
    for (let i = 0; i < 4; i += 1) {
      const a = p.orbitA + i * 1.7;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * p.r * 0.55, y + Math.sin(a) * p.r * 0.55, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ring for one world.
  if (p.name === 'Nymira') {
    ctx.strokeStyle = 'rgba(200,200,255,0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.7, p.r * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Surveyed marker.
  if (p.surveyed) {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', x, y - p.r - 12);
  }
  // Name label.
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), x, y + p.r + 22);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '12px monospace';
  ctx.fillText(p.kind === 'ore' ? 'FERRITE' : 'XENOCRYSTAL', x, y + p.r + 38);
  void time;
}

function drawShip(ctx, world, cam) {
  const s = world.ship;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  // Engine flame when thrusting.
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > 40) {
    ctx.fillStyle = 'rgba(255,170,60,0.85)';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - Math.min(26, speed * 0.06), 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a small survey dart.
  ctx.fillStyle = '#dfe6ff';
  ctx.strokeStyle = '#5a6a9a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#59d8ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Nav target marker.
  if (world._navTarget) {
    const tx = world._navTarget.x - cam.x;
    const ty = world._navTarget.y - cam.y;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 18, ty);
    ctx.lineTo(tx - 8, ty);
    ctx.moveTo(tx + 8, ty);
    ctx.lineTo(tx + 18, ty);
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx, ty - 8);
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx, ty + 18);
    ctx.stroke();
  }
}

function drawHUD(ctx, world, screen) {
  // Top bar.
  ctx.fillStyle = 'rgba(8,10,24,0.82)';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.strokeStyle = '#2a3358';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 54);
  ctx.lineTo(VIEW_W, 54);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('VEILWARD', 16, 24);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '12px monospace';
  ctx.fillText('CHART THE FAR REACH  •  SECTOR 7G', 16, 42);

  const stats = [
    [`FUEL ${Math.round(world.fuel)}`, world.fuel / 100, '#ffb347'],
    [`HULL ${Math.round(world.hull)}`, world.hull / 100, '#ff6b6b'],
    [`ORE ${world.ore}`, Math.min(1, world.ore / 60), '#d9a441'],
    [`CRYSTAL ${world.crystal}`, Math.min(1, world.crystal / 30), '#59d8ff'],
    [`DATA ${world.data}`, Math.min(1, world.data / 200), '#7dff9a'],
  ];
  let bx = 330;
  for (const [label, frac, color] of stats) {
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(label, bx, 22);
    bar(ctx, bx, 28, 110, 7, frac, color, '#1c2340');
    bx += 128;
  }
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`WORLDS ${world.surveyed}/8`, VIEW_W - 150, 24);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '12px monospace';
  ctx.fillText(`T+${fmtTime(world.time)}`, VIEW_W - 150, 42);
  ctx.textAlign = 'left';

  // Flare warning.
  if (world.flareWarn > 0) {
    ctx.fillStyle = '#ff9f43';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(world.flareWarn)}s — SHELTER BEHIND A WORLD`, VIEW_W / 2, 78);
    ctx.textAlign = 'left';
  } else if (world.flare) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('☀ SOLAR FLARE — RADIATION RISING', VIEW_W / 2, 78);
    ctx.textAlign = 'left';
  }

  // Context prompt near the ship.
  if (screen === 'play' && !world.over && !world.victory) {
    const near = nearestBody(world, world.ship.x, world.ship.y, 150);
    let prompt = '';
    if (world.docked) {
      prompt = 'DOCKED — [R] barter 1 ore → +12 fuel   [T] repair 10 ore → +25 hull';
    } else if (world.scan) {
      prompt = `SCANNING ${world.scan.target.body.name.toUpperCase()}… ${Math.round(world.scan.progress * 100)}% — hold position`;
    } else if (world.mine) {
      prompt = `MINING ${world.mine.target.body.name.toUpperCase()}… ${Math.round(world.mine.progress * 100)}%`;
    } else if (near && !near.body.surveyed) {
      prompt = `[E] SCAN ${near.body.name.toUpperCase()} — click a world to fly to it`;
    } else if (near && near.kind === 'planet' && near.body.minesLeft > 0) {
      prompt = `[Q] MINE ${near.body.name.toUpperCase()} — ${near.body.minesLeft} vein(s) left`;
    } else if (near && near.kind === 'planet') {
      prompt = `${near.body.name.toUpperCase()} mined out — find the next world`;
    }
    if (prompt) {
      ctx.fillStyle = 'rgba(8,10,24,0.8)';
      const w = ctx.measureText(prompt).width + 24;
      ctx.fillRect((VIEW_W - w) / 2, VIEW_H - 214, w, 30);
      ctx.strokeStyle = '#2a3358';
      ctx.strokeRect((VIEW_W - w) / 2, VIEW_H - 214, w, 30);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(prompt, VIEW_W / 2, VIEW_H - 194);
      ctx.textAlign = 'left';
    }
  }

  // Discovery log (right panel, bottom).
  const logX = VIEW_W - 360;
  const logY = VIEW_H - 178;
  ctx.fillStyle = 'rgba(8,10,24,0.78)';
  ctx.fillRect(logX, logY, 344, 162);
  ctx.strokeStyle = '#2a3358';
  ctx.strokeRect(logX, logY, 344, 162);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('— DISCOVERY LOG —', logX + 12, logY + 18);
  ctx.font = '11px monospace';
  const tail = world.log.slice(-7);
  tail.forEach((entry, i) => {
    ctx.fillStyle = i === tail.length - 1 ? '#e8ecff' : '#9aa3c7';
    const line = `[${fmtTime(entry.t)}] ${entry.text}`;
    ctx.fillText(line.length > 44 ? line.slice(0, 44) + '…' : line, logX + 12, logY + 38 + i * 17);
  });

  // Controls footer.
  ctx.fillStyle = '#7c86ad';
  ctx.font = '11px monospace';
  ctx.fillText('WASD / arrows thrust  •  click: set course  •  E scan  •  Q mine  •  R fuel  •  T repair  •  M sound  •  P pause', 16, VIEW_H - 14);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VEILWARD', VIEW_W / 2, 190);
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('CHART THE FAR REACH', VIEW_W / 2, 232);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '15px monospace';
  ctx.fillText('Eight uncharted worlds. One small survey ship. Bring the map home.', VIEW_W / 2, 268);
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', VIEW_W / 2, 330);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '13px monospace';
  ctx.fillText('WASD / arrows to thrust  •  click anywhere to set a course  •  E scan  •  Q mine', VIEW_W / 2, 368);
  ctx.fillText('Survey all 8 worlds, then dock at Waystation Halcyon. Mind the asteroids — and the sun.', VIEW_W / 2, 392);
  ctx.fillText('Fuel burns when you thrust. Scoop fuel near the star, or barter ore at the station.', VIEW_W / 2, 416);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(4,6,16,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (world.victory) {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 52px monospace';
    ctx.fillText('MISSION COMPLETE', VIEW_W / 2, 260);
    ctx.fillStyle = '#e8ecff';
    ctx.font = '18px monospace';
    ctx.fillText(`All eight worlds charted in ${fmtTime(world.victoryTime)}. The Far Reach is mapped.`, VIEW_W / 2, 310);
  } else {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 52px monospace';
    ctx.fillText('MISSION LOST', VIEW_W / 2, 260);
    ctx.fillStyle = '#e8ecff';
    ctx.font = '18px monospace';
    ctx.fillText('The Reach keeps its secrets — for now.', VIEW_W / 2, 310);
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`DATA ${world.data}   ORE ${world.ore}   CRYSTAL ${world.crystal}   WORLDS ${world.surveyed}/8   DISTANCE ${Math.round(world.stats.distance / 1000)}k`, VIEW_W / 2, 360);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '14px monospace';
  ctx.fillText('Press R to fly again', VIEW_W / 2, 400);
  ctx.textAlign = 'left';
}

export function drawScene(ctx, world, cam, screen) {
  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#05060f');
  bg.addColorStop(1, '#0a0d24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Background stars.
  for (const s of world.bgStars) {
    const x = s.x - cam.x * 0.35;
    const y = s.y - cam.y * 0.35;
    if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
    const tw = 0.5 + 0.5 * Math.sin(world.time * 1.5 + s.tw);
    ctx.fillStyle = `rgba(230,235,255,${0.35 + 0.6 * tw})`;
    ctx.fillRect(x, y, s.s, s.s);
  }
  // Sun-scoop ring around the star.
  const starX = world.star.x - cam.x;
  const starY = world.star.y - cam.y;
  ctx.strokeStyle = 'rgba(255,179,71,0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(starX, starY, world.star.r + SUN_SCOOP_RANGE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Star.
  const sg = ctx.createRadialGradient(starX, starY, 10, starX, starY, world.star.r * 1.6);
  sg.addColorStop(0, '#fff3c4');
  sg.addColorStop(0.35, '#ffb347');
  sg.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(starX, starY, world.star.r * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(starX, starY, world.star.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS', starX, starY + world.star.r + 22);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '12px monospace';
  ctx.fillText('scoop fuel inside the ring', starX, starY + world.star.r + 38);
  ctx.textAlign = 'left';

  // Station.
  const stX = world.station.x - cam.x;
  const stY = world.station.y - cam.y;
  ctx.strokeStyle = '#7dff9a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(stX, stY, world.station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c4a2e';
  ctx.beginPath();
  ctx.arc(stX, stY, world.station.r - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WAYSTATION HALCYON', stX, stY + world.station.r + 22);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = '12px monospace';
  ctx.fillText('dock here — refuel & repair', stX, stY + world.station.r + 38);
  ctx.textAlign = 'left';

  // Asteroids.
  ctx.fillStyle = '#8a8fa8';
  for (const a of world.asteroids) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -30 || x > VIEW_W + 30 || y < -30 || y > VIEW_H + 30) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.a);
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r * 0.8, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.4);
    ctx.lineTo(a.r * 0.2, a.r);
    ctx.lineTo(-a.r * 0.7, a.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const p of world.planets) drawPlanet(ctx, p, cam, world.time);

  // Anomalies.
  for (const a of world.anomalies) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) continue;
    ctx.strokeStyle = a.surveyed ? '#7dff9a' : '#c9a7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, a.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c9a7ff';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y + 6);
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(a.name.toUpperCase(), x, y + a.r + 20);
    ctx.fillStyle = '#9aa3c7';
    ctx.font = '12px monospace';
    ctx.fillText(a.surveyed ? '✓ LOGGED' : 'anomaly — scan it', x, y + a.r + 36);
    ctx.textAlign = 'left';
  }

  drawShip(ctx, world, cam);

  if (screen === 'title') drawTitle(ctx, world);
  if (world.over || world.victory) drawEnd(ctx, world);
  drawHUD(ctx, world, screen);
}
