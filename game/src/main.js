// Emberfall Vale — game state, main loop, interactions and screenshot staging.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, LANDMARKS } from './config.js';
import { makeNoise, scatterWorld, buildStructures, collides, dist, clamp } from './world.js';
import {
  createPlayer, createHorse, createNpcs, createWolves, createWarden, createPickups,
  updateNpcs, updateWolves, updateWarden, updateParticles, swingSword, burst, floater, gainXp,
} from './entities.js';
import {
  prerenderTerrain, drawProp, drawHouse, drawWindmill, drawLighthouse, drawBeacon,
  drawPerson, drawHorse, drawWolf, drawWarden, drawShard, drawChest,
  drawSkyTint, drawLanternGlow, drawWeather, daylight, landmarkNear,
} from './render.js';
import { drawHud, drawMinimap, drawFullMap, drawDialogue, drawTitle, drawEndScreen, drawPause } from './ui.js';
import { initInput, endFrameInput, moveVector, keys, pressed, mouse } from './input.js';
import { initAudio, sfx, updateMusic, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function createState() {
  const noise = makeNoise(4242, 26);
  const { houses, pillars } = buildStructures();
  return {
    mode: 'title', time: 0, dayPhase: 0.52, weather: 'clear', weatherT: 26,
    quest: 0, kills: 0, shake: 0, toast: '', toastT: 0, dialogue: null,
    placeName: '', placeT: 0, lastPlace: '', deathText: '', winTime: 0,
    player: createPlayer(), horse: createHorse(), npcs: createNpcs(),
    wolves: createWolves(), warden: createWarden(), pickups: createPickups(),
    particles: [], floaters: [],
    world: { noise, houses, pillars, props: scatterWorld(noise) },
    terrain: null, cam: { x: 0, y: 0 },
  };
}

let state = createState();
state.terrain = prerenderTerrain(state.world.noise);

function resetGame() {
  const terrain = state.terrain;
  state = createState();
  state.terrain = terrain;
  state.mode = 'play';
}

function say(text, secs = 3.2) { state.toast = text; state.toastT = secs; }

// Deterministic staging so screenshots show real gameplay moments.
function stageShot(name) {
  const p = state.player;
  state.mode = 'play';
  if (name === 'cover') {
    p.x = 868; p.y = 1968; p.face = 1; p.shards = 2; p.coins = 34; p.level = 2; p.mounted = true;
    state.horse.x = p.x; state.horse.y = p.y; state.horse.face = 1;
    state.quest = 1; state.dayPhase = 0.55; state.weather = 'petals';
    state.placeName = 'Windmill Hill';
  } else if (name === 'forest') {
    p.x = 700; p.y = 940; p.face = 1; p.shards = 4; p.level = 3; p.hp = 82;
    state.horse.x = 632; state.horse.y = 986;
    state.quest = 1; state.dayPhase = 0.62; state.weather = 'rain';
    state.placeName = 'Pinewood Deep';
    state.wolves[0].x = 812; state.wolves[0].y = 918;
    state.wolves[1].x = 852; state.wolves[1].y = 972;
    p.swing = 0.16;
  } else if (name === 'map') {
    p.x = 1760; p.y = 1400; p.face = 1; p.shards = 5; p.level = 3; p.mounted = true;
    state.horse.x = p.x; state.horse.y = p.y;
    state.quest = 2; state.dayPhase = 0.58;
    state.pickups.beacons[0].lit = true;
    state.mode = 'map';
  } else if (name === 'night') {
    p.x = 2180; p.y = 2160; p.face = 1; p.shards = 7; p.level = 4;
    state.horse.x = 2118; state.horse.y = 2206;
    state.quest = 2; state.dayPhase = 0.92;
    state.pickups.beacons[2].lit = true;
    state.pickups.beacons[0].lit = true;
    state.placeName = 'Lantern Lighthouse';
  }
  updateCamera(1);
}

function updateCamera(snap = 0) {
  const p = state.player;
  const tx = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const ty = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  if (snap) { state.cam.x = tx; state.cam.y = ty; }
  else {
    state.cam.x += (tx - state.cam.x) * 0.09;
    state.cam.y += (ty - state.cam.y) * 0.09;
  }
}

function nearestInteract() {
  const p = state.player;
  let best = null, bd = 96;
  for (const npc of state.npcs) {
    const d = dist(p.x, p.y, npc.x, npc.y);
    if (d < bd) { bd = d; best = { kind: 'npc', npc, label: `E — Talk to ${npc.name}` }; }
  }
  for (const b of state.pickups.beacons) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < 110 && !b.lit) { bd = d; best = { kind: 'beacon', beacon: b, label: `E — Kindle the ${b.name}` }; }
  }
  for (const c of state.pickups.chests) {
    const d = dist(p.x, p.y, c.x, c.y);
    if (d < bd && !c.opened) { bd = d; best = { kind: 'chest', chest: c, label: 'E — Open the chest' }; }
  }
  return best;
}

