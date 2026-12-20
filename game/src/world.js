// Emberwing world model: three mail routes, deterministic course generation,
// flight physics, ring / hazard / pickup resolution and scoring.

export const STAGES = [
  {
    name: 'Ember Canyon', sub: 'Dawn mail over the red gorge', rings: 8, time: 62,
    sky: ['#2b1b4d', '#7a2e63', '#e2603f', '#ffb35c'], sun: '#ffd98a', sunY: 0.34,
    far: '#5b2a52', mid: '#8a3b46', wall: ['#7c342e', '#9a4634', '#b85c38', '#6e2c2c'],
    ground: ['#b85c38', '#c06840', '#ad5638', '#c47044'], river: '#3fb6b2', field: ['#c98a4a', '#a8623c'],
    cloud: 'rgba(255,214,190,', tree: '#5e3a2e', accent: '#ffb35c', night: 0,
  },
  {
    name: 'Verdant River', sub: 'Midday run down the green valley', rings: 9, time: 68,
    sky: ['#1d5f9e', '#3d97c9', '#8fd0e8', '#e8f6e9'], sun: '#fff6cf', sunY: 0.16,
    far: '#3d6e8a', mid: '#2e7d6b', wall: ['#256b4e', '#2e7d5b', '#3f9a68', '#1e5c42'],
    ground: ['#4da364', '#5db373', '#43955a', '#6fbf7d'], river: '#2fa8d8', field: ['#e3c96a', '#7fbf5a'],
    cloud: 'rgba(255,255,255,', tree: '#1e5c3a', accent: '#ffe066', night: 0,
  },
  {
    name: 'Twilight Coast', sub: 'Last light along the lantern shore', rings: 10, time: 74,
    sky: ['#0b1030', '#27306e', '#6e3a7a', '#e8765a'], sun: '#ffb08a', sunY: 0.42,
    far: '#232452', mid: '#33265e', wall: ['#3a2c5e', '#443468', '#4e3c74', '#322856'],
    ground: ['#2e3c60', '#334266', '#2b385c', '#36466c'], river: '#57c8e8', field: ['#4a5a8a', '#3a4a76'],
    cloud: 'rgba(190,180,240,', tree: '#1a2440', accent: '#ffd166', night: 1,
  },
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeCourse(stageIndex, seed = 7) {
  const st = STAGES[stageIndex], rand = rng(seed * 977 + stageIndex * 131 + 17);
  const rings = [], hazards = [], stars = [], clouds = [], birds = [];
  for (let i = 0; i < st.rings; i++) {
    const z = 750 + i * 680;
    rings.push({ z, x: Math.sin(i * 1.35 + stageIndex) * 0.52 + (rand() - .5) * .22, y: .42 + Math.sin(i * 2.1 + 1) * .17 + rand() * .08, n: i + 1, state: 'wait' });
    if (i > 0) {
      hazards.push({ z: z - 340, x: (rand() - .5) * 1.5, h: .3 + rand() * .34, kind: rand() < .42 ? 'balloon' : 'spire', y: .38 + rand() * .4, hue: rand(), state: 'wait' });
      stars.push({ z: z - 170, x: rings[i].x * .7, y: rings[i].y + (rand() - .5) * .18, state: 'wait' });
    }
  }
  for (let i = 0; i < 46; i++) clouds.push({ z: rand() * 7200, x: (rand() - .5) * 3.4, y: .55 + rand() * .75, s: .6 + rand() * 1.5, drift: rand() * 6.28 });
  for (let i = 0; i < 14; i++) birds.push({ z: 400 + rand() * 6200, x: (rand() - .5) * 2.2, y: .55 + rand() * .45, ph: rand() * 6.28 });
  return { rings, hazards, stars, clouds, birds, finishZ: 750 + st.rings * 680 + 500 };
}

export function newFlight(stageIndex, seed = 7) {
  const st = STAGES[stageIndex];
  return {
    stage: stageIndex, course: makeCourse(stageIndex, seed), mode: 'fly', time: 0,
    x: 0, y: .52, bank: 0, pitch: 0, roll: 0, rollT: 0, heading: stageIndex * 40 + 18,
    throttle: .62, speed: 128, z: 0, score: 0, combo: 0, bestCombo: 0,
    ringsHit: 0, ringsSeen: 0, starsGot: 0, hull: 100, timeLeft: st.time,
    shake: 0, flash: 0, banner: '', bannerT: 0, message: '', msgT: 0,
    particles: [], trail: [], finished: false, won: false, nearMiss: 0,
  };
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function burst(f, x, y, color, n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + Math.sin(i * 12.9) * .4, sp = (60 + (i % 7) * 34) * power;
    f.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: .9, max: .9, color, r: 2 + (i % 4) });
  }
}

function say(f, banner, message) { f.banner = banner; f.bannerT = 2.2; f.message = message; f.msgT = 3; }

