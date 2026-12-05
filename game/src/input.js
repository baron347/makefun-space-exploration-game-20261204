// VEILWARD — keyboard + mouse input. Keys queue discrete actions; the held
// key set yields a thrust vector; clicks set a nav target in world space.
export function createInput() {
  return {
    keys: new Set(),
    actions: [],
    navTarget: null,
    mouse: { x: 0, y: 0 },
  };
}

export function moveVector(input) {
  let x = 0;
  let y = 0;
  const k = input.keys;
  if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) y -= 1;
  if (k.has('ArrowDown') || k.has('KeyS')) y += 1;
  return { x, y };
}

export function drainActions(input) {
  const out = input.actions;
  input.actions = [];
  return out;
}

export function attachInput(input, canvas, hooks) {
  const KEY_ACTIONS = {
    KeyE: 'scan',
    KeyQ: 'mine',
    KeyR: 'refuel',
    KeyT: 'repair',
    Escape: 'cancel',
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code);
    const act = KEY_ACTIONS[e.code];
    if (act) input.actions.push({ type: act });
    if (e.code === 'KeyM' && hooks.onMute) hooks.onMute();
    if (e.code === 'KeyP' && hooks.onPause) hooks.onPause();
    if (e.code === 'Enter' && hooks.onStart) hooks.onStart();
    if (e.code === 'KeyR' && hooks.onRestart) hooks.onRestart();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (hooks.onClick) hooks.onClick(x, y);
  });
}
