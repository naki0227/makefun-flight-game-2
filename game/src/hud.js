// Emberwing HUD and screens: lit instruments, compass tape, route strip,
// title / briefing, pause and the delivery-report result card.
import { STAGES, clamp, gradeOf } from './world.js';
import { W, H } from './scene.js';

const INK = '#fff6e3', GOLD = '#ffd166';
function panel(c, x, y, w, h, r = 14) {
  c.fillStyle = 'rgba(16,12,34,.66)';
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
  c.strokeStyle = 'rgba(255,209,102,.55)'; c.lineWidth = 1.6; c.stroke();
}
function text(c, s, x, y, size, color = INK, align = 'left', weight = 700) {
  c.fillStyle = color; c.font = `${weight} ${size}px system-ui, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function gauge(c, x, y, r, frac, label, value, unit, color) {
  c.fillStyle = 'rgba(14,16,32,.82)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2.4; c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * .78 + i / 10 * Math.PI * 1.44;
    c.strokeStyle = i % 5 ? 'rgba(255,246,227,.5)' : INK; c.lineWidth = i % 5 ? 1.4 : 2.6;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    c.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); c.stroke();
  }
  const a = Math.PI * .78 + clamp(frac, 0, 1) * Math.PI * 1.44;
  c.strokeStyle = color; c.lineWidth = 4; c.lineCap = 'round';
  c.shadowColor = color; c.shadowBlur = 9;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
  text(c, label, x, y + r * .46, 11, 'rgba(255,246,227,.75)', 'center', 800);
  text(c, value, x, y - r * .34, 19, INK, 'center', 900);
  void unit;
}

export function drawHud(c, f, muted) {
  const st = STAGES[f.stage];
  const alt = Math.round(420 + f.y * 3850), spd = Math.round(f.speed), hdg = Math.round(f.heading) % 360;
  // compass tape
  panel(c, 452, 14, 376, 46, 12);
  c.save(); c.beginPath(); c.roundRect(458, 18, 364, 38, 9); c.clip();
  for (let degRaw = Math.ceil((hdg - 60) / 5) * 5; degRaw <= hdg + 60; degRaw += 5) {
    const d = degRaw - hdg;
    const deg = ((degRaw % 360) + 360) % 360, x = 640 + d * 3.1;
    if (deg % 45 === 0) text(c, ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][deg / 45], x, 33, 17, deg === 0 ? GOLD : INK, 'center', 900);
    else if (deg % 30 === 0) text(c, String(deg / 10).padStart(2, '0'), x, 34, 12, 'rgba(255,246,227,.8)', 'center');
    c.strokeStyle = 'rgba(255,246,227,.45)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x, 48); c.lineTo(x, deg % 15 === 0 ? 54 : 51); c.stroke();
  }
  c.restore();
  c.fillStyle = GOLD; c.beginPath(); c.moveTo(632, 12); c.lineTo(648, 12); c.lineTo(640, 24); c.fill();
  text(c, 'HDG ' + String(hdg).padStart(3, '0') + '°', 640, 74, 15, GOLD, 'center', 900);
  // score / rings (left) and stage / timer (right)
  panel(c, 18, 14, 252, 86);
  text(c, 'SCORE', 36, 36, 12, 'rgba(255,246,227,.72)', 'left', 800);
  text(c, f.score.toLocaleString('en-US'), 36, 62, 30, INK, 'left', 900);
  text(c, '◎ RINGS ' + f.ringsHit + ' / ' + f.course.rings.length, 36, 88, 15, GOLD, 'left', 800);
  if (f.combo > 1) text(c, 'COMBO x' + f.combo, 252, 88, 15, '#7ee8d8', 'right', 900);
  panel(c, W - 270, 14, 252, 86);
  text(c, ('STAGE ' + (f.stage + 1) + ' · ' + st.name).toUpperCase(), W - 36, 36, 14, GOLD, 'right', 900);
  const tl = Math.max(0, f.timeLeft);
  text(c, Math.floor(tl / 60) + ':' + String(Math.floor(tl % 60)).padStart(2, '0'), W - 36, 64, 29, tl < 12 ? '#ff7b54' : INK, 'right', 900);
  text(c, '✉ STARS ' + f.starsGot + (muted ? '   ·   MUTED (M)' : ''), W - 36, 88, 14, 'rgba(255,246,227,.85)', 'right', 800);
  // route strip: ring progress along the right edge
  panel(c, W - 58, 150, 40, 330, 18);
  const prog = clamp(f.z / f.course.finishZ, 0, 1);
  c.strokeStyle = 'rgba(255,246,227,.35)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(W - 38, 448); c.lineTo(W - 38, 182); c.stroke();
  c.strokeStyle = GOLD; c.beginPath(); c.moveTo(W - 38, 448); c.lineTo(W - 38, 448 - prog * 266); c.stroke();
  for (const r of f.course.rings) {
    const y = 448 - (r.z / f.course.finishZ) * 266;
    c.fillStyle = r.state === 'hit' ? '#51ff9e' : r.state === 'miss' ? '#ff7b54' : 'rgba(255,246,227,.75)';
    c.beginPath(); c.arc(W - 38, y, 5, 0, 7); c.fill();
  }
  text(c, '✈', W - 38, 448 - prog * 266, 19, GOLD, 'center', 900);
  text(c, '🏁', W - 38, 166, 16, INK, 'center');
  // instruments: airspeed + altimeter (left), throttle + hull (right)
  gauge(c, 76, H - 78, 58, spd / 260, 'AIRSPEED · KT', String(spd), 'KT', '#7ee8d8');
  gauge(c, 198, H - 78, 58, f.y, 'ALTITUDE · FT', alt.toLocaleString('en-US'), 'FT', GOLD);
  panel(c, W - 262, H - 138, 244, 120);
  text(c, 'THROTTLE', W - 242, H - 116, 12, 'rgba(255,246,227,.72)', 'left', 800);
  c.fillStyle = 'rgba(255,246,227,.18)'; c.beginPath(); c.roundRect(W - 242, H - 104, 204, 16, 8); c.fill();
  const tg = c.createLinearGradient(W - 242, 0, W - 38, 0);
  tg.addColorStop(0, '#3fb6b2'); tg.addColorStop(.7, GOLD); tg.addColorStop(1, '#ff7b54');
  c.fillStyle = tg; c.beginPath(); c.roundRect(W - 242, H - 104, 204 * f.throttle, 16, 8); c.fill();
  text(c, Math.round(f.throttle * 100) + '%', W - 38, H - 116, 14, INK, 'right', 900);
  text(c, 'HULL', W - 242, H - 72, 12, 'rgba(255,246,227,.72)', 'left', 800);
  c.fillStyle = 'rgba(255,246,227,.18)'; c.beginPath(); c.roundRect(W - 242, H - 60, 204, 16, 8); c.fill();
  c.fillStyle = f.hull > 50 ? '#51ff9e' : f.hull > 25 ? GOLD : '#ff5a4d';
  c.beginPath(); c.roundRect(W - 242, H - 60, 204 * clamp(f.hull / 100, 0, 1), 16, 8); c.fill();
  text(c, Math.max(0, f.hull) + '%', W - 38, H - 72, 14, INK, 'right', 900);
  text(c, 'SHIFT boost · SPACE roll · Q/E throttle', W - 140, H - 30, 12.5, 'rgba(255,246,227,.75)', 'center', 700);
  // next-ring direction arrow
  const next = f.course.rings.find(r => r.state === 'wait');
  if (next && f.mode === 'fly') {
    const dx = next.x - f.x, dy = next.y - f.y;
    if (Math.abs(dx) > .16 || Math.abs(dy) > .16) {
      const a = Math.atan2(-dy, dx), ax = 640 + Math.cos(a) * 150, ay = 330 + Math.sin(a) * 105;
      c.save(); c.translate(ax, ay); c.rotate(a);
      c.fillStyle = GOLD; c.shadowColor = GOLD; c.shadowBlur = 14;
      c.beginPath(); c.moveTo(24, 0); c.lineTo(-14, -13); c.lineTo(-6, 0); c.lineTo(-14, 13); c.closePath(); c.fill();
      c.restore();
    }
  }
  if (f.bannerT > 0) {
    const scale = 1 + Math.max(0, f.bannerT - 1.9) * .8;
    c.save(); c.translate(640, 150); c.scale(scale, scale);
    c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 12; c.shadowOffsetY = 3;
    text(c, f.banner, 0, 0, 44, GOLD, 'center', 900);
    c.restore();
  }
  if (f.msgT > 0) {
    panel(c, 390, 182, 500, 38, 19);
    text(c, f.message, 640, 202, 17, INK, 'center', 800);
  }
}

export function drawTitle(c, f, selected) {
  c.fillStyle = 'rgba(14,8,32,.28)'; c.fillRect(0, 0, W, H);
  panel(c, 54, 64, 560, 300, 22);
  text(c, '✉  ENLUDUS AIR MAIL  ✉', 334, 104, 15, '#7ee8d8', 'center', 900);
  c.shadowColor = 'rgba(255,140,66,.8)'; c.shadowBlur = 26;
  text(c, 'EMBERWING', 334, 162, 74, GOLD, 'center', 900);
  c.shadowBlur = 0;
  text(c, '—  CANYON MAIL RUN  —', 334, 212, 24, INK, 'center', 800);
  text(c, 'Thread the gold rings, dodge the spires,', 334, 252, 19, 'rgba(255,246,227,.92)', 'center', 600);
  text(c, 'and get every letter home before dark.', 334, 280, 19, 'rgba(255,246,227,.92)', 'center', 600);
  const pulse = .72 + Math.sin(f.time * 4) * .28;
  c.globalAlpha = pulse;
  c.fillStyle = '#e85a4f'; c.beginPath(); c.roundRect(184, 300, 300, 46, 23); c.fill();
  c.globalAlpha = 1;
  text(c, '▶  TAKE OFF  (Enter)', 334, 324, 21, '#fff', 'center', 900);
  // stage cards
  STAGES.forEach((st, i) => {
    const x = 54 + i * 196, y = 392;
    c.fillStyle = i === selected ? 'rgba(255,209,102,.92)' : 'rgba(16,12,34,.72)';
    c.beginPath(); c.roundRect(x, y, 182, 118, 16); c.fill();
    c.strokeStyle = i === selected ? '#fff3d6' : 'rgba(255,209,102,.5)'; c.lineWidth = i === selected ? 3 : 1.6; c.stroke();
    const ink = i === selected ? '#3a1c10' : INK;
    text(c, 'ROUTE ' + (i + 1), x + 91, y + 24, 13, i === selected ? '#8a4a1e' : '#7ee8d8', 'center', 900);
    text(c, st.name, x + 91, y + 50, 19, ink, 'center', 900);
    text(c, '◎ ' + st.rings + ' rings · ⏱ ' + st.time + 's', x + 91, y + 76, 14.5, ink, 'center', 700);
    text(c, i === selected ? '● SELECTED' : 'press ' + (i + 1), x + 91, y + 98, 13, ink, 'center', 800);
  });
  panel(c, 54, 536, 560, 128, 18);
  text(c, 'HOW TO FLY', 82, 562, 14, GOLD, 'left', 900);
  const rows = [
    ['Arrows / WASD / mouse / touch', 'steer, climb & dive'],
    ['Q / E or mouse wheel', 'throttle      SHIFT  boost'],
    ['SPACE', 'barrel roll (briefly untouchable)'],
    ['P pause · M mute · R restart', ''],
  ];
  rows.forEach(([k, v], i) => {
    text(c, k, 82, 590 + i * 20, 14.5, INK, 'left', 800);
    if (v) text(c, v, 372, 590 + i * 20, 14.5, 'rgba(255,246,227,.8)', 'left', 600);
  });
  // route map card, top right
  panel(c, 892, 64, 334, 248, 20);
  text(c, 'TODAY’S MAIL ROUTES', 1059, 94, 15, GOLD, 'center', 900);
  STAGES.forEach((st, i) => {
    const y = 138 + i * 56;
    c.strokeStyle = ['#ff8c42', '#51c878', '#b39ddb'][i]; c.lineWidth = 3.4; c.setLineDash([7, 6]);
    c.beginPath(); c.moveTo(936, y + 12);
    c.bezierCurveTo(1010, y - 16, 1090, y + 34, 1180, y + 2); c.stroke(); c.setLineDash([]);
    text(c, '✈', 936, y + 12, 17, INK, 'center');
    text(c, '✉', 1184, y + 2, 18, GOLD, 'center');
    text(c, st.name + ' · ' + ['dawn gorge', 'green valley', 'lantern shore'][i], 1059, y + 34, 13.5, 'rgba(255,246,227,.88)', 'center', 700);
  });
}

export function drawResult(c, f) {
  const st = STAGES[f.stage], g = gradeOf(f);
  c.fillStyle = 'rgba(12,8,30,.42)'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(18,14,40,.93)';
  c.beginPath(); c.roundRect(340, 78, 600, 564, 26); c.fill();
  c.strokeStyle = 'rgba(255,209,102,.7)'; c.lineWidth = 2; c.stroke();
  text(c, f.won ? '✉  DELIVERY REPORT  ✉' : '✉  ROUTE REPORT  ✉', 640, 122, 17, '#7ee8d8', 'center', 900);
  text(c, f.won ? st.name + ' — mail delivered!' : (f.hull <= 0 ? 'The Emberwing went down' : 'Out of daylight'), 640, 162, 33, INK, 'center', 900);
  for (let i = 0; i < 3; i++) {
    c.save(); c.translate(568 + i * 72, 222); c.rotate(-.12 + i * .12);
    text(c, '★', 0, 0, 58, i < g.stars ? GOLD : 'rgba(255,246,227,.22)', 'center', 900);
    c.restore();
  }
  const rows = [
    ['Rings threaded', f.ringsHit + ' / ' + f.course.rings.length],
    ['Mail stars', String(f.starsGot)],
    ['Best combo', 'x' + Math.max(1, f.bestCombo)],
    ['Near misses', String(f.nearMiss)],
    ['Hull remaining', Math.max(0, f.hull) + '%'],
    ['Time remaining', Math.max(0, Math.ceil(f.timeLeft)) + 's'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 286 + i * 40;
    if (i % 2 === 0) { c.fillStyle = 'rgba(255,246,227,.07)'; c.beginPath(); c.roundRect(392, y - 17, 496, 34, 9); c.fill(); }
    text(c, k, 420, y, 19, 'rgba(255,246,227,.88)', 'left', 700);
    text(c, v, 860, y, 20, INK, 'right', 900);
  });
  text(c, 'FINAL SCORE', 640, 532, 14, 'rgba(255,246,227,.72)', 'center', 900);
  text(c, f.score.toLocaleString('en-US'), 640, 562, 42, GOLD, 'center', 900);
  // stamp
  c.save(); c.translate(818, 236); c.rotate(.16);
  c.strokeStyle = f.won ? '#51ff9e' : '#ff7b54'; c.lineWidth = 3.4;
  c.beginPath(); c.roundRect(-108, -24, 216, 48, 9); c.stroke();
  text(c, g.stamp, 0, 1, 17, f.won ? '#51ff9e' : '#ff7b54', 'center', 900);
  c.restore();
  const last = f.stage >= STAGES.length - 1;
  c.fillStyle = '#e85a4f'; c.beginPath(); c.roundRect(420, 604 - 18, 200, 44, 22); c.fill();
  text(c, '↻ FLY AGAIN (R)', 520, 608, 16.5, '#fff', 'center', 900);
  c.fillStyle = 'rgba(255,209,102,.94)'; c.beginPath(); c.roundRect(660, 586, 200, 44, 22); c.fill();
  text(c, f.won && !last ? 'NEXT ROUTE ▶' : 'TITLE (Esc)', 760, 608, 16.5, '#3a1c10', 'center', 900);
}

export function drawPause(c) {
  c.fillStyle = 'rgba(12,8,30,.55)'; c.fillRect(0, 0, W, H);
  panel(c, 440, 262, 400, 196, 22);
  text(c, '⏸ PAUSED', 640, 318, 40, GOLD, 'center', 900);
  text(c, 'P / Esc to resume · R to restart', 640, 368, 18, INK, 'center', 700);
  text(c, 'The mail can wait a moment.', 640, 402, 16, 'rgba(255,246,227,.75)', 'center', 600);
}
