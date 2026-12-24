// HUD, quest tracker, compass, minimap, full map, dialogue and end screens.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, LANDMARKS, ROADS, QUESTS } from './config.js';
import { clamp, dist } from './world.js';
import { daylight } from './render.js';
import { isMuted } from './audio.js';

function panel(g, x, y, w, h, alpha = 0.78) {
  g.fillStyle = `rgba(18,26,32,${alpha})`;
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(255,217,120,0.55)'; g.lineWidth = 1.6; g.stroke();
}

function bar(g, x, y, w, frac, color, label) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath(); g.roundRect(x, y, w, 15, 7); g.fill();
  g.fillStyle = color;
  if (frac > 0) { g.beginPath(); g.roundRect(x + 1.5, y + 1.5, (w - 3) * clamp(frac, 0, 1), 12, 6); g.fill(); }
  g.fillStyle = '#fff8e1'; g.font = 'bold 11px Georgia'; g.textAlign = 'left';
  g.fillText(label, x + 8, y + 12);
}

export function questTarget(state) {
  if (state.quest === 0) return LANDMARKS[0];
  if (state.quest === 1) {
    let best = null, bd = 1e9;
    for (const s of state.pickups.shards) {
      if (s.taken) continue;
      const d = dist(state.player.x, state.player.y, s.x, s.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  if (state.quest === 2) {
    let best = null, bd = 1e9;
    for (const b of state.pickups.beacons) {
      if (b.lit) continue;
      const d = dist(state.player.x, state.player.y, b.x, b.y);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  if (state.quest === 3) return { x: 1360, y: 620 };
  return null;
}

export function drawHud(g, state) {
  const p = state.player;
  // Vitals, top-left.
  panel(g, 16, 14, 268, 104);
  g.fillStyle = '#ffe9a8'; g.font = 'bold 17px Georgia'; g.textAlign = 'left';
  g.fillText(`✧ Lantern-bearer  Lv ${p.level}`, 30, 40);
  bar(g, 30, 50, 238, p.hp / p.maxHp, '#e05252', `♥ ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(g, 30, 71, 238, p.stamina / 100, '#58b368', p.mounted ? '🐴 Riding Bramble' : '⚡ Stamina');
  g.fillStyle = '#fff3d0'; g.font = '14px Georgia';
  g.fillText(`◆ ${p.shards} shards   ● ${p.coins} coins   🧪 ${p.potions} (Q)`, 30, 108);

  // Quest tracker, top-centre.
  const q = QUESTS[state.quest];
  panel(g, VIEW_W / 2 - 252, 14, 504, 74);
  g.textAlign = 'center';
  g.fillStyle = '#ffd94d'; g.font = 'bold 19px Georgia';
  g.fillText(`⚑ ${q.title}`, VIEW_W / 2, 42);
  g.fillStyle = '#fff8e1'; g.font = '15px Georgia';
  let sub = q.text;
  if (state.quest === 1) sub += `  (${Math.min(p.shards, 5)}/5)`;
  if (state.quest === 2) sub += `  (${state.pickups.beacons.filter((b) => b.lit).length}/3 lit)`;
  const target = questTarget(state);
  if (target) sub += `  ·  ${Math.round(dist(p.x, p.y, target.x, target.y) / 10)}m`;
  g.fillText(sub, VIEW_W / 2, 66);
  if (target) {
    const a = Math.atan2(target.y - p.y, target.x - p.x);
    g.save(); g.translate(VIEW_W / 2, 104); g.rotate(a);
    g.fillStyle = '#ffd94d';
    g.beginPath(); g.moveTo(13, 0); g.lineTo(-7, -7); g.lineTo(-3, 0); g.lineTo(-7, 7); g.closePath(); g.fill();
    g.restore();
  }

  // Clock, weather and place name, top-right (left of minimap).
  const d = daylight(state.dayPhase);
  const hour = Math.floor((state.dayPhase % 1) * 24);
  panel(g, VIEW_W - 392, 14, 168, 74);
  g.textAlign = 'center';
  g.fillStyle = '#ffe9a8'; g.font = 'bold 17px Georgia';
  g.fillText(`${d > 0.5 ? '☀' : d > 0.22 ? '🌇' : '🌙'} ${String(hour).padStart(2, '0')}:00`, VIEW_W - 308, 42);
  g.fillStyle = '#dfeaf2'; g.font = '13.5px Georgia';
  const wx = state.weather === 'rain' ? '🌧 Rain' : state.weather === 'petals' ? '🌸 Petal drift' : '🍃 Clear';
  g.fillText(wx, VIEW_W - 308, 64);
  if (state.placeName) {
    g.fillStyle = 'rgba(255,248,225,0.95)'; g.font = 'italic bold 21px Georgia';
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 6;
    g.fillText(state.placeName, VIEW_W / 2, 140);
    g.shadowBlur = 0;
  }

  // Controls strip, bottom-left.
  panel(g, 16, VIEW_H - 46, 640, 32, 0.62);
  g.textAlign = 'left'; g.fillStyle = '#e8f0e8'; g.font = '13.5px Georgia';
  g.fillText('WASD move · Shift sprint · Space/click sword · E talk/kindle · F ride · M map · Q potion · P pause', 28, VIEW_H - 25);
  g.textAlign = 'right';
  g.fillText(isMuted() ? '🔇 N' : '🔊 N', VIEW_W - 24, VIEW_H - 25);

  if (state.toastT > 0 && state.toast) {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(18,26,32,0.85)';
    const w = Math.max(320, g.measureText(state.toast).width + 90);
    g.beginPath(); g.roundRect(VIEW_W / 2 - w / 2, VIEW_H - 112, w, 40, 12); g.fill();
    g.strokeStyle = 'rgba(255,217,120,0.7)'; g.stroke();
    g.fillStyle = '#ffe9a8'; g.font = 'bold 17px Georgia';
    g.fillText(state.toast, VIEW_W / 2, VIEW_H - 86);
  }
  if (p.hurtT > 0.35) {
    g.fillStyle = `rgba(200,30,30,${(p.hurtT - 0.35) * 0.4})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function drawMinimap(g, state) {
  const size = 196, x0 = VIEW_W - size - 16, y0 = 14;
  panel(g, x0 - 6, y0 - 6, size + 12, size + 12, 0.85);
  g.save();
  g.beginPath(); g.roundRect(x0, y0, size, size, 9); g.clip();
  g.drawImage(state.terrain, x0, y0, size, size);
  const sx = (wx) => x0 + (wx / WORLD_W) * size;
  const sy = (wy) => y0 + (wy / WORLD_H) * size;
  g.strokeStyle = 'rgba(255,240,200,0.85)'; g.lineWidth = 1.6;
  for (const road of ROADS) {
    g.beginPath();
    road.forEach(([x, y], i) => { if (i === 0) g.moveTo(sx(x), sy(y)); else g.lineTo(sx(x), sy(y)); });
    g.stroke();
  }
  for (const l of LANDMARKS) {
    g.fillStyle = l.color; g.font = '11px Georgia'; g.textAlign = 'center';
    g.fillText(l.icon, sx(l.x), sy(l.y) + 4);
  }
  for (const s of state.pickups.shards) {
    if (s.taken) continue;
    g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(sx(s.x), sy(s.y), 2.2, 0, Math.PI * 2); g.fill();
  }
  const target = questTarget(state);
  if (target) {
    const pulse = 5 + Math.sin(state.time * 5) * 2;
    g.strokeStyle = '#ffd94d'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx(target.x), sy(target.y), pulse, 0, Math.PI * 2); g.stroke();
  }
  const p = state.player;
  g.fillStyle = '#fff'; g.strokeStyle = '#2e6f6a'; g.lineWidth = 2;
  g.beginPath(); g.arc(sx(p.x), sy(p.y), 4.6, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,248,225,0.95)'; g.font = 'bold 12px Georgia'; g.textAlign = 'left';
  g.fillText('EMBERFALL VALE', x0 + 8, y0 + 17);
  g.restore();
}

export function drawFullMap(g, state) {
  g.fillStyle = 'rgba(10,16,22,0.72)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  const size = 620, x0 = VIEW_W / 2 - size / 2 - 120, y0 = 50;
  panel(g, x0 - 14, y0 - 14, size + 28, size + 28, 0.95);
  g.save();
  g.beginPath(); g.roundRect(x0, y0, size, size, 10); g.clip();
  g.drawImage(state.terrain, x0, y0, size, size);
  const sx = (wx) => x0 + (wx / WORLD_W) * size;
  const sy = (wy) => y0 + (wy / WORLD_H) * size;
  g.strokeStyle = 'rgba(255,244,205,0.95)'; g.lineWidth = 3.4; g.lineCap = 'round';
  for (const road of ROADS) {
    g.beginPath();
    road.forEach(([x, y], i) => { if (i === 0) g.moveTo(sx(x), sy(y)); else g.lineTo(sx(x), sy(y)); });
    g.stroke();
  }
  for (const s of state.pickups.shards) {
    if (s.taken) continue;
    g.fillStyle = '#ffd94d'; g.beginPath(); g.arc(sx(s.x), sy(s.y), 4, 0, Math.PI * 2); g.fill();
  }
  for (const b of state.pickups.beacons) {
    g.fillStyle = b.lit ? '#ff9f2e' : '#95a5a6';
    g.font = 'bold 21px Georgia'; g.textAlign = 'center';
    g.fillText('♨', sx(b.x), sy(b.y) + 7);
  }
  for (const l of LANDMARKS) {
    g.fillStyle = 'rgba(18,26,32,0.75)';
    const label = `${l.icon} ${l.name}`;
    g.font = 'bold 14.5px Georgia';
    const w = g.measureText(label).width + 14;
    g.beginPath(); g.roundRect(sx(l.x) - w / 2, sy(l.y) - 26, w, 21, 6); g.fill();
    g.fillStyle = l.color; g.textAlign = 'center';
    g.fillText(label, sx(l.x), sy(l.y) - 11);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx(l.x), sy(l.y), 3.4, 0, Math.PI * 2); g.fill();
  }
  const target = questTarget(state);
  if (target) {
    g.strokeStyle = '#ffd94d'; g.lineWidth = 3;
    g.beginPath(); g.arc(sx(target.x), sy(target.y), 13 + Math.sin(state.time * 5) * 3, 0, Math.PI * 2); g.stroke();
  }
  const p = state.player;
  g.fillStyle = '#fff'; g.strokeStyle = '#2e6f6a'; g.lineWidth = 3;
  g.beginPath(); g.arc(sx(p.x), sy(p.y), 7, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#123'; g.font = 'bold 12px Georgia'; g.textAlign = 'center';
  g.fillText('YOU', sx(p.x), sy(p.y) - 13);
  g.restore();
  // Legend.
  const lx = x0 + size + 42;
  panel(g, lx, y0 - 14, 236, 648, 0.95);
  g.textAlign = 'left'; g.fillStyle = '#ffd94d'; g.font = 'bold 21px Georgia';
  g.fillText('The Lantern Road', lx + 20, y0 + 28);
  g.fillStyle = '#fff8e1'; g.font = '15px Georgia';
  const lines = [
    '◆  lantern shard', '♨  beacon (orange = lit)', '◎  current quest target',
    '', 'Walk the pale road, or cut', 'across meadow, pinewood,', 'dunes and snow as you please.',
    '', 'Bramble the horse (F) crosses', 'the vale three times faster', 'than boots — but wolves', 'still snap at his heels.',
    '', `Shards found: ${p.shards} / 12`, `Beacons lit: ${state.pickups.beacons.filter((b) => b.lit).length} / 3`,
    `Wolves felled: ${state.kills}`, '', 'Press M or Esc to close.',
  ];
  lines.forEach((line, i) => g.fillText(line, lx + 20, y0 + 66 + i * 27));
}

export function drawDialogue(g, state) {
  if (!state.dialogue) return;
  const { npc, text } = state.dialogue;
  panel(g, VIEW_W / 2 - 380, VIEW_H - 196, 760, 118, 0.92);
  g.fillStyle = npc.color;
  g.beginPath(); g.arc(VIEW_W / 2 - 322, VIEW_H - 137, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(VIEW_W / 2 - 322, VIEW_H - 148, 14, 0, Math.PI * 2); g.fill();
  g.textAlign = 'left';
  g.fillStyle = '#ffd94d'; g.font = 'bold 19px Georgia';
  g.fillText(npc.name, VIEW_W / 2 - 272, VIEW_H - 158);
  g.fillStyle = '#fff8e1'; g.font = '17.5px Georgia';
  wrapText(g, text, VIEW_W / 2 - 272, VIEW_H - 128, 620, 24);
  g.fillStyle = '#bcd0dc'; g.font = 'italic 13.5px Georgia'; g.textAlign = 'right';
  g.fillText('E ▸ next', VIEW_W / 2 + 348, VIEW_H - 92);
}

function wrapText(g, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = word; yy += lh; }
    else line = test;
  }
  if (line) g.fillText(line, x, yy);
}

export function drawTitle(g, state) {
  const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(10,20,34,0.25)');
  grad.addColorStop(0.62, 'rgba(10,20,34,0.55)');
  grad.addColorStop(1, 'rgba(8,14,24,0.88)');
  g.fillStyle = grad; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 14;
  g.fillStyle = '#ffe9a8'; g.font = 'bold 76px Georgia';
  g.fillText('EMBERFALL VALE', VIEW_W / 2, 168);
  g.fillStyle = '#ffd94d'; g.font = 'italic 31px Georgia';
  g.fillText('— The Lantern Road —', VIEW_W / 2, 216);
  g.shadowBlur = 0;
  g.fillStyle = '#fff8e1'; g.font = '19px Georgia';
  g.fillText('An open-world adventure: cross the island on foot or horseback, gather the lantern shards,', VIEW_W / 2, 272);
  g.fillText('kindle the three beacons, and face the Thorn Warden beneath the Sunspire.', VIEW_W / 2, 300);
  panel(g, VIEW_W / 2 - 330, 336, 660, 168, 0.82);
  g.fillStyle = '#e8f0e8'; g.font = '17px Georgia';
  const rows = [
    'WASD / arrows — walk        Shift — sprint        Click — set a route marker',
    'Space / click — sword       E — talk · open · kindle       F — ride Bramble',
    'M — map of the vale         Q — drink a potion         P — pause · N — mute',
  ];
  rows.forEach((r, i) => g.fillText(r, VIEW_W / 2, 378 + i * 36));
  g.fillStyle = '#bcd0dc'; g.font = 'italic 15px Georgia';
  g.fillText('Village · pinewood · mirror lake · dunes · frostpeak · lighthouse — one island, no walls.', VIEW_W / 2, 486);
  const pulse = 1 + Math.sin(state.time * 3.2) * 0.03;
  g.save(); g.translate(VIEW_W / 2, 576); g.scale(pulse, pulse);
  g.fillStyle = '#2e6f6a';
  g.beginPath(); g.roundRect(-190, -32, 380, 64, 16); g.fill();
  g.strokeStyle = '#ffd94d'; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = '#fff8e1'; g.font = 'bold 25px Georgia';
  g.fillText('▶  Begin the journey', 0, 9);
  g.restore();
  g.fillStyle = 'rgba(255,248,225,0.8)'; g.font = '14px Georgia';
  g.fillText('Press Enter or click · best with sound on', VIEW_W / 2, 650);
}

export function drawEndScreen(g, state) {
  const win = state.mode === 'win';
  g.fillStyle = win ? 'rgba(24,32,16,0.72)' : 'rgba(30,10,14,0.78)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = win ? '#ffe27a' : '#ff9a8a'; g.font = 'bold 62px Georgia';
  g.fillText(win ? '✧ DAWN OVER EMBERFALL ✧' : 'The road goes dark…', VIEW_W / 2, 210);
  g.fillStyle = '#fff8e1'; g.font = '20px Georgia';
  g.fillText(win
    ? 'The beacons burn, the Warden is thorn-dust, and every lantern on the road answers yours.'
    : state.deathText, VIEW_W / 2, 262);
  panel(g, VIEW_W / 2 - 280, 306, 560, 210, 0.9);
  const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
  const rows = [
    `Journey time        ${mins}:${String(secs).padStart(2, '0')}`,
    `Lantern shards      ${state.player.shards} / 12`,
    `Beacons kindled     ${state.pickups.beacons.filter((b) => b.lit).length} / 3`,
    `Wolves & Warden     ${state.kills} felled`,
    `Level reached       ${state.player.level}   ·   Coins ${state.player.coins}`,
  ];
  g.font = '19px Georgia'; g.fillStyle = '#ffe9a8';
  rows.forEach((r, i) => g.fillText(r, VIEW_W / 2, 352 + i * 36));
  g.fillStyle = '#2e6f6a';
  g.beginPath(); g.roundRect(VIEW_W / 2 - 200, 552, 400, 60, 15); g.fill();
  g.strokeStyle = '#ffd94d'; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = '#fff8e1'; g.font = 'bold 23px Georgia';
  g.fillText(win ? '↻ Walk the road again (R)' : '↻ Rise and retry (R)', VIEW_W / 2, 590);
}

export function drawPause(g) {
  g.fillStyle = 'rgba(10,16,22,0.6)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = '#ffe9a8'; g.font = 'bold 52px Georgia';
  g.fillText('Paused by the roadside', VIEW_W / 2, 320);
  g.fillStyle = '#fff8e1'; g.font = '19px Georgia';
  g.fillText('Press P to continue · R to restart the journey', VIEW_W / 2, 368);
}
