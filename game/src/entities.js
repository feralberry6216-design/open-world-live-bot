// Player, horse, villagers, thorn wolves and the Warden: state and behaviour.
import { NPC_DEFS, SHARD_SPOTS, CHEST_SPOTS, BEACONS } from './config.js';
import { dist, clamp, collides, makeRng } from './world.js';
import { sfx } from './audio.js';

export function createPlayer() {
  return {
    x: 560, y: 2070, vx: 0, vy: 0, face: 1, angle: Math.PI / 2,
    hp: 100, maxHp: 100, stamina: 100, level: 1, xp: 0, coins: 12,
    potions: 2, shards: 0, mounted: false, swing: 0, hurtT: 0,
    walkPhase: 0, stepT: 0, waypoint: null, dead: false,
  };
}

export function createHorse() {
  return { x: 610, y: 1960, face: -1, walkPhase: 0, name: 'Bramble' };
}

export function createNpcs() {
  return NPC_DEFS.map((d, i) => ({
    ...d, hx: d.x, hy: d.y, phase: i * 1.7, face: i % 2 ? -1 : 1, line: 0, bob: Math.random() * 6,
  }));
}

export function createWolves() {
  const rng = makeRng(777);
  const dens = [[660, 820], [820, 700], [1500, 900], [1900, 1100], [1150, 1150], [2050, 700], [900, 1500], [1750, 1750]];
  const wolves = [];
  for (const [dx, dy] of dens) {
    const n = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      wolves.push({
        x: dx + (rng() - 0.5) * 220, y: dy + (rng() - 0.5) * 220,
        hx: dx, hy: dy, hp: 34, maxHp: 34, face: 1, phase: rng() * 6,
        state: 'prowl', atkT: 0, flash: 0, dead: false, respawn: 0,
      });
    }
  }
  return wolves;
}

export function createWarden() {
  return { x: 1360, y: 600, hx: 1360, hy: 600, hp: 220, maxHp: 220, face: 1, phase: 0, state: 'dormant', atkT: 0, flash: 0, dead: false, chargeT: 0 };
}

export function createPickups() {
  return {
    shards: SHARD_SPOTS.map(([x, y], i) => ({ x, y, taken: false, phase: i * 0.9 })),
    chests: CHEST_SPOTS.map(([x, y]) => ({ x, y, opened: false })),
    beacons: BEACONS.map((b) => ({ ...b, lit: false, flame: Math.random() * 6 })),
  };
}

export function gainXp(state, amount) {
  const p = state.player;
  p.xp += amount;
  const need = p.level * 60;
  if (p.xp >= need) {
    p.xp -= need; p.level++; p.maxHp += 12; p.hp = p.maxHp;
    state.toast = `Level ${p.level}! Max health rose.`;
    state.toastT = 3.5;
    burst(state, p.x, p.y - 20, '#ffe27a', 26);
    sfx.beacon();
  }
}

export function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 130;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.7 + Math.random() * 0.6, color, r: 2 + Math.random() * 3 });
  }
}

export function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

export function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#fff', life: 1.4 });
}

// Villagers amble around their home spot and face the player when near.
export function updateNpcs(state, dt) {
  const p = state.player;
  for (const npc of state.npcs) {
    npc.phase += dt * 0.35;
    const tx = npc.hx + Math.cos(npc.phase) * 46;
    const ty = npc.hy + Math.sin(npc.phase * 1.3) * 30;
    const d = dist(p.x, p.y, npc.x, npc.y);
    if (d > 90) {
      npc.face = tx >= npc.x ? 1 : -1;
      npc.x += clamp(tx - npc.x, -26 * dt, 26 * dt);
      npc.y += clamp(ty - npc.y, -26 * dt, 26 * dt);
      npc.walking = true;
    } else {
      npc.face = p.x >= npc.x ? 1 : -1;
      npc.walking = false;
    }
    npc.bob += dt * (npc.walking ? 9 : 2);
  }
}

function hurtPlayer(state, dmg, fromX, fromY) {
  const p = state.player;
  if (p.hurtT > 0 || p.dead || state.mode !== 'play') return;
  p.hp -= dmg; p.hurtT = 0.7;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.vx += Math.cos(a) * 190; p.vy += Math.sin(a) * 190;
  burst(state, p.x, p.y - 16, '#ff7a6b', 10);
  floater(state, p.x, p.y - 52, `-${dmg}`, '#ff9a8a');
  sfx.hurt();
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; state.mode = 'dead';
    state.deathText = 'The thorns claim another traveller… but the road remembers you.';
  }
}

