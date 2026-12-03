// Apex Drift GP — track construction.
// A track is a loop of road segments. Each segment knows its world position,
// curve and hill, plus the sprites and boost pads that sit on it. The loop
// closes smoothly: the last segment's height is eased back to the start so
// the road never jumps when a lap wraps.

import { RUMBLE_LENGTH, SEGMENT_LENGTH } from './config.js';

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

export function buildTrack(def) {
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      cars: [],
      boost: false,
      color: Math.floor(n / RUMBLE_LENGTH) % 2 === 0 ? 'light' : 'dark',
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  for (const s of def.sections) addRoad(s.enter, s.hold, s.leave, s.curve, s.dy);

  // Close the loop vertically: ease the final height back to zero.
  const tail = Math.min(60, segments.length);
  for (let n = 0; n < tail; n++) {
    const seg = segments[segments.length - tail + n];
    const f = easeInOut(seg.p2.world.y, 0, n / Math.max(1, tail - 1));
    seg.p2.world.y = f;
    if (n + 1 < tail) segments[segments.length - tail + n + 1].p1.world.y = f;
  }
  segments[0].p1.world.y = 0;

  // Road x is NOT precomputed here: the renderer accumulates the curve
  // itself as it walks the segments from the camera (dx += curve), so the
  // road bends the same way in the projection and in the minimap. Storing
  // a second, differently-scaled accumulation in world.x would shift the
  // near road off-screen.
  for (const seg of segments) {
    seg.clip = 0;
    seg.fog = 0;
  }

  // Boost pads: glowing strips across the road.
  for (const at of def.boostAt) {
    const seg = segments[at % segments.length];
    if (seg) seg.boost = true;
  }

  // Roadside sprites: trees on both sides, denser on some tracks.
  for (let n = 20; n < segments.length; n += def.treesEvery) {
    const seg = segments[n];
    const side = (n / def.treesEvery) % 2 === 0 ? -1 : 1;
    seg.sprites.push({ kind: 'tree', offset: side * (2.2 + (n % 3) * 0.5), scale: 1 + (n % 4) * 0.15 });
    if (n % (def.treesEvery * 3) === 0) {
      segments[(n + 4) % segments.length].sprites.push({ kind: 'tree', offset: -side * 2.6, scale: 1.3 });
    }
  }
  // Start/finish gantry on the first segment.
  segments[0].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
  segments[2].sprites.push({ kind: 'board', offset: -2.8, scale: 1 });
  segments[segments.length - 4].sprites.push({ kind: 'board', offset: 2.8, scale: 1 });

  return { segments, length: segments.length * SEGMENT_LENGTH };
}

export function findSegment(track, z) {
  const n = Math.floor(z / SEGMENT_LENGTH) % track.segments.length;
  return track.segments[(n + track.segments.length) % track.segments.length];
}

// Centreline points for the minimap: the same curve accumulation the
// renderer uses (dx += curve), sampled every few segments.
export function trackOutline(track) {
  const pts = [];
  let x = 0;
  let dx = 0;
  for (let i = 0; i < track.segments.length; i += 2) {
    const seg = track.segments[i];
    pts.push({ x, z: seg.p1.world.z, index: i });
    for (let j = i; j < Math.min(i + 2, track.segments.length); j++) {
      dx += track.segments[j].curve;
      x += dx;
    }
  }
  return pts;
}
