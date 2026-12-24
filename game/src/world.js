// Procedural island generation: biomes, scatter, collision helpers.
import { WORLD_W, WORLD_H, ROADS, LANDMARKS } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Smooth value-noise field used for meadow mottling and dune shading.
export function makeNoise(seed, cells) {
  const rng = makeRng(seed);
  const grid = [];
  for (let i = 0; i <= cells; i++) { grid.push([]); for (let j = 0; j <= cells; j++) grid[i].push(rng()); }
  return function noise(x, y) {
    const gx = clamp(x / WORLD_W, 0, 0.999) * cells;
    const gy = clamp(y / WORLD_H, 0, 0.999) * cells;
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(grid[iy][ix], grid[iy][ix + 1], sx), lerp(grid[iy + 1][ix], grid[iy + 1][ix + 1], sx), sy);
  };
}

// The island is an ellipse of land in a sea; biomes blend by landmark distance.
export function biomeAt(x, y, noise) {
  const ex = (x - 1300) / 1280, ey = (y - 1300) / 1280;
  const edge = ex * ex + ey * ey + (noise(x, y) - 0.5) * 0.16;
  if (edge > 1.0) return 'sea';
  if (edge > 0.90) return 'sand';
  const lake = ((x - 1260) / 300) ** 2 + ((y - 1520) / 210) ** 2;
  if (lake < 0.55) return 'lake';
  if (lake < 0.85) return 'shore';
  if (dist(x, y, 2120, 430) < 430) return 'snow';
  if (dist(x, y, 2060, 1320) < 520) return 'desert';
  if (dist(x, y, 660, 880) < 560) return 'forest';
  if (dist(x, y, 1360, 620) < 380) return 'highland';
  return 'meadow';
}

export function isWater(x, y, noise) {
  const b = biomeAt(x, y, noise);
  return b === 'sea' || b === 'lake';
}

function nearRoad(x, y, pad) {
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      if (dist(x, y, ax + dx * t, ay + dy * t) < pad) return true;
    }
  }
  return false;
}

function nearLandmark(x, y, pad) {
  return LANDMARKS.some((l) => dist(x, y, l.x, l.y) < pad);
}

// Scatter trees, rocks, flowers, cacti and grass tufts across the biomes.
export function scatterWorld(noise) {
  const rng = makeRng(20261224);
  const props = [];
  const tryAdd = (kind, count, test) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = 90 + rng() * (WORLD_W - 180);
      const y = 90 + rng() * (WORLD_H - 180);
      const b = biomeAt(x, y, noise);
      if (!test(b, x, y)) continue;
      if (nearRoad(x, y, 46) || nearLandmark(x, y, 95)) continue;
      props.push({ kind, x, y, s: 0.75 + rng() * 0.7, v: rng(), solid: kind === 'pine' || kind === 'oak' || kind === 'rock' || kind === 'cactus' });
      placed++;
    }
  };
  tryAdd('pine', 300, (b) => b === 'forest' || b === 'highland' || b === 'snow');
  tryAdd('oak', 170, (b) => b === 'meadow' || b === 'shore');
  tryAdd('rock', 130, (b) => b !== 'sea' && b !== 'lake');
  tryAdd('cactus', 70, (b) => b === 'desert');
  tryAdd('flower', 260, (b) => b === 'meadow' || b === 'forest' || b === 'shore');
  tryAdd('tuft', 320, (b) => b === 'meadow' || b === 'forest' || b === 'highland');
  tryAdd('reed', 80, (b) => b === 'shore' || b === 'sand');
  props.sort((a, b) => a.y - b.y);
  return props;
}

// Village houses, harbor huts and ruin pillars: fixed, hand-placed architecture.
export function buildStructures() {
  const houses = [
    { x: 470, y: 2020, w: 96, h: 74, roof: '#b3543f', wall: '#f2dfc2', label: 'Bakery' },
    { x: 640, y: 1990, w: 104, h: 80, roof: '#7a4a8e', wall: '#efe3cf', label: "Elder's House" },
    { x: 440, y: 2160, w: 92, h: 72, roof: '#4a6fa5', wall: '#f5e8d0', label: 'Smithy' },
    { x: 660, y: 2150, w: 98, h: 76, roof: '#c97b2d', wall: '#f2dfc2', label: 'Inn' },
    { x: 560, y: 1920, w: 88, h: 68, roof: '#5d8a4a', wall: '#efe3cf', label: 'Stable' },
    { x: 1420, y: 2330, w: 92, h: 70, roof: '#3f7d8c', wall: '#e8dcc4', label: 'Fish Market' },
    { x: 1600, y: 2320, w: 86, h: 66, roof: '#8c5a3f', wall: '#efe3cf', label: 'Net Loft' },
    { x: 700, y: 1010, w: 78, h: 62, roof: '#4a6741', wall: '#e5d6b8', label: "Odo's Hut" },
  ];
  const pillars = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pillars.push({ x: 1360 + Math.cos(a) * 150, y: 620 + Math.sin(a) * 120, h: 54 + ((i * 37) % 70) });
  }
  return { houses, pillars };
}

export function collides(x, y, r, world) {
  if (x < 60 || y < 60 || x > WORLD_W - 60 || y > WORLD_H - 60) return true;
  if (isWater(x, y, world.noise)) {
    // The lake island and harbor pier stay walkable.
    if (dist(x, y, 1260, 1520) < 62) return false;
    return true;
  }
  for (const h of world.houses) {
    if (x > h.x - h.w / 2 - r && x < h.x + h.w / 2 + r && y > h.y - h.h / 2 - r && y < h.y + h.h / 2 + r) return true;
  }
  for (const p of world.props) {
    if (!p.solid) continue;
    if (Math.abs(p.x - x) > 40 || Math.abs(p.y - y) > 40) continue;
    if (dist(x, y, p.x, p.y) < 13 * p.s + r) return true;
  }
  return false;
}
