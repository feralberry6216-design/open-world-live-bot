// Keyboard and mouse state, with edge-triggered key presses.
export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false };

export function initInput(canvas, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    onFirstGesture();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    mouse.y = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => { mouse.down = true; mouse.clicked = true; onFirstGesture(); e.preventDefault(); });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const r = canvas.getBoundingClientRect();
    mouse.x = ((t.clientX - r.left) / r.width) * 1280;
    mouse.y = ((t.clientY - r.top) / r.height) * 720;
    mouse.down = true; mouse.clicked = true; onFirstGesture();
  }, { passive: true });
  canvas.addEventListener('touchend', () => { mouse.down = false; });
}

export function endFrameInput() { pressed.clear(); mouse.clicked = false; }
export function moveVector() {
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const len = Math.hypot(dx, dy);
  return len ? { dx: dx / len, dy: dy / len } : { dx: 0, dy: 0 };
}
