// All drawing: pre-rendered terrain, roads, props, buildings, creatures.
import { WORLD_W, WORLD_H, ROADS, LANDMARKS, VIEW_W, VIEW_H } from './config.js';
import { biomeAt, dist, clamp, lerp } from './world.js';

const BIOME_COLORS = {
  sea: ['#2e6f9e', '#357cae'], sand: ['#ecd9a0', '#e3cd8d'], shore: ['#d9cf9a', '#cdbd84'],
  lake: ['#4fa8c9', '#5fb6d6'], snow: ['#eef4f8', '#dde9f2'], desert: ['#eac27c', '#dfae5e'],
  forest: ['#4c7a3f', '#426e37'], highland: ['#7d9a58', '#6f8c4d'], meadow: ['#79a85b', '#6c9a50'],
};

// Paint the whole island once onto an offscreen canvas (half scale, smoothed).
export function prerenderTerrain(noise) {
  const scale = 0.5;
  const c = document.createElement('canvas');
  c.width = WORLD_W * scale; c.height = WORLD_H * scale;
  const g = c.getContext('2d');
  const tile = 26;
  for (let y = 0; y < WORLD_H; y += tile) {
    for (let x = 0; x < WORLD_W; x += tile) {
      const b = biomeAt(x + tile / 2, y + tile / 2, noise);
      const n = noise(x * 2.1, y * 2.1);
      g.fillStyle = BIOME_COLORS[b][n > 0.55 ? 1 : 0];
      g.fillRect(x * scale, y * scale, tile * scale + 1, tile * scale + 1);
    }
  }
  // Dune ridges and snow sparkle.
  g.globalAlpha = 0.16; g.strokeStyle = '#fff3d0'; g.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = 980 + i * 30;
    g.beginPath(); g.moveTo(1680, y * scale * 2 * 0.5);
    for (let x = 1680; x < 2420; x += 90) g.lineTo(x * scale, (y + Math.sin(x * 0.01 + i) * 16) * scale);
    g.stroke();
  }
  g.globalAlpha = 1;
  // The Lantern Road: pale packed earth with a darker worn centre.
  for (const pass of [[44, '#cbb27e'], [34, '#dcc491'], [6, '#c4a96f']]) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0] * scale;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const road of ROADS) {
      g.beginPath();
      road.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * scale, y * scale); else g.lineTo(x * scale, y * scale); });
      g.stroke();
    }
  }
  // Village and harbor plazas.
  for (const [x, y, r] of [[560, 2080, 190], [1500, 2280, 150], [1360, 620, 180]]) {
    g.fillStyle = 'rgba(220,196,145,0.55)';
    g.beginPath(); g.ellipse(x * scale, y * scale, r * scale, r * 0.78 * scale, 0, 0, Math.PI * 2); g.fill();
  }
  // Lake island.
  g.fillStyle = '#79a85b';
  g.beginPath(); g.ellipse(1260 * scale, 1520 * scale, 62 * scale, 48 * scale, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8fbc6d';
  g.beginPath(); g.ellipse(1260 * scale, 1514 * scale, 46 * scale, 34 * scale, 0, 0, Math.PI * 2); g.fill();
  return c;
}

function shadow(g, x, y, rx) {
  g.fillStyle = 'rgba(20,35,20,0.28)';
  g.beginPath(); g.ellipse(x, y, rx, rx * 0.36, 0, 0, Math.PI * 2); g.fill();
}