function interact() {
  const found = nearestInteract();
  if (!found) return;
  const p = state.player;
  if (found.kind === 'npc') {
    const npc = found.npc;
    sfx.talk();
    if (state.dialogue && state.dialogue.npc === npc) {
      npc.line = (npc.line + 1) % npc.lines.length;
      state.dialogue.text = npc.lines[npc.line];
    } else {
      state.dialogue = { npc, text: npc.lines[npc.line] };
    }
    if (npc.name === 'Elder Mara' && state.quest === 0) {
      state.quest = 1;
      say('Quest updated: gather 5 lantern shards ◆');
      gainXp(state, 20);
    }
  } else if (found.kind === 'beacon') {
    if (state.quest < 2) { say('The beacon is cold. Elder Mara may know why.'); return; }
    found.beacon.lit = true;
    burst(state, found.beacon.x, found.beacon.y - 70, '#ffb454', 42);
    sfx.beacon();
    gainXp(state, 45);
    const lit = state.pickups.beacons.filter((b) => b.lit).length;
    if (lit >= 3) { state.quest = 3; say('All beacons burn! The Thorn Warden wakes at Sunspire…', 4.5); }
    else say(`${found.beacon.name} kindled! (${lit}/3)`);
  } else if (found.kind === 'chest') {
    found.chest.opened = true;
    p.coins += 18; p.potions += 1;
    floater(state, found.chest.x, found.chest.y - 44, '+18 coins · +1 potion', '#ffd94d');
    burst(state, found.chest.x, found.chest.y - 18, '#ffd94d', 20);
    sfx.coin();
  }
}