// Advance one step. input: {steerX, steerY, throttleDelta, boost, roll} in -1..1 ranges.
// Returns an event name for sound: ring/star/miss/hit/roll/finish/over or ''.
export function stepFlight(f, dt, input) {
  if (f.mode !== 'fly') return '';
  let event = '';
  f.time += dt; f.timeLeft -= dt;
  f.bannerT = Math.max(0, f.bannerT - dt); f.msgT = Math.max(0, f.msgT - dt);
  f.shake = Math.max(0, f.shake - dt * 2.4); f.flash = Math.max(0, f.flash - dt * 2);
  if (input.roll && f.rollT <= 0) { f.rollT = .85; event = 'roll'; }
  if (f.rollT > 0) { f.rollT -= dt; f.roll = (1 - Math.max(0, f.rollT) / .85) * 6.283; if (f.rollT <= 0) f.roll = 0; }
  f.throttle = clamp(f.throttle + (input.throttleDelta || 0) * dt * .55, .18, 1);
  const targetSpeed = 74 + f.throttle * 128 + (input.boost ? 38 : 0) - Math.max(0, input.steerY) * 14;
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 1.6);
  const authority = .55 + f.speed / 260;
  f.x = clamp(f.x + input.steerX * dt * authority * 1.15, -1.05, 1.05);
  f.y = clamp(f.y + input.steerY * dt * authority * .72, .1, .96);
  f.bank += ((input.steerX * .78) - f.bank) * Math.min(1, dt * 5);
  f.pitch += ((input.steerY * .34) - f.pitch) * Math.min(1, dt * 5);
  f.heading = (f.heading + f.bank * dt * 26 + 360) % 360;
  const prevZ = f.z;
  f.z += f.speed * dt * 0.85;
  // wingtip trail + exhaust
  f.trail.push({ x: f.x, y: f.y, z: f.z, bank: f.bank });
  if (f.trail.length > 42) f.trail.shift();
  for (const p of f.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt; }
  f.particles = f.particles.filter(p => p.life > 0);

  for (const r of f.course.rings) {
    if (r.state === 'wait' && prevZ < r.z && f.z >= r.z) {
      const d = Math.hypot((f.x - r.x) * 1.25, (f.y - r.y) * 1.7);
      f.ringsSeen++;
      if (d < .34) {
        r.state = 'hit'; f.ringsHit++; f.combo++; f.bestCombo = Math.max(f.bestCombo, f.combo);
        const pts = 400 + Math.round((1 - d / .34) * 300) + f.combo * 50;
        f.score += pts; f.timeLeft += 3; event = 'ring';
        say(f, d < .12 ? 'DEAD CENTRE!' : 'RING ' + r.n + ' CLEAR', '+' + pts + ' pts · +3s · combo x' + f.combo);
        burst(f, 640 + (f.x) * 190, 500 - f.y * 60, '#ffd166', 30, 1.15);
      } else {
        r.state = 'miss'; f.combo = 0; event = 'miss';
        say(f, 'RING MISSED', 'Line up on the gold ring — the beacon marks the way');
      }
    }
  }
  for (const s of f.course.stars) {
    if (s.state === 'wait' && prevZ < s.z && f.z >= s.z) {
      if (Math.hypot((f.x - s.x) * 1.25, (f.y - s.y) * 1.7) < .3) {
        s.state = 'got'; f.starsGot++; f.score += 150; if (!event) event = 'star';
        f.message = 'Mail star collected · +150'; f.msgT = 2;
        burst(f, 640 + f.x * 190, 470 - f.y * 60, '#fff3b0', 16, .7);
      } else s.state = 'gone';
    }
  }
  for (const h of f.course.hazards) {
    if (h.state === 'wait' && prevZ < h.z && f.z >= h.z) {
      const hit = h.kind === 'spire'
        ? Math.abs(f.x - h.x) < .17 && f.y < h.h + .06
        : Math.hypot((f.x - h.x) * 1.25, (f.y - h.y) * 1.7) < .26;
      if (hit && f.rollT <= 0) {
        h.state = 'hit'; f.hull -= 26; f.combo = 0; f.shake = 1; f.flash = 1; event = 'hit';
        say(f, h.kind === 'spire' ? 'CLIPPED A SPIRE!' : 'BALLOON COLLISION!', 'Hull ' + Math.max(0, f.hull) + '% — barrel-roll (Space) through danger');
        burst(f, 640 + f.x * 190, 500, '#ff7b54', 34, 1.2);
      } else if (!hit && Math.abs(f.x - h.x) < .34) {
        h.state = 'near'; f.nearMiss++; f.score += 100;
        f.message = 'Near miss · +100'; f.msgT = 1.8;
      } else h.state = 'past';
    }
  }
  if (f.hull <= 0 || f.timeLeft <= 0) {
    f.mode = 'done'; f.finished = true; f.won = false; f.hull = Math.max(0, f.hull); f.timeLeft = Math.max(0, f.timeLeft);
    return 'over';
  }
  if (f.z >= f.course.finishZ) {
    f.mode = 'done'; f.finished = true; f.won = true;
    f.score += Math.round(f.timeLeft) * 25 + f.hull * 5;
    return 'finish';
  }
  return event;
}

export function gradeOf(f) {
  const total = f.course.rings.length;
  if (!f.won) return { stars: 0, stamp: 'ROUTE LOST' };
  const ratio = f.ringsHit / total;
  if (ratio >= .95 && f.hull >= 75) return { stars: 3, stamp: 'FIRST-CLASS MAIL' };
  if (ratio >= .7) return { stars: 2, stamp: 'DELIVERED' };
  return { stars: 1, stamp: 'DELIVERED, DENTED' };
}
export { clamp };