export function drawProp(g, p, time) {
  const { x, y, s } = p;
  if (p.kind === 'flower') {
    const cols = ['#ff8fab', '#ffd94d', '#c39bd3', '#ffffff'];
    g.fillStyle = cols[Math.floor(p.v * 4)];
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.26) * 4, y + Math.sin(i * 1.26) * 3, 3.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#f39c12'; g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
  } else if (p.kind === 'tuft') {
    g.strokeStyle = '#5d8a44'; g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(x + i * 3, y);
      g.quadraticCurveTo(x + i * 4, y - 9 * s, x + i * 5 + Math.sin(time * 1.6 + x) * 2, y - 15 * s); g.stroke();
    }
  } else if (p.kind === 'reed') {
    g.strokeStyle = '#6d9a5b'; g.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 5, y); g.lineTo(x + i * 6, y - 26 * s); g.stroke(); }
    g.fillStyle = '#8a6a45'; g.fillRect(x - 2, y - 32 * s, 4, 10);
  } else if (p.kind === 'cactus') {
    shadow(g, x, y + 4, 16 * s);
    g.fillStyle = '#3f7d4e';
    g.beginPath(); g.roundRect(x - 7 * s, y - 46 * s, 14 * s, 48 * s, 7 * s); g.fill();
    g.beginPath(); g.roundRect(x - 20 * s, y - 34 * s, 9 * s, 22 * s, 4 * s); g.fill();
    g.beginPath(); g.roundRect(x + 11 * s, y - 28 * s, 9 * s, 18 * s, 4 * s); g.fill();
    g.fillStyle = '#ff8fab'; g.beginPath(); g.arc(x, y - 48 * s, 4.5, 0, Math.PI * 2); g.fill();
  } else if (p.kind === 'rock') {
    shadow(g, x, y + 5, 22 * s);
    g.fillStyle = '#8d9299';
    g.beginPath();
    g.moveTo(x - 22 * s, y + 6 * s); g.lineTo(x - 12 * s, y - 18 * s); g.lineTo(x + 6 * s, y - 26 * s);
    g.lineTo(x + 22 * s, y - 6 * s); g.lineTo(x + 16 * s, y + 7 * s); g.closePath(); g.fill();
    g.fillStyle = '#a7adb5';
    g.beginPath(); g.moveTo(x - 12 * s, y - 18 * s); g.lineTo(x + 6 * s, y - 26 * s); g.lineTo(x + 8 * s, y - 4 * s); g.lineTo(x - 6 * s, y - 2 * s); g.closePath(); g.fill();
  } else if (p.kind === 'pine') {
    shadow(g, x, y + 6, 24 * s);
    g.fillStyle = '#6b4a2f'; g.fillRect(x - 4 * s, y - 16 * s, 8 * s, 18 * s);
    const greens = ['#2f5d33', '#386b3c', '#44804a'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s, top = y - (30 + i * 26) * s;
      g.fillStyle = greens[i];
      g.beginPath(); g.moveTo(x - w / 2, top + 30 * s); g.lineTo(x, top - 22 * s); g.lineTo(x + w / 2, top + 30 * s); g.closePath(); g.fill();
    }
    if (y < 820) { // snow only settles on the northern pines
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.beginPath(); g.moveTo(x - 7 * s, y - 96 * s); g.lineTo(x, y - 112 * s); g.lineTo(x + 7 * s, y - 96 * s); g.closePath(); g.fill();
    }
  } else if (p.kind === 'oak') {
    shadow(g, x, y + 6, 28 * s);
    g.fillStyle = '#7a5636'; g.fillRect(x - 5 * s, y - 26 * s, 10 * s, 28 * s);
    const blobs = [[0, -58, 34], [-26, -42, 24], [26, -44, 25], [0, -38, 28]];
    for (const [bx, by, r] of blobs) {
      g.fillStyle = '#4e7d3a';
      g.beginPath(); g.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5f9448';
      g.beginPath(); g.arc(x + (bx - 7) * s, y + (by - 8) * s, r * 0.62 * s, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#e74c3c';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.sin(p.v * 20 + i * 2.4) * 26 * s, y - (40 + (i * 13) % 30) * s, 3, 0, Math.PI * 2); g.fill(); }
  }
}

export function drawHouse(g, h, time, isNight) {
  const x = h.x - h.w / 2, y = h.y - h.h / 2;
  shadow(g, h.x, h.y + h.h / 2 + 4, h.w * 0.62);
  g.fillStyle = h.wall; g.fillRect(x, y + 16, h.w, h.h - 16);
  g.strokeStyle = 'rgba(120,90,60,0.5)'; g.lineWidth = 2; g.strokeRect(x, y + 16, h.w, h.h - 16);
  // Roof with ridge and shingles.
  g.fillStyle = h.roof;
  g.beginPath(); g.moveTo(x - 10, y + 22); g.lineTo(h.x, y - 30); g.lineTo(x + h.w + 10, y + 22); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 4; i++) {
    const t = i / 4;
    g.beginPath(); g.moveTo(lerp(x - 10, h.x, t), lerp(y + 22, y - 30, t));
    g.lineTo(lerp(x + h.w + 10, h.x, t), lerp(y + 22, y - 30, t)); g.stroke();
  }
  g.fillStyle = '#8a6a45'; g.fillRect(h.x + h.w * 0.24, y - 26, 13, 24); // chimney
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) {
    const yy = y - 34 - i * 13 - (time * 9 + h.x) % 13;
    g.beginPath(); g.arc(h.x + h.w * 0.24 + 7 + Math.sin(time + i) * 3, yy, 5 + i * 2.4, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#6b4a2f'; g.fillRect(h.x - 11, y + h.h - 38, 22, 38); // door
  g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(h.x + 6, y + h.h - 19, 2.6, 0, Math.PI * 2); g.fill();
  for (const wx of [x + 14, x + h.w - 30]) {
    g.fillStyle = isNight ? '#ffd94d' : '#a8d4e6';
    g.fillRect(wx, y + 34, 16, 16);
    g.strokeStyle = '#6b4a2f'; g.strokeRect(wx, y + 34, 16, 16);
  }
  g.fillStyle = 'rgba(255,248,225,0.92)';
  g.font = 'bold 12px Georgia'; g.textAlign = 'center';
  g.fillText(h.label, h.x, y + h.h + 17);
}

export function drawWindmill(g, x, y, time) {
  shadow(g, x, y + 66, 46);
  g.fillStyle = '#e8dcc4';
  g.beginPath(); g.moveTo(x - 34, y + 66); g.lineTo(x - 20, y - 66); g.lineTo(x + 20, y - 66); g.lineTo(x + 34, y + 66); g.closePath(); g.fill();
  g.fillStyle = '#b3543f';
  g.beginPath(); g.moveTo(x - 28, y - 62); g.lineTo(x, y - 104); g.lineTo(x + 28, y - 62); g.closePath(); g.fill();
  g.fillStyle = '#6b4a2f'; g.fillRect(x - 10, y + 28, 20, 38);
  g.fillStyle = '#ffd94d'; g.fillRect(x - 8, y - 34, 16, 16);
  const a = time * 0.55;
  g.save(); g.translate(x, y - 72); g.rotate(a);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = '#f5ecd7';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(13, -16); g.lineTo(11, -86); g.lineTo(-3, -86); g.closePath(); g.fill();
    g.strokeStyle = '#8a6a45'; g.stroke();
  }
  g.restore();
  g.fillStyle = '#6b4a2f'; g.beginPath(); g.arc(x, y - 72, 8, 0, Math.PI * 2); g.fill();
}

