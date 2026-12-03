// Apex Drift GP — game loop, screens and HUD.
// Screens: title (pick a track and a car) → 3-2-1-GO countdown → race →
// results. The HUD (speed, lap, position, timer, boost, minimap) is drawn
// on the canvas so it shows in screenshots exactly as the player sees it.
// `?autoplay=1` drives the selected track for smoke testing.

import { CARS, SEGMENT_LENGTH, TOTAL_LAPS, TRACKS, formatTime, ordinal } from './config.js';
import { Renderer } from './render.js';
import { Race } from './race.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { findSegment, trackOutline } from './track.js';

const WIDTH = 1280;
const HEIGHT = 720;
const BEST_KEY = 'apex-drift-gp-records-v2';
let records = {};
try { records = JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch {}
const bestFor = (t, c) => records[TRACKS[t].id + ':' + CARS[c].id] || null;
const status = document.getElementById('status');

const canvas = document.getElementById('game');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d');
const renderer = new Renderer(ctx, WIDTH, HEIGHT);
const input = new Input(canvas);
const sound = new SoundEngine();
input.onFirstGesture = () => sound.ensure();

const params = new URLSearchParams(location.search);
const autoplay = params.get('autoplay') === '1';

const game = {
  screen: 'title', // title | countdown | race | paused | results
  trackIndex: Math.max(0, TRACKS.findIndex((t) => t.id === params.get('track'))),
  carIndex: Math.max(0, CARS.findIndex((c) => c.id === params.get('car'))),
  race: null,
  countT: 0,
  countShown: 4,
  time: 0,
  skyDrift: 0,
  get bestLap() { return bestFor(this.trackIndex, this.carIndex); },
  resumeScreen: 'race',
  newBest: false,
  results: null,
  flash: '',
  flashT: 0,
  autopilot: autoplay,
};

function newRace() {
  game.race = new Race(TRACKS[game.trackIndex], CARS[game.carIndex], 7 + game.trackIndex);
  game.screen = 'countdown';
  game.countT = 0;
  game.countShown = 4;
  game.newBest = false;
  game.flash = '';
  game.flashT = 0;
  game.race.countdown = 1;
  status.textContent = `${game.race.trackDef.name} · ${game.race.car.name} · starting grid`;
}

function finishRace() {
  const r = game.race;
  const total = r.finishTime * 1000;
  const best = r.lapTimes.length ? Math.min(...r.lapTimes) : null;
  game.newBest = !game.autopilot && best != null && (game.bestLap == null || best < game.bestLap);
  if (game.newBest) {
    records[r.trackDef.id + ':' + r.car.id] = best;
    try { localStorage.setItem(BEST_KEY, JSON.stringify(records)); } catch {}
  }
  game.results = {
    total,
    laps: r.lapTimes.slice(),
    best,
    rank: r.positionRank(),
    standings: r.standings,
  };
  game.screen = 'results';
  status.textContent = `Finished ${ordinal(game.results.rank)} · ${formatTime(total)}`;
  sound.idle();
  sound.fanfare();
}

// --- HUD ------------------------------------------------------------------
function drawHud() {
  const r = game.race;
  const kmh = Math.round(Math.abs(r.speed) / 11800 * 320);
  ctx.textAlign = 'left';
  // Speed.
  ctx.fillStyle = 'rgba(10,10,18,0.62)';
  roundRect(24, HEIGHT - 118, 250, 94, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(kmh), 44, HEIGHT - 48);
  const kmhW = ctx.measureText(String(kmh)).width;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText('km/h', 44 + kmhW + 12, HEIGHT - 48);
  ctx.fillStyle = r.boosting ? '#37e8ff' : '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(r.speed < 0 ? 'REVERSE' : r.boosting ? 'BOOST!' : 'BOOST [SPACE]', 44, HEIGHT - 30);
  // Boost bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(44, HEIGHT - 96, 210, 8);
  ctx.fillStyle = r.boosting ? '#37e8ff' : '#ffd23e';
  ctx.fillRect(44, HEIGHT - 96, 210 * r.boost, 8);
  // Lap + position.
  ctx.fillStyle = 'rgba(10,10,18,0.62)';
  roundRect(WIDTH - 294, 24, 270, 94, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(ordinal(r.positionRank()), WIDTH - 44, 66);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(r.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, WIDTH - 44, 100);
  // Timer.
  ctx.fillStyle = 'rgba(10,10,18,0.62)';
  roundRect(WIDTH / 2 - 130, 24, 260, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(r.raceTime * 1000), WIDTH / 2, 62);
  // Best lap.
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText(`BEST LAP ${game.bestLap ? formatTime(game.bestLap) : '--:--.---'}`, WIDTH / 2, 100);
  // Keep the circuit identity visible in gameplay and screenshots.
  ctx.fillStyle = 'rgba(10,10,18,0.77)';
  roundRect(24, 24, 267, 70, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(r.trackDef.name.toUpperCase(), 43, 55);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText(`APEX DRIFT GP / ${r.car.name.toUpperCase()}`, 43, 77);
  ctx.textAlign = 'center';
  if (r.boosting || Math.abs(r.drift) > 0.6) {
    ctx.font = 'italic 900 22px system-ui, sans-serif';
    ctx.fillStyle = r.boosting ? '#37e8ff' : '#ffd23e';
    ctx.fillText(r.boosting ? '⚡ BOOST ACTIVE' : 'DRIFT / CHARGING BOOST', WIDTH / 2, HEIGHT - 119);
  }
  // Off-road warning.
  if (r.offRoad) {
    ctx.fillStyle = '#ff5d1f';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', WIDTH / 2, 150);
  }
  // Flash message (lap / final lap).
  if (game.flashT > 0) {
    ctx.globalAlpha = Math.min(1, game.flashT);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(game.flash, WIDTH / 2, HEIGHT * 0.32);
    ctx.globalAlpha = 1;
  }
  drawMinimap();
}

function drawMinimap() {
  const r = game.race;
  const outline = trackOutline(r.track);
  const mw = 190;
  const mh = 110;
  const mx = WIDTH - mw - 24;
  const my = HEIGHT - mh - 24;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of outline) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  const sx = (x) => mx + ((x - minX) / (maxX - minX)) * mw;
  const sz = (z) => my + ((z - minZ) / (maxZ - minZ)) * mh;
  const outlineX = (z) => {
    const i = Math.floor(z / SEGMENT_LENGTH / 2);
    return outline[Math.min(outline.length - 1, Math.max(0, i))].x;
  };
  ctx.fillStyle = 'rgba(10,10,18,0.62)';
  roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  outline.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sz(p.z)); else ctx.lineTo(sx(p.x), sz(p.z));
  });
  ctx.stroke();
  // Rivals.
  for (const o of r.opponents) {
    ctx.fillStyle = o.livery.body;
    ctx.beginPath();
    ctx.arc(sx(outlineX(o.z)), sz(o.z), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Player.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx(outlineX(r.position)), sz(r.position), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- Screens ---------------------------------------------------------------
function drawTitle() {
  const t = TRACKS[game.trackIndex];
  const c = CARS[game.carIndex];
  // Backdrop: the track's sky over a dimmed road scene.
  ctx.fillStyle = '#0d0d18';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const g = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  t.sky.forEach((col, i) => g.addColorStop(i / (t.sky.length - 1), col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.62);
  ctx.fillStyle = t.sun.color;
  ctx.beginPath();
  ctx.arc(WIDTH * 0.88, HEIGHT * 0.09, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14141f';
  ctx.fillRect(0, HEIGHT * 0.62, WIDTH, HEIGHT * 0.38);
  ctx.fillStyle = t.road[0];
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 90, HEIGHT * 0.62);
  ctx.lineTo(WIDTH / 2 + 90, HEIGHT * 0.62);
  ctx.lineTo(WIDTH / 2 + 320, HEIGHT);
  ctx.lineTo(WIDTH / 2 - 320, HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = t.line;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 4, HEIGHT * 0.62);
  ctx.lineTo(WIDTH / 2 + 4, HEIGHT * 0.62);
  ctx.lineTo(WIDTH / 2 + 14, HEIGHT);
  ctx.lineTo(WIDTH / 2 - 14, HEIGHT);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText('APEX DRIFT GP', WIDTH / 2, 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('8 CARS   /   3 LAPS   /   3 CIRCUITS', WIDTH / 2, 158);

  // Track cards.
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('CHOOSE YOUR TRACK  ( ← → )', WIDTH / 2, 218);
  TRACKS.forEach((tr, i) => {
    const x = WIDTH / 2 - 470 + i * 320;
    const y = 238;
    const sel = i === game.trackIndex;
    ctx.fillStyle = sel ? 'rgba(255,210,62,0.95)' : 'rgba(10,10,18,0.75)';
    roundRect(x, y, 300, 96, 12);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = sel ? '#111' : '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(tr.name, x + 150, y + 38);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#333' : '#bcd';
    ctx.fillText(tr.tag, x + 150, y + 66);
    if (input.button(x, y, 300, 96)) game.trackIndex = i;
  });

  // Car cards.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR CAR  ( 1 / 2 / 3 )', WIDTH / 2, 372);
  CARS.forEach((car, i) => {
    const x = WIDTH / 2 - 470 + i * 320;
    const y = 392;
    const sel = i === game.carIndex;
    ctx.fillStyle = sel ? 'rgba(255,255,255,0.95)' : 'rgba(10,10,18,0.75)';
    roundRect(x, y, 300, 110, 12);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke(); }
    renderer.drawCar(x + 150, y + 78, 62, car, {});
    ctx.fillStyle = sel ? '#111' : '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(car.name, x + 150, y + 30);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#444' : '#bcd';
    ctx.fillText(`${car.tag} · top ${Math.round(car.topSpeed / 11800 * 320)} km/h`, x + 150, y + 100);
    if (input.button(x, y, 300, 110)) game.carIndex = i;
  });

  // Start button.
  const bx = WIDTH / 2 - 150;
  const by = 540;
  const hov = input.hover(bx, by, 300, 62);
  ctx.fillStyle = hov ? '#ffdf5e' : '#ffd23e';
  roundRect(bx, by, 300, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  START RACE', WIDTH / 2, by + 40);
  if (input.button(bx, by, 300, 62) || input.hit('Enter', 'NumpadEnter')) newRace();

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Drive: ↑ accelerate · ↓ brake · ← → steer · SPACE boost · P pause · M mute', WIDTH / 2, 640);
  ctx.fillText(`Best lap: ${game.bestLap ? formatTime(game.bestLap) : '— not set yet —'}`, WIDTH / 2, 666);
  if (input.hit('ArrowLeft')) game.trackIndex = (game.trackIndex + TRACKS.length - 1) % TRACKS.length;
  if (input.hit('ArrowRight')) game.trackIndex = (game.trackIndex + 1) % TRACKS.length;
  if (input.hit('Digit1')) game.carIndex = 0;
  if (input.hit('Digit2')) game.carIndex = 1;
  if (input.hit('Digit3')) game.carIndex = 2;
}

function drawCountdown() {
  const r = game.race;
  const state = {
    track: r.track, trackDef: r.trackDef, segments: r.track.segments,
    baseSegment: r.baseSegment, basePercent: r.basePercent,
    playerSegment: r.playerSegment, playerPercent: r.playerPercent,
    playerX: r.playerX, speed: 0, car: r.car, time: game.time,
    position: r.position, playerY: r.playerY, offRoad: false, drift: 0, boosting: false,
    skyDrift: 0,
  };
  renderer.render(state);
  const n = Math.max(0, Math.ceil(3 - game.countT));
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = n === 0 ? '#37e8ff' : '#ffd23e';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillText(n === 0 ? 'GO!' : String(n), WIDTH / 2, HEIGHT / 2 + 50);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${r.trackDef.name} — ${r.car.name} — ${ordinal(8)} on the grid`, WIDTH / 2, HEIGHT / 2 + 120);
}

function drawResults() {
  const res = game.results;
  ctx.fillStyle = 'rgba(8,8,16,0.88)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(res.rank === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(res.rank)}`, WIDTH / 2, 110);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Total time  ${formatTime(res.total)}`, WIDTH / 2, 168);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText(`${game.race.trackDef.name.toUpperCase()} / ${game.race.car.name.toUpperCase()}`, WIDTH / 2, 205);
  if (game.newBest) {
    ctx.fillStyle = '#37e8ff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('★ NEW BEST LAP! ★', WIDTH / 2, 236);
  }
  // Lap table.
  const x0 = WIDTH / 2 - 330;
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText('LAP', x0, 258);
  ctx.fillText('TIME', x0 + 220, 258);
  ctx.fillText('BEST', x0 + 480, 258);
  res.laps.forEach((lap, i) => {
    const y = 292 + i * 36;
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, monospace';
    ctx.fillText(`Lap ${i + 1}`, x0, y);
    ctx.fillText(formatTime(lap), x0 + 220, y);
    if (lap === res.best) { ctx.fillStyle = '#37e8ff'; ctx.fillText('★ fastest', x0 + 480, y); }
  });
  // Standings, two columns of four so they clear the buttons below.
  ctx.fillStyle = '#9be8ff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FINAL STANDINGS', x0, 440);
  res.standings.slice(0, 8).forEach((row, i) => {
    const col = i < 4 ? 0 : 1;
    const ry = 472 + (i % 4) * 30;
    const cx = x0 + col * 340;
    ctx.fillStyle = row.isPlayer ? '#ffd23e' : '#ddd';
    ctx.font = `${row.isPlayer ? 'bold ' : ''}20px system-ui, sans-serif`;
    const time = row.finished ? formatTime(row.finishTime * 1000) : 'on track';
    ctx.fillText(`${i + 1}.  ${row.name}`, cx, ry);
    ctx.textAlign = 'right';
    ctx.fillText(time, cx + 300, ry);
    ctx.textAlign = 'left';
  });
  // Buttons.
  const bx = WIDTH / 2 - 320;
  const by = HEIGHT - 92;
  ctx.fillStyle = '#ffd23e';
  roundRect(bx, by, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('↻  RACE AGAIN', bx + 150, by + 36);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  roundRect(bx + 340, by, 300, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillText('CHANGE TRACK / CAR', bx + 490, by + 36);
  if (input.button(bx, by, 300, 56) || input.hit('Enter', 'NumpadEnter')) newRace();
  if (input.button(bx + 340, by, 300, 56) || input.hit('Escape')) { game.screen = 'title'; }
}

function renderRace(r) {
  const state = {
    track: r.track, trackDef: r.trackDef, segments: r.track.segments,
    baseSegment: r.baseSegment, basePercent: r.basePercent,
    playerSegment: r.playerSegment, playerPercent: r.playerPercent,
    playerX: r.playerX, speed: r.speed, car: r.car, time: game.time,
    position: r.position, playerY: r.playerY, offRoad: r.offRoad, drift: r.drift,
    boosting: r.boosting, skyDrift: r.playerX * 0.2,
  };
  renderer.render(state);
  drawHud();
}

function drawPaused() {
  if (game.resumeScreen === 'countdown') drawCountdown(); else renderRace(game.race);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', WIDTH / 2, HEIGHT / 2 - 10);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('P resume · R restart · Esc quit to title', WIDTH / 2, HEIGHT / 2 + 40);
}

// --- Main loop ---------------------------------------------------------------
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  if (game.flashT > 0) game.flashT -= dt;

  if (game.screen === 'title') {
    drawTitle();
  } else if (game.screen === 'countdown') {
    if (input.hit('KeyP', 'Escape')) {
      game.resumeScreen = 'countdown'; game.screen = 'paused';
      drawPaused(); input.endFrame(); requestAnimationFrame(frame); return;
    }
    if (input.hit('KeyR')) newRace();
    game.countT += dt;
    const shown = Math.ceil(3 - game.countT);
    if (shown !== game.countShown) {
      game.countShown = shown;
      sound.count(shown <= 0);
    }
    if (game.countT >= 3.1) {
      game.screen = 'race';
      game.race.countdown = 0;
      game.flash = 'GO!';
      game.flashT = 0.7;
      status.textContent = 'Race started';
    }
    drawCountdown();
  } else if (game.screen === 'race') {
    const r = game.race;
    {
      // Autopilot for headless play-testing: hold the throttle and steer
      // toward the inside of the corner (the centrifugal push shoves the
      // car to the outside, so aiming inside holds the racing line).
      if (game.autopilot) {
        const seg = findSegment(r.track, r.position + SEGMENT_LENGTH * 6);
        const desired = Math.max(-0.5, Math.min(0.5, seg.curve * 0.12));
        input.keys.ArrowUp = true;
        input.keys.ArrowLeft = r.playerX > desired + 0.15;
        input.keys.ArrowRight = r.playerX < desired - 0.15;
        input.keys.Space = r.boost > 0.9;
      }
      const prevLap = r.lap;
      const prevBump = r.bump;
      r.update(dt, input);
      if (r.lap !== prevLap) {
        if (r.lap <= TOTAL_LAPS) {
          game.flash = r.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${r.lap}`;
          game.flashT = 1.6;
          sound.checkpoint();
        }
      }
      sound.setEngine(r.speedRatio, r.boosting);
      sound.setSkid(Math.abs(r.drift));
      if (r.bump > prevBump) sound.thud();
      if (r.finished) finishRace();
    }
    renderRace(r);
    if (game.screen === 'race' && input.hit('KeyP', 'Escape')) {
      game.resumeScreen = 'race'; game.screen = 'paused'; sound.idle();
    }
    if (game.screen === 'race' && input.hit('KeyR')) newRace();
  } else if (game.screen === 'paused') {
    drawPaused();
    if (input.hit('KeyP')) game.screen = game.resumeScreen;
    if (input.hit('Escape')) { game.screen = 'title'; sound.idle(); }
    if (input.hit('KeyR')) newRace();
  } else if (game.screen === 'results') {
    drawResults();
  }

  if (input.hit('KeyM')) {
    const muted = sound.toggleMute();
    game.flash = muted ? 'MUTED' : 'SOUND ON';
    game.flashT = 1;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

if (autoplay) newRace();
window.addEventListener('blur', () => {
  if (game.autopilot || !['race', 'countdown'].includes(game.screen)) return;
  game.resumeScreen = game.screen; game.screen = 'paused'; sound.idle();
});
window.__apex = game; // play-test handle: screen, race, track/car picks
requestAnimationFrame(frame);
