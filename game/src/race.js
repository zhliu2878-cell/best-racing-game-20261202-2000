// Apex Drift GP — race simulation: player physics, opponent AI, laps,
// positions, collisions and boost. Pure numbers in, race state out; the
// renderer only draws what this module computes.

import {
  CAMERA_HEIGHT, OPPONENT_COUNT, OPPONENT_LIVERIES, PLAYER_Z, ROAD_WIDTH,
  SEGMENT_LENGTH, TOTAL_LAPS,
} from './config.js';
import { buildTrack, findSegment } from './track.js';

function wrap(z, length) { return ((z % length) + length) % length; }

export class Race {
  constructor(trackDef, carDef, seed = 1) {
    this.trackDef = trackDef;
    this.track = buildTrack(trackDef);
    this.car = carDef;
    this.reset(seed);
  }

  reset(seed = 1) {
    this.distance = -SEGMENT_LENGTH * 17; // start last, behind the line
    this.position = wrap(this.distance, this.track.length);
    this.playerX = 0; // -1..1 across the road (0 = centre)
    this.speed = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.raceTime = 0;
    this.lapTimes = [];
    this.finished = false;
    this.finishTime = 0;
    this.boost = 0.55; // boost meter 0..1
    this.boosting = false;
    this.offRoad = false;
    this.drift = 0;
    this.bump = 0;
    this.steer = 0;
    this.countdown = 0;
    this.rngState = seed * 2654435761 + 97;
    this.opponents = [];
    for (let i = 0; i < OPPONENT_COUNT; i++) {
      const livery = OPPONENT_LIVERIES[i % OPPONENT_LIVERIES.length];
      // Grid: player starts last (8th), opponents staggered ahead.
      this.opponents.push({
        livery,
        total: this.distance + (i + 1) * SEGMENT_LENGTH * 2.2,
        offset: (i % 2 ? 0.43 : -0.43) + (this.rand() - 0.5) * 0.14,
        speed: 0,
        topSpeed: this.car.topSpeed * (0.82 + this.rand() * 0.14),
        accel: this.car.accel * (0.8 + this.rand() * 0.25),
        lap: 1,
        finished: false,
        finishTime: 0,
        wobble: this.rand() * Math.PI * 2,
      });
    }
    for (const o of this.opponents) o.z = wrap(o.total, this.track.length);
    this.refreshCarSegments();
    this.updateSegments();
  }