// Thorn wolves prowl, chase, and lunge; they respawn at their den.
export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.dead) {
      w.respawn -= dt;
      if (w.respawn <= 0) { w.dead = false; w.hp = w.maxHp; w.x = w.hx; w.y = w.hy; }
      continue;
    }
    w.flash = Math.max(0, w.flash - dt * 6);
    w.phase += dt * 7;
    const d = dist(p.x, p.y, w.x, w.y);
    let tx, ty, speed;
    if (d < 300 && state.mode === 'play') { tx = p.x; ty = p.y; speed = d < 120 ? 168 : 128; w.state = 'chase'; }
    else {
      const t = state.time * 0.22 + w.hx;
      tx = w.hx + Math.cos(t) * 90; ty = w.hy + Math.sin(t * 1.4) * 70; speed = 44; w.state = 'prowl';
    }
    if (d > 34 || w.state === 'prowl') {
      const a = Math.atan2(ty - w.y, tx - w.x);
      const nx = w.x + Math.cos(a) * speed * dt;
      const ny = w.y + Math.sin(a) * speed * dt;
      if (!collides(nx, w.y, 10, state.world)) w.x = nx;
      if (!collides(w.x, ny, 10, state.world)) w.y = ny;
      w.face = Math.cos(a) >= 0 ? 1 : -1;
    }
    w.atkT -= dt;
    if (d < 46 && w.atkT <= 0) { w.atkT = 1.1; hurtPlayer(state, 9, w.x, w.y); }
  }
}

// The Thorn Warden: dormant until the beacons burn, then charges and slams.
export function updateWarden(state, dt) {
  const w = state.warden, p = state.player;
  if (w.dead) return;
  w.flash = Math.max(0, w.flash - dt * 6);
  w.phase += dt * 4;
  if (state.quest < 3) { w.state = 'dormant'; return; }
  const d = dist(p.x, p.y, w.x, w.y);
  if (d > 560) { w.state = 'waiting'; return; }
  w.state = 'fight';
  w.chargeT -= dt; w.atkT -= dt;
  const a = Math.atan2(p.y - w.y, p.x - w.x);
  w.face = Math.cos(a) >= 0 ? 1 : -1;
  const speed = w.chargeT > 0 ? 235 : 92;
  if (d > 58) {
    w.x += Math.cos(a) * speed * dt;
    w.y += Math.sin(a) * speed * dt;
  }
  if (w.chargeT < -2.6 && d > 150 && d < 420) w.chargeT = 0.65;
  if (d < 74 && w.atkT <= 0) {
    w.atkT = 1.5;
    hurtPlayer(state, 18, w.x, w.y);
    burst(state, w.x, w.y, '#9b59b6', 16);
    state.shake = Math.max(state.shake, 7);
  }
}

// Sword arc: everything hostile within reach and facing takes the hit.
export function swingSword(state) {
  const p = state.player;
  p.swing = 0.24;
  sfx.swing();
  const reach = 86;
  const hitOne = (foe, dmg) => {
    foe.hp -= dmg; foe.flash = 1;
    const a = Math.atan2(foe.y - p.y, foe.x - p.x);
    foe.x += Math.cos(a) * 26; foe.y += Math.sin(a) * 26;
    burst(state, foe.x, foe.y - 14, '#ffd27f', 8);
    floater(state, foe.x, foe.y - 44, `${dmg}`, '#ffe9a8');
    sfx.hit();
  };
  for (const w of state.wolves) {
    if (w.dead) continue;
    if (dist(p.x, p.y, w.x, w.y) < reach) {
      hitOne(w, 17 + p.level * 2);
      if (w.hp <= 0) {
        w.dead = true; w.respawn = 45;
        p.coins += 6; state.kills++;
        floater(state, w.x, w.y - 60, '+6 coins', '#ffd94d');
        burst(state, w.x, w.y - 10, '#b8e986', 18);
        gainXp(state, 22);
        sfx.coin();
      }
    }
  }
  const w = state.warden;
  if (!w.dead && state.quest >= 3 && dist(p.x, p.y, w.x, w.y) < reach + 26) {
    hitOne(w, 15 + p.level * 2);
    if (w.hp <= 0) {
      w.dead = true; state.kills++;
      burst(state, w.x, w.y - 30, '#ffe27a', 60);
      burst(state, w.x, w.y - 30, '#9b59b6', 40);
      gainXp(state, 160);
      state.quest = 4;
      state.mode = 'win';
      state.winTime = state.time;
      sfx.win();
    }
  }
}