function updatePlayer(dt) {
  const p = state.player;
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.swing = Math.max(0, p.swing - dt);
  const mv = moveVector();
  let dx = mv.dx, dy = mv.dy;
  if (dx || dy) p.waypoint = null;
  if (!dx && !dy && p.waypoint) {
    const d = dist(p.x, p.y, p.waypoint.x, p.waypoint.y);
    if (d < 16) p.waypoint = null;
    else { dx = (p.waypoint.x - p.x) / d; dy = (p.waypoint.y - p.y) / d; }
  }
  const sprinting = (keys.has('shift')) && p.stamina > 1 && !p.mounted;
  const speed = p.mounted ? 345 : sprinting ? 262 : 178;
  if (sprinting && (dx || dy)) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + (p.mounted ? 20 : 15) * dt);
  const moving = Boolean(dx || dy);
  if (moving) {
    p.face = dx < -0.1 ? -1 : dx > 0.1 ? 1 : p.face;
    p.angle = Math.atan2(dy, dx);
    p.walkPhase += dt * (p.mounted ? 13 : sprinting ? 12 : 9.5);
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = p.mounted ? 0.24 : 0.34; sfx.step(); }
  }
  // Velocity carries knockback, then eases back to input speed.
  p.vx += (dx * speed - p.vx) * Math.min(1, dt * 10);
  p.vy += (dy * speed - p.vy) * Math.min(1, dt * 10);
  const r = p.mounted ? 20 : 13;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (!collides(nx, p.y, r, state.world)) p.x = nx; else p.vx = 0;
  if (!collides(p.x, ny, r, state.world)) p.y = ny; else p.vy = 0;
  if (p.mounted) {
    state.horse.x = p.x; state.horse.y = p.y;
    state.horse.face = p.face; state.horse.walkPhase = p.walkPhase;
  } else {
    const h = state.horse;
    const d = dist(p.x, p.y, h.x, h.y);
    if (d > 150 && d < 900) {
      const a = Math.atan2(p.y - h.y, p.x - h.x);
      h.x += Math.cos(a) * 205 * dt; h.y += Math.sin(a) * 205 * dt;
      h.face = Math.cos(a) >= 0 ? 1 : -1; h.walkPhase += dt * 11;
    }
  }
  // Pickups.
  for (const s of state.pickups.shards) {
    if (!s.taken && dist(p.x, p.y, s.x, s.y) < 42) {
      s.taken = true; p.shards++;
      burst(state, s.x, s.y - 24, '#ffd94d', 24);
      floater(state, s.x, s.y - 58, '◆ Lantern shard!', '#ffe27a');
      sfx.shard(); gainXp(state, 16);
      if (state.quest === 1 && p.shards >= 5) {
        state.quest = 2;
        say('Five shards gathered! Kindle the three beacons ♨', 4.2);
      } else if (state.quest === 1) say(`Lantern shard ${p.shards} of 5 ◆`);
    }
  }
}

function handleKeys() {
  const p = state.player;
  if (pressed.has('n')) say(toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  if (state.mode === 'title') {
    if (pressed.has('enter') || pressed.has(' ') || mouse.clicked) { state.mode = 'play'; say('Speak with Elder Mara in Ember Village ⚑', 4); }
    return;
  }
  if (state.mode === 'win' || state.mode === 'dead') {
    if (pressed.has('r') || pressed.has('enter') || mouse.clicked) resetGame();
    return;
  }
  if (pressed.has('p')) state.mode = state.mode === 'pause' ? 'play' : 'pause';
  if (state.mode === 'pause') { if (pressed.has('r')) resetGame(); return; }
  if (pressed.has('m')) state.mode = state.mode === 'map' ? 'play' : 'map';
  if (pressed.has('escape')) { state.mode = 'play'; state.dialogue = null; }
  if (state.mode === 'map') return;
  if (pressed.has('r') && keys.has('shift')) resetGame();
  if (pressed.has('e')) interact();
  if (pressed.has('f')) {
    if (p.mounted) { p.mounted = false; say('You dismount. Bramble waits nearby.'); sfx.mount(); }
    else if (dist(p.x, p.y, state.horse.x, state.horse.y) < 120) {
      p.mounted = true; say('Riding Bramble — the vale is yours. F to dismount.'); sfx.mount();
    } else say('Bramble is too far. Whistle: he trots toward you.');
  }
  if (pressed.has('q')) {
    if (p.potions > 0 && p.hp < p.maxHp) {
      p.potions--; p.hp = Math.min(p.maxHp, p.hp + 42);
      floater(state, p.x, p.y - 56, '+42 ♥', '#8fe388');
      burst(state, p.x, p.y - 20, '#8fe388', 14); sfx.potion();
    } else say(p.potions ? 'Health is already full.' : 'No potions left — search chests.');
  }
  if (pressed.has(' ') || pressed.has('j')) swingSword(state);
  if (mouse.clicked) {
    const wx = mouse.x + state.cam.x, wy = mouse.y + state.cam.y;
    const d = dist(p.x, p.y, wx, wy);
    if (d < 150) { p.face = wx >= p.x ? 1 : -1; swingSword(state); }
    else if (!collides(wx, wy, 13, state.world)) {
      p.waypoint = { x: wx, y: wy };
      burst(state, wx, wy, '#ffd94d', 6);
    }
    state.dialogue = null;
  }
}

function update(dt) {
  state.time += dt;
  state.toastT = Math.max(0, state.toastT - dt);
  state.shake = Math.max(0, state.shake - dt * 22);
  if (state.mode === 'title' || state.mode === 'win' || state.mode === 'dead') {
    updateParticles(state, dt);
    updateNpcs(state, dt);
    if (state.mode === 'title') {
      // Slow pan across the village for the title backdrop.
      const t = state.time * 0.045;
      state.player.x = 760 + Math.cos(t) * 260;
      state.player.y = 1960 + Math.sin(t) * 130;
      updateCamera(1);
    }
    return;
  }
  if (state.mode === 'pause' || state.mode === 'map') return;
  state.dayPhase = (state.dayPhase + dt / DAY_LENGTH) % 1;
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weatherT = 30 + Math.random() * 30;
    const nearForest = dist(state.player.x, state.player.y, 660, 880) < 620;
    state.weather = nearForest && Math.random() < 0.65 ? 'rain' : Math.random() < 0.3 ? 'petals' : 'clear';
  }
  updatePlayer(dt);
  updateNpcs(state, dt);
  updateWolves(state, dt);
  updateWarden(state, dt);
  updateParticles(state, dt);
  updateCamera();
  const place = landmarkNear(state);
  if (place && place.id !== state.lastPlace) {
    state.lastPlace = place.id;
    state.placeName = place.name;
    state.placeT = 3.4;
    if (!state.visited) state.visited = new Set();
    if (!state.visited.has(place.id)) {
      state.visited.add(place.id);
      gainXp(state, 12);
      say(`Discovered ${place.name} ${place.icon}  +12 XP`);
    }
  }
  state.placeT -= dt;
  if (state.placeT <= 0) state.placeName = '';
  updateMusic(dt, daylight(state.dayPhase) < 0.35);
}

