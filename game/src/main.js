// Emberwing — Canyon Mail Run. Entry point: input, game loop, screen flow
// and the deterministic ?shot= scenes used for the entry screenshots.
import { STAGES, newFlight, stepFlight, burst, clamp } from './world.js';
import { drawSky, drawGround, drawObjects, drawPlane, W, H } from './scene.js';
import { drawHud, drawTitle, drawResult, drawPause } from './hud.js';
import { startAudio, setEngine, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const c = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let screen = 'title';           // title | fly | pause | result
let selected = 0;
let flight = newFlight(0, seed);
let muted = false;
const keys = new Set();
let pointer = null;             // {x,y} in canvas coords while steering
let last = performance.now();


function start(stage) {
  selected = stage;
  flight = newFlight(stage, seed);
  screen = 'fly';
  startAudio(); sfx.click();
  status.textContent = STAGES[stage].name + ': fly through the gold rings.';
}
function toTitle() {
  flight = newFlight(selected, seed);
  screen = 'title';
  setEngine(0, 0, false);
}

function input() {
  let x = 0, y = 0, th = 0;
  if (keys.has('arrowleft') || keys.has('a')) x -= 1;
  if (keys.has('arrowright') || keys.has('d')) x += 1;
  if (keys.has('arrowup') || keys.has('w')) y += 1;
  if (keys.has('arrowdown') || keys.has('s')) y -= 1;
  if (keys.has('e')) th += 1;
  if (keys.has('q')) th -= 1;
  if (pointer && x === 0 && y === 0) {
    x = clamp((pointer.x - (640 + flight.x * 196)) / 190, -1, 1);
    y = clamp((500 - pointer.y) / 190, -1, 1);
    if (Math.abs(x) < .08) x = 0;
    if (Math.abs(y) < .08) y = 0;
  }
  return {
    steerX: x, steerY: y, throttleDelta: th,
    boost: keys.has('shift'), roll: keys.has(' '),
  };
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (screen === 'fly' && !shot) {
    const ev = stepFlight(flight, dt, input());
    if (ev && sfx[ev]) sfx[ev](flight.combo);
    if (ev === 'finish') { screen = 'result'; sfx.fanfare(); burst(flight, 640, 300, '#ffd166', 60, 1.6); }
    if (ev === 'over') { screen = 'result'; sfx.over(); }
    setEngine(flight.throttle, flight.speed, screen === 'fly');
  } else if (screen === 'title' && !shot) {
    // gentle attract flight behind the title
    flight.time += dt; flight.z += dt * 150;
    flight.x = Math.sin(flight.time * .35) * .3;
    flight.y = .54 + Math.sin(flight.time * .5) * .08;
    flight.bank = Math.cos(flight.time * .35) * .3;
    flight.heading = 18 + Math.sin(flight.time * .2) * 14;
    if (flight.z > 4200) flight.z = 0;
  } else if (screen === 'result' && !shot) {
    flight.time += dt;
    for (const p of flight.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt; }
    flight.particles = flight.particles.filter(p => p.life > 0);
  }
  const shX = flight.shake ? (Math.sin(now * .09) * 9 * flight.shake) : 0;
  const shY = flight.shake ? (Math.cos(now * .11) * 7 * flight.shake) : 0;
  c.save(); c.translate(shX, shY);
  drawSky(c, flight);
  drawGround(c, flight);
  drawObjects(c, flight);
  drawPlane(c, flight);
  c.restore();
  if (screen === 'fly' || screen === 'pause') drawHud(c, flight, muted);
  if (screen === 'title') drawTitle(c, flight, selected);
  if (screen === 'result') drawResult(c, flight);
  if (screen === 'pause') drawPause(c);
}

addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  // Holding a toggle/restart key down must fire once, not on every OS repeat:
  // otherwise P flickers pause, M flickers mute and R restarts in a loop.
  if (e.repeat && ['p', 'm', 'r', 'escape', 'enter', '1', '2', '3'].includes(k)) return;
  startAudio();
  if (k === 'm') { muted = toggleMute(); return; }
  if (screen === 'title') {
    if (k >= '1' && k <= '3') { selected = Number(k) - 1; flight = newFlight(selected, seed); sfx.click(); }
    else if (k === 'enter' || k === ' ') start(selected);
    return;
  }
  if (k === 'p' || (k === 'escape' && screen !== 'result')) {
    if (screen === 'fly') screen = 'pause'; else if (screen === 'pause') screen = 'fly';
    return;
  }
  if (k === 'r' && (screen === 'fly' || screen === 'pause' || screen === 'result')) { start(flight.stage); return; }
  if (screen === 'result') {
    if (k === 'enter' && flight.won && flight.stage < STAGES.length - 1) start(flight.stage + 1);
    else if (k === 'escape' || k === 'enter') toTitle();
    return;
  }
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); if (screen === 'fly' && !shot) screen = 'pause'; });
// Tab switch / minimising does not always fire blur first, so pause on hide too;
// also drop any held pointer so steering does not stick when we come back.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.clear(); pointer = null;
    if (screen === 'fly' && !shot) { screen = 'pause'; setEngine(0, 0, false); }
  }
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', e => {
  startAudio();
  const p = canvasPos(e);
  if (screen === 'title') {
    for (let i = 0; i < 3; i++) {
      const x = 54 + i * 196;
      if (p.x >= x && p.x <= x + 182 && p.y >= 392 && p.y <= 510) {
        if (selected === i) start(i); else { selected = i; flight = newFlight(i, seed); sfx.click(); }
        return;
      }
    }
    if (p.x >= 184 && p.x <= 484 && p.y >= 300 && p.y <= 346) { start(selected); return; }
    return;
  }
  if (screen === 'result') {
    if (p.x >= 420 && p.x <= 620 && p.y >= 586 && p.y <= 630) start(flight.stage);
    else if (p.x >= 660 && p.x <= 860 && p.y >= 586 && p.y <= 630) {
      if (flight.won && flight.stage < STAGES.length - 1) start(flight.stage + 1); else toTitle();
    }
    return;
  }
  if (screen === 'pause') { screen = 'fly'; return; }
  pointer = p; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => { if (pointer) pointer = canvasPos(e); });