export function drawLighthouse(g, x, y, time, lit) {
  shadow(g, x, y + 58, 44);
  for (let i = 0; i < 5; i++) {
    const wTop = 30 - i * 2.4, wBot = 33 - i * 2.4, yy = y + 56 - i * 30;
    g.fillStyle = i % 2 ? '#f2ede2' : '#c0392b';
    g.beginPath(); g.moveTo(x - wBot, yy); g.lineTo(x - wTop, yy - 30); g.lineTo(x + wTop, yy - 30); g.lineTo(x + wBot, yy); g.closePath(); g.fill();
  }
  g.fillStyle = '#2e4053'; g.fillRect(x - 20, y - 118, 40, 26);
  g.fillStyle = lit ? '#ffe27a' : '#a8c8d8';
  g.fillRect(x - 13, y - 113, 26, 16);
  g.fillStyle = '#2e4053';
  g.beginPath(); g.moveTo(x - 24, y - 118); g.lineTo(x, y - 146); g.lineTo(x + 24, y - 118); g.closePath(); g.fill();
  if (lit) {
    const sweep = Math.sin(time * 0.7) * 0.8;
    const grad = g.createRadialGradient(x, y - 105, 8, x, y - 105, 330);
    grad.addColorStop(0, 'rgba(255,226,122,0.5)'); grad.addColorStop(1, 'rgba(255,226,122,0)');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(x, y - 105);
    g.arc(x, y - 105, 330, sweep - 0.24, sweep + 0.24); g.closePath(); g.fill();
  }
}