function drawWorld() {
  const cam = state.cam;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  g.save();
  g.translate(-cam.x + shakeX, -cam.y + shakeY);
  g.imageSmoothingEnabled = true;
  g.drawImage(state.terrain, 0, 0, WORLD_W, WORLD_H);
  // Animated water sparkle on lake and shore.
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + state.time * 0.35;
    const x = 1260 + Math.cos(a) * (120 + (i % 5) * 34);
    const y = 1520 + Math.sin(a) * (80 + (i % 4) * 26);
    g.beginPath(); g.moveTo(x - 13, y); g.quadraticCurveTo(x, y - 4, x + 13, y); g.stroke();
  }
  // Harbor pier and boats.
  g.fillStyle = '#8a6a45'; g.fillRect(1460, 2386, 180, 20);
  for (const [bx, by, col] of [[1500, 2452, '#b3543f'], [1586, 2458, '#2471a3']]) {
    const bobY = Math.sin(state.time * 1.7 + bx) * 3;
    g.fillStyle = col;
    g.beginPath(); g.moveTo(bx - 34, by + bobY); g.lineTo(bx + 34, by + bobY); g.lineTo(bx + 20, by + 17 + bobY); g.lineTo(bx - 20, by + 17 + bobY); g.closePath(); g.fill();
    g.strokeStyle = '#6b4a2f'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(bx, by + bobY); g.lineTo(bx, by - 46 + bobY); g.stroke();
    g.fillStyle = '#f5ecd7';
    g.beginPath(); g.moveTo(bx + 3, by - 44 + bobY); g.lineTo(bx + 3, by - 6 + bobY); g.lineTo(bx + 27, by - 6 + bobY); g.closePath(); g.fill();
  }
  // Sunspire pillars.
  for (const pil of state.world.pillars) {
    g.fillStyle = 'rgba(20,35,20,0.25)';
    g.beginPath(); g.ellipse(pil.x, pil.y + 5, 22, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d8cdb4'; g.fillRect(pil.x - 11, pil.y - pil.h, 22, pil.h);
    g.fillStyle = '#c4b696'; g.fillRect(pil.x - 15, pil.y - pil.h - 9, 30, 10);
    g.fillStyle = '#b3a37f'; g.fillRect(pil.x - 15, pil.y - 4, 30, 8);
    g.strokeStyle = 'rgba(90,75,50,0.45)'; g.lineWidth = 1.6;
    for (let yy = pil.y - pil.h + 14; yy < pil.y - 8; yy += 16) {
      g.beginPath(); g.moveTo(pil.x - 11, yy); g.lineTo(pil.x + 11, yy); g.stroke();
    }
  }
  drawWindmill(g, 920, 1820, state.time);
  drawLighthouse(g, 2260, 2200, state.time, state.pickups.beacons[2].lit || daylight(state.dayPhase) < 0.4);
  // Frostpeak summit cross and snowcap rocks.
  g.fillStyle = '#cfdde8';
  g.beginPath(); g.moveTo(2010, 520); g.lineTo(2120, 300); g.lineTo(2230, 520); g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(2076, 392); g.lineTo(2120, 300); g.lineTo(2164, 392); g.lineTo(2120, 366); g.closePath(); g.fill();

  const isNight = daylight(state.dayPhase) < 0.42;
  // Y-sorted draw list: props, houses, creatures, player.
  const drawables = [];
  for (const prop of state.world.props) {
    if (prop.x < cam.x - 90 || prop.x > cam.x + VIEW_W + 90 || prop.y < cam.y - 150 || prop.y > cam.y + VIEW_H + 90) continue;
    drawables.push({ y: prop.y, fn: () => drawProp(g, prop, state.time) });
  }
  for (const h of state.world.houses) drawables.push({ y: h.y + h.h / 2, fn: () => drawHouse(g, h, state.time, isNight) });
  for (const c of state.pickups.chests) drawables.push({ y: c.y, fn: () => drawChest(g, c) });
  for (const b of state.pickups.beacons) drawables.push({ y: b.y, fn: () => drawBeacon(g, b, state.time) });
  for (const s of state.pickups.shards) drawables.push({ y: s.y, fn: () => drawShard(g, s, state.time) });
  for (const npc of state.npcs) {
    drawables.push({
      y: npc.y, fn: () => {
        drawPerson(g, npc.x, npc.y, { face: npc.face, color: npc.color, bob: npc.bob, walking: npc.walking, hat: npc.name.includes('Cartographer') ? 'wide' : null });
        g.fillStyle = 'rgba(255,248,225,0.95)'; g.font = 'bold 13px Georgia'; g.textAlign = 'center';
        g.fillText(npc.name === 'Elder Mara' && state.quest === 0 ? '⚑ Elder Mara' : npc.name, npc.x, npc.y - 74);
      },
    });
  }
  for (const w of state.wolves) if (!w.dead) drawables.push({ y: w.y, fn: () => drawWolf(g, w, state.time) });
  drawables.push({ y: state.warden.y, fn: () => drawWarden(g, state.warden, state.time) });
  if (!state.player.mounted) drawables.push({ y: state.horse.y, fn: () => drawHorse(g, state.horse, state.time, false) });
  const p = state.player;
  drawables.push({
    y: p.y, fn: () => {
      if (p.waypoint) {
        g.strokeStyle = '#ffd94d'; g.lineWidth = 2.4;
        g.beginPath(); g.arc(p.waypoint.x, p.waypoint.y, 11 + Math.sin(state.time * 6) * 3, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#ffd94d'; g.font = 'bold 15px Georgia'; g.textAlign = 'center';
        g.fillText('⚑', p.waypoint.x, p.waypoint.y - 16);
      }
      if (p.mounted) drawHorse(g, state.horse, state.time, true);
      else {
        drawPerson(g, p.x, p.y, { face: p.face, color: '#2e6f6a', bob: p.walkPhase, walking: Math.hypot(p.vx, p.vy) > 24, hat: 'hood' });
        // Lantern in the off hand.
        const lx = p.x - p.face * 17, ly = p.y - 26 + Math.sin(state.time * 3) * 2;
        g.strokeStyle = '#5b4632'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(p.x - p.face * 12, p.y - 38); g.lineTo(lx, ly - 8); g.stroke();
        g.fillStyle = '#3a3a3a'; g.fillRect(lx - 6, ly - 8, 12, 16);
        g.fillStyle = '#ffd94d'; g.fillRect(lx - 4, ly - 5, 8, 10);
      }
      if (p.swing > 0) {
        const t = 1 - p.swing / 0.24;
        const a0 = p.face > 0 ? -1.5 + t * 2.4 : Math.PI + 1.5 - t * 2.4;
        g.save(); g.translate(p.x, p.y - 34);
        g.strokeStyle = 'rgba(230,245,255,0.9)'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(Math.cos(a0) * 18, Math.sin(a0) * 18);
        g.lineTo(Math.cos(a0) * 62, Math.sin(a0) * 62); g.stroke();
        g.strokeStyle = 'rgba(255,217,120,0.45)'; g.lineWidth = 13;
        g.beginPath(); g.arc(0, 0, 52, a0 - p.face * 0.7, a0, p.face < 0); g.stroke();
        g.restore();
      }
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Particles and floating text.
  for (const pt of state.particles) {
    g.globalAlpha = clamp(pt.life, 0, 1);
    g.fillStyle = pt.color;
    g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  g.font = 'bold 16px Georgia'; g.textAlign = 'center';
  for (const f of state.floaters) {
    g.globalAlpha = clamp(f.life, 0, 1);
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
  g.restore();

  drawSkyTint(g, state);
  drawLanternGlow(g, state, cam);
  drawWeather(g, state);
  // Stars at night.
  if (daylight(state.dayPhase) < 0.3) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 197) % VIEW_W, y = (i * 131) % (VIEW_H * 0.7);
      const tw = 0.5 + Math.sin(state.time * 2 + i) * 0.5;
      g.globalAlpha = tw * (0.3 - daylight(state.dayPhase)) * 3;
      g.fillRect(x, y, 2, 2);
    }
    g.globalAlpha = 1;
  }
}

function draw() {
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld();
  if (state.mode === 'title') { drawTitle(g, state); return; }
  drawHud(g, state);
  drawMinimap(g, state);
  const found = state.mode === 'play' ? nearestInteract() : null;
  if (found && !state.dialogue) {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(18,26,32,0.85)';
    const w = g.measureText(found.label).width + 130;
    g.beginPath(); g.roundRect(VIEW_W / 2 - w / 2, VIEW_H - 158, w, 36, 10); g.fill();
    g.strokeStyle = 'rgba(255,217,120,0.7)'; g.stroke();
    g.fillStyle = '#ffe9a8'; g.font = 'bold 16px Georgia';
    g.fillText(found.label, VIEW_W / 2, VIEW_H - 135);
  }
  drawDialogue(g, state);
  if (state.mode === 'map') drawFullMap(g, state);
  if (state.mode === 'pause') drawPause(g);
  if (state.mode === 'win' || state.mode === 'dead') drawEndScreen(g, state);
}

initInput(canvas, initAudio);
if (shot) stageShot(shot);
else updateCamera(1);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  if (!shot) update(dt);
  else { state.time += dt; updateParticles(state, dt); }
  draw();
  endFrameInput();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for automated smoke tests; harmless in play.
window.__emberfall = { get state() { return state; }, resetGame, stageShot };