canvas.addEventListener('pointerup', () => { pointer = null; });
canvas.addEventListener('pointercancel', () => { pointer = null; });
canvas.addEventListener('wheel', e => {
  if (screen === 'fly') { flight.throttle = clamp(flight.throttle - Math.sign(e.deltaY) * .06, .18, 1); e.preventDefault(); }
}, { passive: false });

// ---- deterministic screenshot scenes: real game state, staged mid-action ----
function stageShot(name) {
  if (name === 'title') {
    selected = 0; flight = newFlight(0, seed);
    Object.assign(flight, { z: 820, x: .6, y: .52, bank: .3, heading: 24, time: 6.4, speed: 152, throttle: .72 });
    flight.course.rings[0].state = 'hit'; flight.course.hazards[0].state = 'past';
    screen = 'title';
  } else if (name === 'canyon') {
    flight = newFlight(0, seed);
    Object.assign(flight, {
      z: 1720, x: .02, y: .43, bank: .34, pitch: .1, heading: 37, time: 14.2,
      speed: 186, throttle: .86, score: 2850, combo: 3, bestCombo: 3,
      ringsHit: 2, ringsSeen: 2, starsGot: 2, hull: 100, timeLeft: 61,
      banner: 'RING 2 CLEAR', bannerT: 1.6, message: '+800 pts · +3s · combo x3', msgT: 2.4,
    });
    flight.course.rings[0].state = 'hit'; flight.course.rings[1].state = 'hit'; flight.course.hazards[1].state = 'past'; flight.course.stars[0].state = 'got';
    for (let i = 0; i < 30; i++) flight.trail.push({ x: flight.x - i * .006, y: flight.y, z: flight.z - i * 26, bank: flight.bank });
    burst(flight, 644, 470, '#ffd166', 26, 1);
    screen = 'fly';
  } else if (name === 'twilight') {
    flight = newFlight(2, seed);
    Object.assign(flight, {
      z: 3020, x: .16, y: .56, bank: -.38, pitch: .14, heading: 112, time: 22.7,
      speed: 204, throttle: .94, score: 6420, combo: 5, bestCombo: 5,
      ringsHit: 4, ringsSeen: 4, starsGot: 3, hull: 74, timeLeft: 48,
      banner: 'DEAD CENTRE!', bannerT: 1.7, message: '+950 pts · +3s · combo x5', msgT: 2.4,
    });
    flight.course.rings.slice(0, 4).forEach(r => r.state = 'hit');
    for (let i = 0; i < 30; i++) flight.trail.push({ x: flight.x + i * .007, y: flight.y, z: flight.z - i * 26, bank: flight.bank });
    burst(flight, 672, 452, '#ffd166', 30, 1.1);
    screen = 'fly';
  } else if (name === 'result') {
    flight = newFlight(1, seed);
    Object.assign(flight, {
      z: flight.course.finishZ, x: .05, y: .5, bank: .08, heading: 64, time: 71.5,
      speed: 138, throttle: .58, score: 9840, combo: 6, bestCombo: 7,
      ringsHit: 9, ringsSeen: 9, starsGot: 6, hull: 100, timeLeft: 23, nearMiss: 3,
      mode: 'done', finished: true, won: true,
    });
    flight.course.rings.forEach(r => r.state = 'hit');
    burst(flight, 420, 240, '#ffd166', 36, 1.3);
    burst(flight, 860, 210, '#7ee8d8', 36, 1.3);
    screen = 'result';
  }
}
if (shot) stageShot(shot);
requestAnimationFrame(frame);
