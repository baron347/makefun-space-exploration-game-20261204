// VEILWARD — tiny WebAudio bleeps. No audio files, no network.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur);
}

export function isMuted() { return muted; }
export function setMuted(m) { muted = m; }

export const sfx = {
  scan() { tone(880, 0.35, 'sine', 0.09, 1320); },
  mine() { tone(220, 0.18, 'square', 0.06, 160); tone(330, 0.14, 'square', 0.05, 240); },
  dock() { tone(523, 0.2, 'sine', 0.09); setTimeout(() => tone(784, 0.25, 'sine', 0.09), 120); },
  refuel() { tone(440, 0.12, 'triangle', 0.08, 660); },
  repair() { tone(392, 0.15, 'triangle', 0.08, 523); },
  hit() { tone(140, 0.25, 'sawtooth', 0.12, 60); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.1), i * 140)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.07), i * 180)); },
  discover() { tone(1046, 0.2, 'sine', 0.08, 1568); },
  denied() { tone(180, 0.12, 'square', 0.05); },
  flare() { tone(1200, 0.5, 'sawtooth', 0.04, 300); },
};
