// Apex Drift GP — the pseudo-3D renderer.
// The road is projected segment by segment from the camera: each segment's
// world points become screen points, grass and road are drawn as trapezoids,
// and sprites and cars are painted back-to-front so hills clip them
// naturally. All art is drawn with canvas paths — no image files.

import { CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_DISTANCE, PLAYER_Z, ROAD_WIDTH, SEGMENT_LENGTH } from './config.js';

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round((width / 2) + (p.screen.scale * p.camera.x * width / 2));
  p.screen.y = Math.round((height / 2) - (p.screen.scale * p.camera.y * height / 2));
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * width / 2));
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export class Renderer {
  constructor(ctx, width, height) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
  }

  drawSky(track, sunX) {
    const { ctx, width, height } = this;
    const g = ctx.createLinearGradient(0, 0, 0, height * 0.55);
    const sky = track.sky;
    sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height * 0.55);
    // Sun / moon.
    const sx = width * track.sun.x + sunX * width * 0.02;
    const sy = height * track.sun.y;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, track.sun.r * 2.4);
    glow.addColorStop(0, track.sun.color);
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, track.sun.r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = track.sun.color;
    ctx.beginPath();
    ctx.arc(sx, sy, track.sun.r, 0, Math.PI * 2);
    ctx.fill();
    // Distant hills silhouette.
    ctx.fillStyle = 'rgba(20,16,40,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.55);
    for (let x = 0; x <= width; x += 40) {
      ctx.lineTo(x, height * 0.55 - 26 - 18 * Math.sin((x / width) * 9 + 1.3));
    }
    ctx.lineTo(width, height * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  drawSegment(x, y, width, lanes, x1, y1, w1, x2, y2, w2, fog, track, segment) {
    const { ctx } = this;
    const r1 = w1 / Math.max(6, 2 * lanes);
    const r2 = w2 / Math.max(6, 2 * lanes);
    const l1 = w1 / Math.max(32, 8 * lanes);
    const l2 = w2 / Math.max(32, 8 * lanes);
    const grass = segment.color === 'light' ? track.grass[0] : track.grass[1];
    const road = segment.color === 'light' ? track.road[0] : track.road[1];
    ctx.fillStyle = grass;
    ctx.fillRect(0, y2, this.width, y1 - y2);
    polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, road);
    // Edge strips.
    polygon(ctx, x1 - w1, y1, x1 - w1 + r1, y1, x2 - w2 + r2, y2, x2 - w2, y2, track.edge);
    polygon(ctx, x1 + w1 - r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 - r2, y2, track.edge);
    // Centre dashes.
    if (segment.color === 'light') {
      polygon(ctx, x1 - l1, y1, x1 + l1, y1, x2 + l2, y2, x2 - l2, y2, track.line);
    }
    // Boost pad: a glowing chevron band across the road.
    if (segment.boost) {
      const bw = w1 * 0.72;
      polygon(ctx, x1 - bw, y1, x1 + bw, y1, x2 + w2 * 0.72, y2, x2 - w2 * 0.72, y2, 'rgba(55,232,255,0.85)');
      polygon(ctx, x1 - bw * 0.5, y1, x1 + bw * 0.5, y1, x2 + w2 * 0.36, y2, x2 - w2 * 0.36, y2, 'rgba(255,255,255,0.9)');
    }
    // Start line.
    if (segment.index === 0) {
      const sw = w1 * 0.9;
      polygon(ctx, x1 - sw, y1, x1 + sw, y1, x2 + w2 * 0.9, y2, x2 - w2 * 0.9, y2, '#f5f5f5');
      ctx.fillStyle = '#111';
      for (let i = 0; i < 8; i++) {
        const fx = x1 - sw + (2 * sw * i) / 8;
        polygon(ctx, fx, y1, fx + sw / 8, y1, x2 - w2 * 0.9 + (2 * w2 * 0.9 * i) / 8 + w2 * 0.9 / 8, y2, x2 - w2 * 0.9 + (2 * w2 * 0.9 * i) / 8, y2, '#111');
      }
    }
    // Fog wash over the far end.
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(200,190,210,${(fog * 0.55).toFixed(3)})`;
      ctx.fillRect(0, y2, this.width, y1 - y2);
    }
  }

  drawTree(x, y, scale, track) {
    const { ctx } = this;
    const h = 90 * scale;
    const w = 46 * scale;
    ctx.fillStyle = track.treeTrunk;
    ctx.fillRect(x - 3 * scale, y - h * 0.28, 6 * scale, h * 0.28);
    ctx.fillStyle = track.tree;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - w / 2, y - h * 0.28);
    ctx.lineTo(x + w / 2, y - h * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - w / 4, y - h * 0.5);
    ctx.lineTo(x, y - h * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  drawBoard(x, y, scale, text, sub) {
    const { ctx } = this;
    const w = 150 * scale;
    const h = 56 * scale;
    ctx.fillStyle = '#1a1a22';
    ctx.fillRect(x - w / 2, y - h - 26 * scale, w, h);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(x - w / 2, y - h - 26 * scale, w, 5 * scale);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(20 * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y - h + 2 * scale);
    ctx.fillStyle = '#9be8ff';
    ctx.font = `${Math.round(12 * scale)}px system-ui, sans-serif`;
    ctx.fillText(sub, x, y - h + 20 * scale);
    ctx.fillStyle = '#333';
    ctx.fillRect(x - 4 * scale, y - 26 * scale, 3 * scale, 26 * scale);
    ctx.fillRect(x + 2 * scale, y - 26 * scale, 3 * scale, 26 * scale);
  }

  drawGantry(x, y, w, track) {
    const { ctx } = this;
    const h = 130;
    ctx.fillStyle = '#22222c';
    ctx.fillRect(x - w, y - h, 14, h);
    ctx.fillRect(x + w - 14, y - h, 14, h);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(x - w, y - h, w * 2, 34);
    ctx.fillStyle = '#14141c';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ APEX DRIFT GP ★', x, y - h + 24);
  }

  drawSprite(sprite, segment, track, width) {
    const scale = segment.p1.screen.scale;
    // Offsets are in road half-widths, so they scale by ROAD_WIDTH: a
    // tree at offset 2.2 sits just off the road's edge, a car at 0.3 sits
    // a third of the way across it.
    const destX = segment.p1.screen.x + (scale * sprite.offset * ROAD_WIDTH * width / 2);
    const destY = segment.p1.screen.y;
    // Sizes anchor to the player car: an object at the player's distance
    // from the camera reads at its true size, and shrinks with distance.
    const sizeAtPlayer = PLAYER_Z / Math.max(50, segment.p1.camera.z);
    if (sprite.kind === 'tree') {
      this.drawTree(destX, destY, (470 * sizeAtPlayer * sprite.scale) / 90, track);
    } else if (sprite.kind === 'board') {
      this.drawBoard(destX, destY, 2.0 * sizeAtPlayer * sprite.scale, 'APEX', 'DRIFT GP');
    } else if (sprite.kind === 'gantry') {
      this.drawGantry(destX, destY, segment.p1.screen.w, track);
    }
  }

  // Rear view of a car, drawn with flat polygons. `w` is the on-screen
  // half-width; each livery's shape changes the roof and spoiler.
  drawCar(x, y, w, livery, opts = {}) {
    const { ctx } = this;
    const h = w * 0.62;
    const bounce = opts.bounce || 0;
    const drift = opts.drift || 0;
    ctx.save();
    ctx.translate(x + drift * w * 0.3, y + bounce);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, w * 1.05, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#0c0c10';
    ctx.fillRect(-w * 0.98, -h * 0.34, w * 0.22, h * 0.36);
    ctx.fillRect(w * 0.76, -h * 0.34, w * 0.22, h * 0.36);
    // Body.
    ctx.fillStyle = livery.body;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.lineTo(-w * 0.94, -h * 0.55);
    ctx.lineTo(-w * 0.78, -h * 0.72);
    ctx.lineTo(w * 0.78, -h * 0.72);
    ctx.lineTo(w * 0.94, -h * 0.55);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    // Cabin / roof by shape.
    ctx.fillStyle = livery.glass;
    if (livery.shape === 'open') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.62, -h * 0.7);
      ctx.lineTo(-w * 0.5, -h * 1.02);
      ctx.lineTo(w * 0.5, -h * 1.02);
      ctx.lineTo(w * 0.62, -h * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = livery.dark;
      ctx.fillRect(-w * 0.66, -h * 0.72, w * 1.32, h * 0.08);
    } else {
      ctx.beginPath();
      ctx.moveTo(-w * 0.66, -h * 0.7);
      ctx.quadraticCurveTo(0, -h * 1.28, w * 0.66, -h * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.4, -h * 0.78);
      ctx.quadraticCurveTo(0, -h * 1.14, w * 0.3, -h * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    // Spoiler for GT shape.
    if (livery.shape === 'gt') {
      ctx.fillStyle = livery.dark;
      ctx.fillRect(-w * 0.85, -h * 1.02, w * 0.16, h * 0.3);
      ctx.fillRect(w * 0.69, -h * 1.02, w * 0.16, h * 0.3);
      ctx.fillRect(-w * 0.95, -h * 1.1, w * 1.9, h * 0.1);
    }
    // Trim stripe.
    ctx.fillStyle = livery.trim;
    ctx.fillRect(-w * 0.9, -h * 0.42, w * 1.8, h * 0.05);
    // Taillights.
    ctx.fillStyle = '#ff2a1e';
    ctx.fillRect(-w * 0.82, -h * 0.34, w * 0.34, h * 0.1);
    ctx.fillRect(w * 0.48, -h * 0.34, w * 0.34, h * 0.1);
    // Exhaust glow when boosting.
    if (opts.boost) {
      ctx.fillStyle = 'rgba(55,232,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, 0);
      ctx.lineTo(0, h * 0.55);
      ctx.lineTo(w * 0.2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  render(state) {
    const { ctx, width, height } = this;
    const track = state.trackDef;
    const segments = state.track.segments;
    const baseSegment = state.baseSegment;
    const basePercent = state.basePercent;
    const playerSegment = state.playerSegment;
    const playerPercent = state.playerPercent;
    const playerX = state.playerX;
    const speedPercent = state.speed / state.car.topSpeed;
    // Camera rides PLAYER_Z behind the player, at the player's road height.
    const cameraZ = state.position - PLAYER_Z;
    const cameraY = CAMERA_HEIGHT + (state.playerY || 0);
    const cameraX = playerX * ROAD_WIDTH;

    this.drawSky(track, state.skyDrift || 0);

    // Project every visible segment.
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    let maxY = height;
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = segments[(baseSegment.index + n) % segments.length];
      const looped = seg.index < baseSegment.index;
      seg.looped = looped;
      seg.fog = 1 - Math.pow(1 - n / DRAW_DISTANCE, track.fogDensity);
      seg.clip = maxY;
      project(seg.p1, cameraX - x, cameraY, cameraZ - (looped ? state.track.length : 0), width, height);
      project(seg.p2, cameraX - x - dx, cameraY, cameraZ - (looped ? state.track.length : 0), width, height);
      x += dx;
      dx += seg.curve;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
      this.drawSegment(0, 0, width, 3, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w, seg.fog, track, seg);
      maxY = seg.p2.screen.y;
    }
    // Sprites and cars, far to near.
    for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
      const seg = segments[(baseSegment.index + n) % segments.length];
      for (const sprite of seg.sprites) this.drawSprite(sprite, seg, track, width);
      for (const car of seg.cars) {
        if (car.isPlayer) continue;
        const spriteScale = seg.p1.screen.scale;
        const destX = seg.p1.screen.x + (spriteScale * car.offset * ROAD_WIDTH * width / 2);
        const destY = seg.p1.screen.y;
        // Same anchor as the player car (drawn at width*0.085 half-width
        // at PLAYER_Z from the camera): a rival reads at its true size.
        const destW = width * 0.085 * (PLAYER_Z / Math.max(50, seg.p1.camera.z));
        if (destW > 2 && destY < seg.clip + 40) this.drawCar(destX, destY, destW, car.livery, { bounce: Math.sin(state.time * 0.3 + car.z) * destW * 0.02 });
      }
      if (seg === playerSegment) {
        const bounce = state.offRoad ? Math.sin(state.time * 0.6) * 3 : Math.sin(state.time * 0.25) * 1.2;
        this.drawCar(
          width / 2 + (state.drift * width * 0.02),
          height - 8,
          width * 0.085,
          state.car,
          { bounce, drift: state.drift, boost: state.boosting },
        );
        // Skid smoke puffs.
        if (Math.abs(state.drift) > 0.5) {
          ctx.fillStyle = 'rgba(220,220,220,0.5)';
          for (let i = 0; i < 3; i++) {
            const px = width / 2 + (state.drift > 0 ? -1 : 1) * width * (0.07 + i * 0.012);
            ctx.beginPath();
            ctx.arc(px, height - 14 - i * 8, 7 + i * 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    void playerPercent;
    void PLAYER_Z;
    void SEGMENT_LENGTH;
  }
}
