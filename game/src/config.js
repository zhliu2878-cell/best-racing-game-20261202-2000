// Apex Drift GP — car and track definitions.
// Every car and track here is original: names, colours and shapes invented
// for this game. No real-world cars, tracks or brands appear anywhere.

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2200;
export const CAMERA_HEIGHT = 1080;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 170;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const TOTAL_LAPS = 3;
export const OPPONENT_COUNT = 7;

export const CARS = [
  {
    id: 'comet',
    name: 'Comet S',
    tag: 'Balanced all-rounder',
    body: '#e8452c', dark: '#8f1d10', glass: '#1c2733', trim: '#ffd23e',
    topSpeed: 11800, accel: 6200, brake: 15000, grip: 2.6, offRoad: 0.42,
    shape: 'coupe',
  },
  {
    id: 'falcon',
    name: 'Falcon GT',
    tag: 'Top speed monster',
    body: '#2c6fe8', dark: '#122f66', glass: '#101c2c', trim: '#e8f1ff',
    topSpeed: 13200, accel: 5200, brake: 13800, grip: 2.1, offRoad: 0.38,
    shape: 'gt',
  },
  {
    id: 'mantis',
    name: 'Mantis R',
    tag: 'Grippy corner carver',
    body: '#18b26b', dark: '#0a5c36', glass: '#12261c', trim: '#b8ffdd',
    topSpeed: 11000, accel: 7000, brake: 16800, grip: 3.4, offRoad: 0.5,
    shape: 'open',
  },
];

// Opponent liveries: distinct silhouettes by colour + shape.
export const OPPONENT_LIVERIES = [
  { body: '#f2a007', dark: '#7a5200', glass: '#241a08', trim: '#fff3c4', shape: 'coupe' },
  { body: '#b04df0', dark: '#571a86', glass: '#1e1029', trim: '#ecd6ff', shape: 'gt' },
  { body: '#f2f2f2', dark: '#5c5c5c', glass: '#1a1a1a', trim: '#e8452c', shape: 'coupe' },
  { body: '#222831', dark: '#000000', glass: '#0d1117', trim: '#ffd23e', shape: 'open' },
  { body: '#ff7ab8', dark: '#8a2a58', glass: '#2c1220', trim: '#ffffff', shape: 'gt' },
  { body: '#37c8e8', dark: '#0e5a70', glass: '#0a2028', trim: '#ffffff', shape: 'coupe' },
  { body: '#ff5d1f', dark: '#7d2503', glass: '#241008', trim: '#ffe9d6', shape: 'open' },
];

export const TRACKS = [
  {
    id: 'ember-coast',
    name: 'Ember Coast',
    tag: 'Sunset seaside sweepers',
    sky: ['#2b1a4e', '#b83a5e', '#ff7a3c', '#ffc46b'],
    sun: { x: 0.72, y: 0.2, r: 46, color: '#ffe9a8' },
    grass: ['#3f7d3a', '#356b31'], road: ['#4a4a52', '#43434b'],
    line: '#f5f5f5', edge: '#e8452c', fog: '#c96a4e', fogDensity: 5,
    tree: '#1f5c2e', treeTrunk: '#5a3a22', sand: '#d9a05b',
    sections: [
      { enter: 25, hold: 25, leave: 25, curve: 0, dy: 0 },
      { enter: 30, hold: 40, leave: 30, curve: 2, dy: 12 },
      { enter: 25, hold: 25, leave: 25, curve: 0, dy: -8 },
      { enter: 40, hold: 50, leave: 40, curve: -3, dy: 0 },
      { enter: 20, hold: 30, leave: 20, curve: 4, dy: 18 },
      { enter: 30, hold: 20, leave: 30, curve: 0, dy: -18 },
      { enter: 35, hold: 45, leave: 35, curve: -2, dy: 6 },
      { enter: 25, hold: 25, leave: 25, curve: 5, dy: 0 },
      { enter: 30, hold: 30, leave: 30, curve: 0, dy: 0 },
    ],
    boostAt: [120, 300, 520],
    treesEvery: 6,
  },
  {
    id: 'pine-ridge',
    name: 'Pine Ridge',
    tag: 'Mountain hairpins & hills',
    sky: ['#0e2a4a', '#2f6db3', '#7fb8e8', '#cfe8ff'],
    sun: { x: 0.24, y: 0.16, r: 34, color: '#fff7d6' },
    grass: ['#2e6b34', '#27592c'], road: ['#3d3d46', '#36363e'],
    line: '#ffe9a8', edge: '#f5f5f5', fog: '#8fb8d8', fogDensity: 5,
    tree: '#173f22', treeTrunk: '#4a2f1a', sand: '#7a6a55',
    sections: [
      { enter: 20, hold: 20, leave: 20, curve: 0, dy: 20 },
      { enter: 30, hold: 30, leave: 30, curve: -4, dy: 30 },
      { enter: 25, hold: 15, leave: 25, curve: 6, dy: -25 },
      { enter: 30, hold: 40, leave: 30, curve: 0, dy: 40 },
      { enter: 20, hold: 20, leave: 20, curve: -6, dy: -40 },
      { enter: 35, hold: 35, leave: 35, curve: 3, dy: 10 },
      { enter: 25, hold: 25, leave: 25, curve: -3, dy: -10 },
      { enter: 30, hold: 30, leave: 30, curve: 0, dy: 0 },
    ],
    boostAt: [90, 260, 430],
    treesEvery: 4,
  },
  {
    id: 'neon-loop',
    name: 'Neon Loop',
    tag: 'Night city S-curves',
    sky: ['#050510', '#12082e', '#2a0f4d', '#4d1a6e'],
    sun: { x: 0.5, y: 0.12, r: 26, color: '#ff5df2' },
    grass: ['#141428', '#101020'], road: ['#2e2e3e', '#282834'],
    line: '#37e8ff', edge: '#ff2e88', fog: '#241640', fogDensity: 4,
    tree: '#0d2b3a', treeTrunk: '#222', sand: '#3a2a55',
    sections: [
      { enter: 25, hold: 25, leave: 25, curve: 0, dy: 0 },
      { enter: 30, hold: 30, leave: 30, curve: 5, dy: 0 },
      { enter: 20, hold: 20, leave: 20, curve: -5, dy: 0 },
      { enter: 40, hold: 40, leave: 40, curve: 2, dy: 8 },
      { enter: 25, hold: 25, leave: 25, curve: -2, dy: -8 },
      { enter: 30, hold: 30, leave: 30, curve: 6, dy: 0 },
      { enter: 30, hold: 30, leave: 30, curve: -6, dy: 0 },
      { enter: 25, hold: 25, leave: 25, curve: 0, dy: 0 },
    ],
    boostAt: [110, 280, 470],
    treesEvery: 8,
  },
];

export function formatTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const t = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`;
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}
