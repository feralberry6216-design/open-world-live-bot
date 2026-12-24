// Tiny WebAudio synth: footsteps, chimes, sword whooshes and a soft lute loop.
let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(90 + Math.random() * 40, 0.07, 'triangle', 0.025); },
  swing() { tone(720, 0.14, 'sawtooth', 0.03, 180); },
  hit() { tone(160, 0.16, 'square', 0.06, 70); },
  hurt() { tone(220, 0.22, 'square', 0.07, 110); },
  shard() { tone(880, 0.3, 'sine', 0.08); setTimeout(() => tone(1318, 0.4, 'sine', 0.07), 90); },
  coin() { tone(1174, 0.12, 'sine', 0.06); setTimeout(() => tone(1568, 0.2, 'sine', 0.05), 70); },
  beacon() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'sine', 0.08), i * 130)); },
  talk() { tone(520, 0.09, 'triangle', 0.045, 640); },
  potion() { tone(440, 0.25, 'sine', 0.06, 880); },
  mount() { tone(330, 0.18, 'triangle', 0.06, 494); },
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'triangle', 0.09), i * 170)); },
};

// Gentle plucked arpeggio that follows the time of day.
const SCALE_DAY = [261.6, 293.7, 329.6, 392, 440, 523.3];
const SCALE_NIGHT = [220, 261.6, 329.6, 349.2, 440];
let noteTimer = 0;
export function updateMusic(dt, isNight) {
  if (!ctx || muted) return;
  noteTimer -= dt;
  if (noteTimer > 0) return;
  noteTimer = 0.55 + Math.random() * 0.7;
  const scale = isNight ? SCALE_NIGHT : SCALE_DAY;
  const f = scale[Math.floor(Math.random() * scale.length)];
  tone(f, 1.1, 'triangle', 0.028);
  if (Math.random() < 0.3) tone(f / 2, 1.6, 'sine', 0.02);
}