  rand() {
    // Deterministic PRNG (mulberry32) so a seeded race replays identically.
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  updateSegments() {
    // The camera rides PLAYER_Z behind the player (as in the classic
    // pseudo-3D racers): position is the player's z, the camera's z is
    // position - PLAYER_Z, so cars ahead are measured from the camera and
    // read at their true size instead of looming twice as large.
    const cameraZ = wrap(this.position - PLAYER_Z, this.track.length);
    this.baseSegment = findSegment(this.track, cameraZ);
    this.basePercent = (((cameraZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    this.playerSegment = findSegment(this.track, this.position);
    this.playerPercent = (this.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const {p1, p2} = this.playerSegment;
    this.playerY = p1.world.y + (p2.world.y - p1.world.y) * this.playerPercent;
  }

  get speedRatio() { return this.speed / this.car.topSpeed; }
  get totalProgress() { return this.distance; }

  positionRank() {
    return this.standings.findIndex((row) => row.isPlayer) + 1;
  }

  update(dt, input) {
    if (this.finished) return;
    if (this.countdown > 0) return; // held at the line during the countdown
    const prevTime = this.raceTime;
    this.raceTime += dt;

    const playerSegment = findSegment(this.track, this.position + SEGMENT_LENGTH * 4.5);
    const speedRatio = this.speedRatio;
    const dx = dt * 2.4 * Math.abs(speedRatio);

    // Steering: sharper at low speed, looser at full speed; drifting when
    // steering hard at speed builds the drift value (and boost).
    const steerInput = (input.down('ArrowLeft', 'KeyA') ? -1 : 0) + (input.down('ArrowRight', 'KeyD') ? 1 : 0);
    this.steer = steerInput;
    const steerAmount = steerInput * dx * (0.9 + this.car.grip * 0.12);
    this.playerX += steerAmount * (this.speed < 0 ? -1 : 1);
    const targetDrift = steerInput !== 0 && speedRatio > 0.55 ? steerInput * Math.min(1, speedRatio) : 0;
    this.drift += (targetDrift - this.drift) * Math.min(1, dt * 6);
    if (Math.abs(this.drift) > 0.6) this.boost = Math.min(1, this.boost + dt * 0.05);

    // Centrifugal push on curves.
    this.playerX -= dx * speedRatio * playerSegment.curve * 0.32;

    // Throttle / brake.
    const boosting = input.down('Space') && input.down('ArrowUp', 'KeyW') && this.boost > 0.05 && this.speed > this.car.topSpeed * 0.25;
    this.boosting = boosting;
    const gas = input.down('ArrowUp', 'KeyW');
    const brake = input.down('ArrowDown', 'KeyS');
    if (brake && this.speed > 0) this.speed = Math.max(0, this.speed - this.car.brake * dt);
    else if (gas) this.speed += this.car.accel * dt * (boosting ? 1.55 : 1);
    else if (brake) this.speed = Math.max(-2500, this.speed - this.car.accel * 0.6 * dt);
    else {
      const drag = this.car.topSpeed * 0.28 * dt;
      this.speed = Math.sign(this.speed) * Math.max(0, Math.abs(this.speed) - drag);
    }
    if (boosting) this.boost = Math.max(0, this.boost - dt * 0.34);

    // Off-road: rolling drag plus a hard cap — but the drag scales with
    // speed, so a stopped car can always drive back onto the road instead
    // of being stuck forever (drag stronger than the throttle at speed 0
    // would strand it: steering needs speed, speed needs grip).
    this.offRoad = Math.abs(this.playerX) > 1;
    if (this.offRoad) {
      this.speed -= this.speed * 0.9 * dt;
      if (this.speed > this.car.topSpeed * this.car.offRoad) this.speed = this.car.topSpeed * this.car.offRoad;
    }
    this.speed = Math.max(-2500, Math.min(this.speed, this.car.topSpeed * (boosting ? 1.18 : 1)));
    this.playerX = Math.max(-2.4, Math.min(2.4, this.playerX));

    const length = this.track.length;
    const prev = this.distance;
    this.distance = Math.max(-SEGMENT_LENGTH * 60, prev + this.speed * dt);
    // Intersect the movement interval so a narrow pad cannot be skipped at speed.
    if (this.distance > prev && Math.abs(this.playerX) <= 0.72) {
      for (let i = Math.floor(prev / SEGMENT_LENGTH) + 1; i <= Math.floor(this.distance / SEGMENT_LENGTH); i++) {
        if (findSegment(this.track, i * SEGMENT_LENGTH).boost) this.boost = Math.min(1, this.boost + 0.18);
      }
    }
    // Use absolute progress so reversing over the line cannot add laps.
    const nextLine = this.lap * length;
    if (this.distance >= nextLine) {
      const crossingTime = prevTime + dt * (nextLine - prev) / (this.distance - prev);
      this.lapTimes.push((crossingTime - this.lapStart) * 1000);
      this.lapStart = crossingTime;
      if (this.lap === TOTAL_LAPS) {
        this.finished = true;
        this.finishTime = this.raceTime = crossingTime;
        this.distance = nextLine;
      } else this.lap++;
    }
    this.position = wrap(this.distance, length);
    this.updateOpponents(this.raceTime - prevTime);
    if (!this.finished) this.resolveCollisions();
    this.refreshCarSegments();
    this.updateSegments();
  }

  updateOpponents(dt) {

    for (const o of this.opponents) {
      if (o.finished) continue;
      const seg = findSegment(this.track, o.z);
      // Rubber-banding: cars behind the player go a touch faster, cars
      // ahead a touch slower, so the field stays close all race.
      const behind = o.total < this.totalProgress;
      const target = o.topSpeed * (behind ? 1.03 : 0.985);
      o.speed += (target - o.speed) * Math.min(1, dt * 0.7);
      // AI steers toward the racing line and away from the curve's push.
      const desired = -seg.curve * 0.18 + Math.sin(this.raceTime * 0.5 + o.wobble) * 0.12;
      o.offset += (desired - o.offset) * Math.min(1, dt * 1.2);
      o.offset = Math.max(-0.9, Math.min(0.9, o.offset));
      const prev = o.total;
      o.total += o.speed * dt;
      const finishLine = TOTAL_LAPS * this.track.length;
      if (o.total >= finishLine) {
        o.finished = true;
        o.finishTime = this.raceTime - dt + dt * (finishLine - prev) / (o.total - prev);
        o.total = finishLine;
      }
      o.lap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(o.total / this.track.length) + 1));
      o.z = wrap(o.total, this.track.length);
    }
  }

  refreshCarSegments() {
    // Keep each segment's car list fresh for the renderer.
    for (const seg of this.track.segments) seg.cars.length = 0;
    for (const o of this.opponents) {
      if (o.finished) continue;
      const seg = findSegment(this.track, o.z);
      seg.cars.push({ offset: o.offset, z: o.z, livery: o.livery, isPlayer: false });
    }
  }

  resolveCollisions() {
    for (const o of this.opponents) {
      if (o.finished) continue;
      const dz = o.z - this.position;
      const wrapped = Math.abs(dz) > this.track.length / 2
        ? dz - Math.sign(dz) * this.track.length : dz;
      if (Math.abs(wrapped) < SEGMENT_LENGTH * 1.1 && Math.abs(o.offset - this.playerX) < 0.42) {
        // Bump: lose speed, get shoved sideways, opponent wobbles too.
        if (this.speed > o.speed) {
          this.speed = Math.max(o.speed * 0.9, this.speed * 0.62);
          this.playerX += (this.playerX > o.offset ? 0.35 : -0.35);
          o.offset += (o.offset > this.playerX ? 0.12 : -0.12);
          this.bump = 1;
        } else {
          o.speed = Math.max(0, o.speed * 0.8);
        }
      }
    }
    if (this.bump) this.bump = Math.max(0, this.bump - 0.05);
  }

  get standings() {
    const rows = this.opponents.map((o, i) => ({
      name: `Rival ${i + 1}`, livery: o.livery, total: o.total,
      finished: o.finished, finishTime: o.finishTime, isPlayer: false,
    }));
    rows.push({
      name: 'YOU', livery: this.car, total: this.totalProgress,
      finished: this.finished, finishTime: this.finishTime, isPlayer: true,
    });
    rows.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
    return rows;
  }

  get cameraY() { return CAMERA_HEIGHT + this.playerY; }
  get roadWidth() { return ROAD_WIDTH; }
}