export function drawBeacon(g, b, time) {
  shadow(g, b.x, b.y + 8, 30);
  g.fillStyle = '#7f8c8d';
  g.beginPath(); g.moveTo(b.x - 22, b.y + 8); g.lineTo(b.x - 10, b.y - 44); g.lineTo(b.x + 10, b.y - 44); g.lineTo(b.x + 22, b.y + 8); g.closePath(); g.fill();
  g.fillStyle = '#5d6d7e'; g.fillRect(b.x - 17, b.y - 56, 34, 13);
  if (b.lit) {
    const fl = 1 + Math.sin(time * 9 + b.flame) * 0.16;
    const grad = g.createRadialGradient(b.x, b.y - 72, 4, b.x, b.y - 72, 120);
    grad.addColorStop(0, 'rgba(255,210,90,0.75)'); grad.addColorStop(1, 'rgba(255,150,40,0)');
    g.fillStyle = grad; g.beginPath(); g.arc(b.x, b.y - 72, 120, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff9f2e';
    g.beginPath(); g.moveTo(b.x - 13, b.y - 54); g.quadraticCurveTo(b.x, b.y - 104 * fl, b.x + 13, b.y - 54); g.closePath(); g.fill();
    g.fillStyle = '#ffe27a';
    g.beginPath(); g.moveTo(b.x - 7, b.y - 54); g.quadraticCurveTo(b.x, b.y - 86 * fl, b.x + 7, b.y - 54); g.closePath(); g.fill();
  } else {
    g.fillStyle = '#4a4a4a';
    g.beginPath(); g.moveTo(b.x - 11, b.y - 54); g.lineTo(b.x, b.y - 74); g.lineTo(b.x + 11, b.y - 54); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'bold 15px Georgia'; g.textAlign = 'center';
    g.fillText('✧', b.x, b.y - 86 + Math.sin(time * 2.4) * 4);
  }
}

export function drawPerson(g, x, y, opts) {
  const { face, color, bob, walking, skin = '#f0c8a0', hat = null, scale = 1 } = opts;
  shadow(g, x, y + 3, 15 * scale);
  const lift = walking ? Math.abs(Math.sin(bob)) * 3 : Math.sin(bob) * 1.2;
  const legSwing = walking ? Math.sin(bob) * 8 : 0;
  g.save(); g.translate(x, y - lift); g.scale(face * scale, scale);
  g.strokeStyle = '#4a3b2c'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -16); g.lineTo(legSwing, 0); g.stroke();
  g.beginPath(); g.moveTo(0, -16); g.lineTo(-legSwing, 0); g.stroke();
  g.fillStyle = color;
  g.beginPath(); g.roundRect(-10, -42, 20, 30, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(-10, -20, 20, 4);
  g.strokeStyle = color; g.lineWidth = 6;
  g.beginPath(); g.moveTo(6, -36); g.lineTo(13, -20 + (walking ? -legSwing * 0.6 : 0)); g.stroke();
  g.beginPath(); g.moveTo(-6, -36); g.lineTo(-13, -20 + (walking ? legSwing * 0.6 : 0)); g.stroke();
  g.fillStyle = skin; g.beginPath(); g.arc(0, -52, 10.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a2c20';
  g.beginPath(); g.arc(3.4, -53, 1.8, 0, Math.PI * 2); g.fill();
  if (hat === 'hood') {
    g.fillStyle = color;
    g.beginPath(); g.arc(-1, -55, 13, Math.PI * 0.85, Math.PI * 2.05); g.lineTo(9, -44); g.lineTo(-12, -44); g.closePath(); g.fill();
  } else if (hat === 'wide') {
    g.fillStyle = '#d9b96a';
    g.beginPath(); g.ellipse(0, -59, 17, 4.6, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(0, -59, 9.5, Math.PI, 0); g.fill();
  } else {
    g.fillStyle = '#5b4632';
    g.beginPath(); g.arc(-1, -56, 10.5, Math.PI * 0.95, Math.PI * 2.02); g.closePath(); g.fill();
  }
  g.restore();
}

export function drawHorse(g, horse, time, rider) {
  const { x, y, face } = horse;
  shadow(g, x, y + 6, 42);
  const gallop = Math.sin(horse.walkPhase);
  g.save(); g.translate(x, y); g.scale(face, 1);
  g.strokeStyle = '#6e4a2f'; g.lineWidth = 7; g.lineCap = 'round';
  for (const [lx, ph] of [[-26, 0], [-18, Math.PI], [24, Math.PI], [32, 0]]) {
    g.beginPath(); g.moveTo(lx, -26);
    g.lineTo(lx + Math.sin(horse.walkPhase + ph) * 13, -2 + Math.max(0, Math.cos(horse.walkPhase + ph)) * -6);
    g.stroke();
  }
  g.fillStyle = '#8a5a36';
  g.beginPath(); g.ellipse(0, -38, 42, 19, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7a4e2e';
  g.beginPath(); g.moveTo(30, -48); g.lineTo(56, -72); g.lineTo(70, -64); g.lineTo(48, -38); g.closePath(); g.fill();
  g.fillStyle = '#8a5a36';
  g.beginPath(); g.ellipse(64, -66, 15, 9, 0.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(52, -78); g.lineTo(56, -90); g.lineTo(62, -78); g.closePath(); g.fill();
  g.fillStyle = '#3a2c20'; g.beginPath(); g.arc(62, -69, 2.4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4a3220'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(34, -56); g.quadraticCurveTo(46, -76, 54, -80); g.stroke();
  g.beginPath(); g.moveTo(-40, -46); g.quadraticCurveTo(-56, -26 + gallop * 5, -52, -6); g.stroke();
  g.fillStyle = '#b3543f'; g.beginPath(); g.roundRect(-17, -58, 34, 15, 5); g.fill();
  g.fillStyle = '#8e3b2c'; g.fillRect(-17, -47, 34, 4);
  g.restore();
  if (rider) drawPerson(g, x, y - 46, { face, color: '#2e6f6a', bob: horse.walkPhase, walking: false, hat: 'hood', scale: 1.02 });
}

export function drawWolf(g, w, time) {
  shadow(g, w.x, w.y + 4, 26);
  g.save(); g.translate(w.x, w.y); g.scale(w.face, 1);
  const run = Math.sin(w.phase);
  g.strokeStyle = '#3d4451'; g.lineWidth = 5; g.lineCap = 'round';
  for (const [lx, ph] of [[-15, 0], [-9, Math.PI], [13, Math.PI], [19, 0]]) {
    g.beginPath(); g.moveTo(lx, -14); g.lineTo(lx + Math.sin(w.phase + ph) * 8, 0); g.stroke();
  }
  g.fillStyle = w.flash > 0.4 ? '#e8e8e8' : '#4a5262';
  g.beginPath(); g.ellipse(0, -22, 27, 13, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(27, -30, 12, 9, 0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = w.flash > 0.4 ? '#ddd' : '#3d4451';
  g.beginPath(); g.moveTo(19, -38); g.lineTo(23, -50); g.lineTo(28, -38); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(29, -38); g.lineTo(34, -49); g.lineTo(37, -37); g.closePath(); g.fill();
  g.strokeStyle = '#2e5d33'; g.lineWidth = 3.4; // thorn vines on its back
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.moveTo(-16 + i * 10, -32);
    g.quadraticCurveTo(-12 + i * 10, -46 - Math.abs(run) * 3, -6 + i * 10, -36); g.stroke();
  }
  g.fillStyle = '#ff5252'; g.beginPath(); g.arc(30, -32, 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(36, -26); g.lineTo(39, -20); g.lineTo(33, -22); g.closePath(); g.fill();
  g.strokeStyle = '#3d4451'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-25, -26); g.quadraticCurveTo(-40, -20 + run * 4, -42, -8); g.stroke();
  g.restore();
  if (w.hp < w.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(w.x - 24, w.y - 62, 48, 6);
    g.fillStyle = '#e74c3c'; g.fillRect(w.x - 23, w.y - 61, 46 * clamp(w.hp / w.maxHp, 0, 1), 4);
  }
}

export function drawWarden(g, w, time) {
  if (w.dead) return;
  shadow(g, w.x, w.y + 8, 52);
  g.save(); g.translate(w.x, w.y + Math.sin(w.phase) * 3); g.scale(w.face, 1);
  const body = w.flash > 0.4 ? '#d8c8e8' : '#3c2a4d';
  g.fillStyle = body;
  g.beginPath(); g.moveTo(-34, 4); g.quadraticCurveTo(-42, -86, 0, -104);
  g.quadraticCurveTo(42, -86, 34, 4); g.quadraticCurveTo(0, -14, -34, 4); g.closePath(); g.fill();
  g.strokeStyle = '#2e5d33'; g.lineWidth = 6; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * 26, -72);
    g.quadraticCurveTo(s * 62, -52 + Math.sin(w.phase + s) * 9, s * 56, -12); g.stroke();
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(s * (40 + i * 8), -46 + i * 12);
      g.lineTo(s * (54 + i * 8), -56 + i * 12); g.stroke();
    }
  }
  g.fillStyle = '#e8dcc4'; g.beginPath(); g.ellipse(0, -96, 19, 23, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#5b4632'; g.lineWidth = 5;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * 12, -112);
    g.quadraticCurveTo(s * 38, -140, s * 30, -160); g.stroke();
    g.beginPath(); g.moveTo(s * 26, -132); g.lineTo(s * 44, -146); g.stroke();
  }
  const glow = w.state === 'dormant' ? 0.35 : 1;
  g.fillStyle = `rgba(255,82,82,${glow})`;
  g.beginPath(); g.arc(-7, -99, 3.6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(8, -99, 3.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#9b59b6';
  g.beginPath(); g.arc(0, -62, 9 + Math.sin(time * 3.4) * 2, 0, Math.PI * 2); g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,248,225,0.95)'; g.font = 'bold 15px Georgia'; g.textAlign = 'center';
  g.fillText(w.state === 'dormant' ? 'The Thorn Warden (dormant)' : 'THE THORN WARDEN', w.x, w.y - 172);
  if (w.state === 'fight') {
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(w.x - 70, w.y - 164, 140, 9);
    g.fillStyle = '#9b59b6'; g.fillRect(w.x - 69, w.y - 163, 138 * clamp(w.hp / w.maxHp, 0, 1), 7);
  }
}

export function drawShard(g, s, time) {
  if (s.taken) return;
  const bobY = Math.sin(time * 2.6 + s.phase) * 6;
  const grad = g.createRadialGradient(s.x, s.y - 26 + bobY, 2, s.x, s.y - 26 + bobY, 46);
  grad.addColorStop(0, 'rgba(255,226,122,0.8)'); grad.addColorStop(1, 'rgba(255,180,60,0)');
  g.fillStyle = grad; g.beginPath(); g.arc(s.x, s.y - 26 + bobY, 46, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(s.x, s.y - 26 + bobY); g.rotate(Math.sin(time * 1.8 + s.phase) * 0.35);
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.moveTo(0, -19); g.lineTo(11, 0); g.lineTo(0, 19); g.lineTo(-11, 0); g.closePath(); g.fill();
  g.fillStyle = '#fff3b0';
  g.beginPath(); g.moveTo(0, -19); g.lineTo(11, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  g.restore();
  shadow(g, s.x, s.y + 4, 13);
}

export function drawChest(g, c) {
  shadow(g, c.x, c.y + 5, 24);
  g.fillStyle = '#7a5230'; g.fillRect(c.x - 24, c.y - 18, 48, 24);
  g.fillStyle = c.opened ? '#5d3f24' : '#8a6238';
  if (c.opened) { g.save(); g.translate(c.x - 24, c.y - 18); g.rotate(-0.7); g.fillRect(0, -12, 48, 12); g.restore(); }
  else { g.beginPath(); g.arc(c.x, c.y - 18, 24, Math.PI, 0); g.fill(); }
  g.fillStyle = '#d9a441'; g.fillRect(c.x - 4, c.y - 22, 8, 13);
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.strokeRect(c.x - 24, c.y - 18, 48, 24);
}

// Daylight factor 0 (midnight) .. 1 (noon) from the cycle phase.
export function daylight(phase) {
  return clamp(Math.sin(phase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5, 0, 1);
}

export function drawSkyTint(g, state) {
  const d = daylight(state.dayPhase);
  if (d < 0.98) {
    const a = (1 - d) * 0.52;
    g.fillStyle = `rgba(16,24,64,${a.toFixed(3)})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    // Dawn/dusk warmth near the horizon of the cycle.
    const warm = Math.max(0, 1 - Math.abs(d - 0.45) * 3.2) * 0.16;
    if (warm > 0.01) { g.fillStyle = `rgba(255,140,60,${warm.toFixed(3)})`; g.fillRect(0, 0, VIEW_W, VIEW_H); }
  }
  return d;
}

export function drawLanternGlow(g, state, cam) {
  const d = daylight(state.dayPhase);
  if (d > 0.55) return;
  const p = state.player;
  const sx = p.x - cam.x, sy = p.y - 34 - cam.y;
  const grad = g.createRadialGradient(sx, sy, 10, sx, sy, 250);
  grad.addColorStop(0, `rgba(255,205,100,${0.34 * (1 - d)})`);
  grad.addColorStop(1, 'rgba(255,180,60,0)');
  g.fillStyle = grad; g.fillRect(sx - 250, sy - 250, 500, 500);
}

export function drawWeather(g, state) {
  if (state.weather === 'rain') {
    g.strokeStyle = 'rgba(190,220,255,0.55)'; g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 173 + state.time * 420) % (VIEW_W + 60) - 30;
      const y = (i * 271 + state.time * 760) % VIEW_H;
      g.moveTo(x, y); g.lineTo(x - 5, y + 17);
    }
    g.stroke();
    g.fillStyle = 'rgba(70,90,110,0.13)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (state.weather === 'petals') {
    g.fillStyle = 'rgba(255,200,220,0.8)';
    for (let i = 0; i < 46; i++) {
      const x = (i * 211 + state.time * 46 + Math.sin(state.time + i) * 26) % VIEW_W;
      const y = (i * 149 + state.time * 30) % VIEW_H;
      g.beginPath(); g.ellipse(x, y, 4.4, 2.6, i, 0, Math.PI * 2); g.fill();
    }
  }
}

export function landmarkNear(state) {
  let best = null, bd = 340;
  for (const l of LANDMARKS) {
    const d = dist(state.player.x, state.player.y, l.x, l.y);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}
