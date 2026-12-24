// Emberfall Vale: world constants, landmarks, roads and the quest chain.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 2600;
export const DAY_LENGTH = 300; // seconds for a full day-night cycle

export const LANDMARKS = [
  { id: 'village', name: 'Ember Village', x: 560, y: 2080, icon: '⌂', color: '#ffb454' },
  { id: 'windmill', name: 'Windmill Hill', x: 920, y: 1820, icon: '✦', color: '#ffe9a8' },
  { id: 'lake', name: 'Mirror Lake', x: 1260, y: 1520, icon: '≈', color: '#7fd4ff' },
  { id: 'pinewood', name: 'Pinewood Deep', x: 660, y: 880, icon: '♣', color: '#8fe388' },
  { id: 'ruins', name: 'Sunspire Ruins', x: 1360, y: 620, icon: '♜', color: '#ffd27f' },
  { id: 'frostpeak', name: 'Frostpeak', x: 2120, y: 430, icon: '▲', color: '#eaf6ff' },
  { id: 'dunes', name: 'Mirage Dunes', x: 2060, y: 1320, icon: '☀', color: '#ffcf7a' },
  { id: 'lighthouse', name: 'Lantern Lighthouse', x: 2260, y: 2200, icon: '✧', color: '#fff3b0' },
  { id: 'harbor', name: 'Saltwind Harbor', x: 1500, y: 2280, icon: '⚓', color: '#a8e6ff' },
];

// The Lantern Road: the route that stitches the island together.
export const ROADS = [
  [[560, 2080], [920, 1820], [1260, 1600], [1500, 2280]],
  [[920, 1820], [760, 1300], [660, 880], [980, 700], [1360, 620]],
  [[1360, 620], [1750, 520], [2120, 430]],
  [[1260, 1600], [1680, 1420], [2060, 1320], [2200, 1780], [2260, 2200]],
  [[1500, 2280], [1900, 2260], [2260, 2200]],
  [[1360, 620], [1500, 1050], [1680, 1420]],
];

export const QUESTS = [
  { title: 'A Village in Shadow', text: 'Speak with Elder Mara in Ember Village', target: 'village' },
  { title: 'Shards of the Lantern', text: 'Gather 5 lantern shards scattered across the vale', target: null },
  { title: 'Light the Three Beacons', text: 'Kindle Sunspire, Frostpeak and the Lighthouse beacons (E)', target: null },
  { title: 'The Thorn Warden', text: 'Face the Thorn Warden at the Sunspire Ruins', target: 'ruins' },
  { title: 'Dawn over Emberfall', text: 'The Lantern Road burns bright again', target: null },
];

export const NPC_DEFS = [
  { name: 'Elder Mara', x: 610, y: 2030, color: '#8e44ad', home: 'village', lines: ['The lanterns went dark the night the thorns came, traveller.', 'Gather five lantern shards, then kindle the three beacons.', 'Your horse Bramble waits by the stable. Press F to ride.'] },
  { name: 'Tobin the Smith', x: 500, y: 2140, color: '#c0392b', home: 'village', lines: ['Wolves nest in Pinewood Deep. Swing with Space or click.', 'Potions mend you — press Q. I keep finding them in chests.'] },
  { name: 'Fisher Wren', x: 1470, y: 2240, color: '#2471a3', home: 'harbor', lines: ['Mirror Lake hides a shard on its little island.', 'The road east runs through the dunes to the lighthouse.'] },
  { name: 'Hermit Odo', x: 700, y: 930, color: '#1e8449', home: 'pinewood', lines: ['Rain loves the pines. The thorn wolves love the rain.', 'A shard glints north of my hut, past the standing stones.'] },
  { name: 'Cartographer Liss', x: 2050, y: 1370, color: '#b7950b', home: 'dunes', lines: ['Press M for my map. Every landmark is marked true.', 'Frostpeak is cold, bright and honest. Take the north road.'] },
  { name: 'Keeper Bram', x: 2220, y: 2140, color: '#2e4053', home: 'lighthouse', lines: ['I kept this light forty years. Kindle it and I can rest.', 'At night your lantern is the bravest thing on the road.'] },
];

export const SHARD_SPOTS = [
  [950, 1760], [1240, 1460], [640, 760], [1420, 560], [2080, 500],
  [1980, 1260], [2210, 2080], [430, 1960], [1120, 980], [1720, 900],
  [1560, 2180], [820, 1180],
];

export const CHEST_SPOTS = [
  [540, 1980], [1320, 700], [2140, 1240], [760, 1020], [1880, 1980], [2050, 360],
];

export const BEACONS = [
  { id: 'sunspire', name: 'Sunspire Beacon', x: 1360, y: 560 },
  { id: 'frost', name: 'Frostpeak Beacon', x: 2120, y: 380 },
  { id: 'light', name: 'Lighthouse Beacon', x: 2178, y: 2112 },
];
