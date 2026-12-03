// Apex Drift GP — race simulation: player physics, opponent AI, laps,
// positions, collisions and boost. Pure numbers in, race state out; the
// renderer only draws what this module computes.

import {
  CAMERA_HEIGHT, OPPONENT_COUNT, OPPONENT_LIVERIES, PLAYER_Z, ROAD_WIDTH,
  SEGMENT_LENGTH, TOTAL_LAPS,
} from './config.js';
import { buildTrack, findSegment } from './track.js';

export const MAX_SPEED_RATIO = 1;

export class Race {
  constructor(trackDef, carDef, seed = 1) {
    this.trackDef = trackDef;
    this.track = buildTrack(trackDef);
    this.car = carDef;
    this.reset(seed);
  }

  reset(seed = 1) {
    this.position = 0; // player z along the track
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
    this.steer = 0;
    this.countdown = 0;
    this.rngState = seed * 2654435761 + 97;
    this.opponents = [];
    for (let i = 0; i < OPPONENT_COUNT; i++) {
      const livery = OPPONENT_LIVERIES[i % OPPONENT_LIVERIES.length];
      // Grid: player starts last (8th), opponents staggered ahead.
      this.opponents.push({
        livery,
        z: (i + 1) * SEGMENT_LENGTH * 2.2,
        offset: (this.rand() - 0.5) * 1.2,
        speed: 0,
        topSpeed: this.car.topSpeed * (0.82 + this.rand() * 0.14),
        accel: this.car.accel * (0.8 + this.rand() * 0.25),
        lap: 1,
        total: 0,
        finished: false,
        finishTime: 0,
        wobble: this.rand() * Math.PI * 2,
      });
    }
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
    const cameraZ = this.position - PLAYER_Z;
    this.baseSegment = findSegment(this.track, cameraZ);
    this.basePercent = (((cameraZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    this.playerSegment = findSegment(this.track, this.position + SEGMENT_LENGTH * 4.5);
    this.playerPercent = ((this.position + SEGMENT_LENGTH * 4.5) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    this.playerY = this.playerSegment.p1.world.y;
  }

  get speedRatio() { return this.speed / this.car.topSpeed; }
  get totalProgress() { return (this.lap - 1) * this.track.length + this.position; }

  positionRank() {
    let rank = 1;
    for (const o of this.opponents) if (o.total > this.totalProgress) rank++;
    return rank;
  }

  update(dt, input) {
    if (this.finished) return;
    if (this.countdown > 0) return; // held at the line during the countdown
    this.raceTime += dt;

    const playerSegment = findSegment(this.track, this.position + SEGMENT_LENGTH * 4.5);
    const speedRatio = this.speedRatio;
    const dx = dt * 2.4 * speedRatio;

    // Steering: sharper at low speed, looser at full speed; drifting when
    // steering hard at speed builds the drift value (and boost).
    const steerInput = (input.down('ArrowLeft', 'KeyA') ? -1 : 0) + (input.down('ArrowRight', 'KeyD') ? 1 : 0);
    this.steer = steerInput;
    const steerAmount = steerInput * dx * (0.9 + this.car.grip * 0.12);
    this.playerX += steerAmount;
    const targetDrift = steerInput !== 0 && speedRatio > 0.55 ? steerInput * Math.min(1, speedRatio) : 0;
    this.drift += (targetDrift - this.drift) * Math.min(1, dt * 6);
    if (Math.abs(this.drift) > 0.6) this.boost = Math.min(1, this.boost + dt * 0.05);

    // Centrifugal push on curves.
    this.playerX -= dx * speedRatio * playerSegment.curve * 0.32;

    // Throttle / brake.
    const boosting = input.down('Space') && this.boost > 0.05 && this.speed > this.car.topSpeed * 0.25;
    this.boosting = boosting;
    if (input.down('ArrowUp', 'KeyW')) {
      this.speed += this.car.accel * dt * (boosting ? 1.55 : 1);
    } else {
      this.speed -= this.car.topSpeed * 0.28 * dt;
    }
    if (input.down('ArrowDown', 'KeyS')) {
      // Brake, or reverse out if already stopped (to escape a wall or
      // the verge after spinning off).
      if (this.speed <= 0) this.speed = Math.max(-2500, this.speed - this.car.accel * 0.6 * dt);
      else this.speed -= this.car.brake * dt;
    }
    if (boosting) this.boost = Math.max(0, this.boost - dt * 0.34);

    // Off-road: rolling drag plus a hard cap — but the drag scales with
    // speed, so a stopped car can always drive back onto the road instead
    // of being stuck forever (drag stronger than the throttle at speed 0
    // would strand it: steering needs speed, speed needs grip).
    this.offRoad = Math.abs(this.playerX) > 1;
    if (this.offRoad) {
      this.speed -= this.speed * 0.9 * dt;
      if (this.speed > this.car.topSpeed * 0.35) this.speed = this.car.topSpeed * 0.35;
    }
    // Boost pads refill the meter.
    if (playerSegment.boost && Math.abs(this.playerX) < 1) {
      this.boost = Math.min(1, this.boost + dt * 0.9);
    }

    this.speed = Math.max(0, Math.min(this.speed, this.car.topSpeed * (boosting ? 1.18 : 1)));
    this.playerX = Math.max(-2.4, Math.min(2.4, this.playerX));

    const prevPosition = this.position;
    this.position += this.speed * dt;

    // Lap line: wrap position, record the lap.
    if (this.position >= this.track.length) {
      this.position -= this.track.length;
      const lapMs = (this.raceTime - this.lapStart) * 1000;
      if (this.lap > 0 && this.raceTime > 5) this.lapTimes.push(lapMs);
      this.lapStart = this.raceTime;
      this.lap++;
      if (this.lap > TOTAL_LAPS) {
        this.finished = true;
        this.finishTime = this.raceTime;
        this.lap = TOTAL_LAPS;
        this.position = this.track.length - 1;
      }
    }
    void prevPosition;

    this.updateOpponents(dt);
    this.resolveCollisions();
    this.updateSegments();
  }

  updateOpponents(dt) {
    const playerSeg = findSegment(this.track, this.position);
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
      o.z += o.speed * dt;
      if (o.z >= this.track.length) {
        o.z -= this.track.length;
        o.lap++;
        if (o.lap > TOTAL_LAPS) {
          o.finished = true;
          o.finishTime = this.raceTime;
          o.lap = TOTAL_LAPS;
          o.z = this.track.length - 1;
        }
      }
      o.total = (o.lap - 1) * this.track.length + o.z;
      void playerSeg;
    }
    // Keep each segment's car list fresh for the renderer.
    for (const seg of this.track.segments) seg.cars = [];
    for (const o of this.opponents) {
      const seg = findSegment(this.track, o.z);
      seg.cars.push({ offset: o.offset, z: o.z, livery: o.livery, isPlayer: false });
    }
  }

  resolveCollisions() {
    for (const o of this.opponents) {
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
