// Emberwing scene renderer: layered pseudo-3D canyon / valley / coast,
// projected rings, hazards, clouds and the mail biplane in chase view.
import { STAGES, clamp } from './world.js';

export const W = 1280, H = 720, HORIZON = 292;
const CX = 640;

export function project(f, x, y, z) {
  const rel = z - f.z, p = 270 / (rel + 270);
  return {
    rel, p,
    sx: CX + (x - f.x) * 720 * p,
    sy: HORIZON + (512 - HORIZON) * p - (y - f.y) * 470 * p,
  };
}
function poly(c, pts, fill) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fillStyle = fill; c.fill();
}
function ridge(c, base, amp, off, seed, color, snow) {
  c.beginPath(); c.moveTo(-40, base);
  for (let x = -40; x <= W + 40; x += 46) {
    const t = (x + off) / 210;
    const h = amp * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + seed) * .7 + Math.sin(t * 4.3 + seed * 2) * .3));
    c.lineTo(x, base - h);
    if (snow && h > amp * .78) { c.lineTo(x + 13, base - h + 16); c.lineTo(x + 24, base - h + 4); }
  }
  c.lineTo(W + 40, base); c.closePath(); c.fillStyle = color; c.fill();
}

export function drawSky(c, f) {
  const st = STAGES[f.stage];
  const g = c.createLinearGradient(0, 0, 0, HORIZON + 90);
  g.addColorStop(0, st.sky[0]); g.addColorStop(.45, st.sky[1]); g.addColorStop(.78, st.sky[2]); g.addColorStop(1, st.sky[3]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (st.night) {
    for (let i = 0; i < 130; i++) {
      const x = (i * 173.3 + 40) % W, y = (i * 97.7) % 250, r = (i % 3) * .7 + .7;
      c.globalAlpha = .35 + (i % 5) * .13; c.fillStyle = '#fff8e0';
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = '#f6ecd2'; c.beginPath(); c.arc(932, 88, 28, 0, 7); c.fill();
    c.fillStyle = st.sky[0]; c.beginPath(); c.arc(920, 80, 25, 0, 7); c.fill();
  }
  const sunX = CX + 250 - f.x * 60, sunY = 60 + st.sunY * 330;
  const glow = c.createRadialGradient(sunX, sunY, 4, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,225,160,.95)'); glow.addColorStop(.18, 'rgba(255,190,110,.55)'); glow.addColorStop(1, 'rgba(255,160,90,0)');
  c.fillStyle = glow; c.fillRect(sunX - 270, sunY - 270, 540, 540);
  c.fillStyle = st.sun; c.beginPath(); c.arc(sunX, sunY, 34, 0, 7); c.fill();
  const par = f.heading * 2.2 + f.z * .012;
  ridge(c, HORIZON + 6, 128, par * .35, 2.1, st.far, !st.night);
  ridge(c, HORIZON + 14, 82, par * .7 + 300, 5.4, st.mid, false);
  // flat-top mesas / headlands on the horizon
  for (let i = 0; i < 6; i++) {
    const mx = ((i * 330 - (f.z * .05 + f.x * 90) % 1980) + 1980) % 1980 - 350;
    const mw = 150 + (i % 3) * 70, mh = 30 + (i % 4) * 11;
    poly(c, [[mx, HORIZON + 16], [mx + 26, HORIZON + 16 - mh], [mx + mw - 26, HORIZON + 16 - mh], [mx + mw, HORIZON + 16]], st.mid);
    c.fillStyle = 'rgba(255,220,180,.28)'; c.fillRect(mx + 26, HORIZON + 14 - mh, mw - 52, 4);
  }
}

export function drawGround(c, f) {
  const st = STAGES[f.stage];
  // perspective ground bands rushing toward the camera
  const band = 240, off = f.z % band;
  for (let i = 14; i >= 0; i--) {
    const z0 = i * band - off, z1 = z0 + band;
    const p0 = 270 / (Math.max(z0, 0) + 270), p1 = 270 / (z1 + 270);
    const y0 = HORIZON + (H + 160 - HORIZON) * p0, y1 = HORIZON + (H + 160 - HORIZON) * p1;
    const seg = Math.floor((f.z + z0) / band);
    c.fillStyle = st.ground[Math.abs(seg) % st.ground.length];
    c.fillRect(0, y1, W, y0 - y1 + 1);
    // field patches either side of the river
    if (i < 11) {
      const cxr = CX - f.x * 260 * p0, cxr1 = CX - f.x * 260 * p1;
      c.fillStyle = st.field[Math.abs(seg) % 2] + '59';
      poly(c, [[cxr - 620 * p0, y0], [cxr - 150 * p0, y0], [cxr1 - 150 * p1, y1], [cxr1 - 620 * p1, y1]], c.fillStyle);
      poly(c, [[cxr + 190 * p0, y0], [cxr + 640 * p0, y0], [cxr1 + 640 * p1, y1], [cxr1 + 190 * p1, y1]], st.field[(Math.abs(seg) + 1) % 2] + '4d');
    }
  }
  // winding river / coastal water ribbon
  for (const [widthMul, col, alpha] of [[1.18, 'rgba(255,255,255,.22)', 1], [1, st.river, .88], [.32, 'rgba(255,255,255,.4)', 1]]) {
    c.globalAlpha = alpha; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath();
    for (let i = 16; i >= 0; i--) {
      const rel = i * 190 - (f.z % 190), p = 270 / (Math.max(rel, 0) + 270);
      const wx = Math.sin((f.z + rel) / 1500 + f.stage * 2) * .55;
      const sx = CX + (wx - f.x * .8) * 640 * p, sy = HORIZON + (H + 130 - HORIZON) * p;
      if (i === 16) c.moveTo(sx, sy); else c.lineTo(sx, sy);
      c.lineWidth = Math.max(1, 40 * p * widthMul);
      c.stroke(); c.beginPath(); c.moveTo(sx, sy);
    }
    c.globalAlpha = 1;
  }
  // canyon walls with strata, converging to the vanishing point
  for (const side of [-1, 1]) {
    const lip = CX + side * (300 - f.x * side * 40);
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const inset = sIdx * 46, drop = sIdx * 62;
      poly(c, [
        [side < 0 ? -60 : W + 60, H + 20],
        [side < 0 ? -60 : W + 60, 300 + drop],
        [lip + side * inset, HORIZON + 26 + sIdx * 10],
        [CX + side * (430 + inset) - f.x * 120, H + 20],
      ], st.wall[sIdx]);
    }
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const t = ((i * 260 - f.z * 1.4) % 1820 + 1820) % 1820 / 1820;
      const x = lip + side * (t * 560), y = HORIZON + 40 + t * t * 430;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * (30 + t * 130), y + 14 + t * 60); c.stroke();
    }
    // trees / cacti / lanterns dotted along the rim
    for (let i = 0; i < 11; i++) {
      const rel = ((i * 470 - f.z) % 1700 + 1700) % 1700, p = 270 / (rel + 270);
      const x = CX + side * (400 + (i % 5) * 95) * (0.42 + p) - f.x * 160 * p;
      const y = HORIZON + (H - HORIZON) * p * .96, s = 42 * p + 3;
      if (st.night) {
        c.fillStyle = '#ffd166'; c.shadowColor = '#ffb35c'; c.shadowBlur = 14 * p + 2;
        c.beginPath(); c.arc(x, y - s, Math.max(1.4, 4.4 * p), 0, 7); c.fill(); c.shadowBlur = 0;
        c.strokeStyle = '#141c38'; c.lineWidth = Math.max(1, 3 * p);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s); c.stroke();
      } else {
        c.fillStyle = st.tree;
        poly(c, [[x - s * .42, y], [x, y - s * 1.7], [x + s * .42, y]], st.tree);
        c.fillRect(x - s * .07, y - s * .25, s * .14, s * .3);
      }
    }
  }
  // runway + windsock near the finish
  const fin = project(f, 0, 0, f.course.finishZ);
  if (fin.rel > -200 && fin.rel < 2400) {
    const wdt = 150 * fin.p + 8, top = HORIZON + (H - HORIZON) * fin.p * .8;
    poly(c, [[fin.sx - wdt, H + 10], [fin.sx - wdt * .32, top], [fin.sx + wdt * .32, top], [fin.sx + wdt, H + 10]], '#3a3f4a');
    c.strokeStyle = '#ffe9a8'; c.lineWidth = Math.max(1, 5 * fin.p); c.setLineDash([18 * fin.p + 2, 14 * fin.p + 2]);
    c.beginPath(); c.moveTo(fin.sx, H); c.lineTo(fin.sx, top); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const t = i / 6, y = top + (H - top) * t * t, ww = wdt * (.32 + .68 * t);
      c.fillStyle = i % 2 ? '#ffd166' : '#7ee8d8';
      c.beginPath(); c.arc(fin.sx - ww, y, 2 + 5 * t * fin.p, 0, 7); c.arc(fin.sx + ww, y, 2 + 5 * t * fin.p, 0, 7); c.fill();
    }
  }
}

function cloud(c, x, y, s, base, alpha) {
  c.fillStyle = 'rgba(90,50,90,' + alpha * .14 + ')';
  c.beginPath(); c.ellipse(x, y + s * .34, s * .95, s * .24, 0, 0, 7); c.fill();
  c.fillStyle = base + alpha + ')';
  for (const [dx, dy, r] of [[0, 0, .62], [-.62, .14, .46], [.62, .12, .5], [-.3, -.26, .44], [.34, -.3, .48], [0, -.42, .4]]) {
    c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill();
  }
  c.beginPath(); c.ellipse(x, y + s * .18, s * 1.02, s * .3, 0, 0, 7); c.fill();
}

export function drawObjects(c, f) {
  const st = STAGES[f.stage];
  const items = [];
  for (const cl of f.course.clouds) {
    let rel = ((cl.z - f.z) % 7200 + 7200) % 7200;
    items.push({ rel, kind: 'cloud', o: cl });
  }
  for (const b of f.course.birds) items.push({ rel: b.z - f.z, kind: 'bird', o: b });
  for (const h of f.course.hazards) if (h.state === 'wait') items.push({ rel: h.z - f.z, kind: h.kind, o: h });
  for (const s of f.course.stars) if (s.state === 'wait') items.push({ rel: s.z - f.z, kind: 'star', o: s });
  for (const r of f.course.rings) if (r.state === 'wait') items.push({ rel: r.z - f.z, kind: 'ring', o: r });
  items.sort((a, b) => b.rel - a.rel);
  const next = f.course.rings.find(r => r.state === 'wait');

  for (const it of items) {
    if (it.rel < (it.kind === 'cloud' ? -60 : 36) || it.rel > 2800) continue;
    const o = it.o;
    if (it.kind === 'cloud') {
      const p = 270 / (it.rel + 270);
      const sx = CX + (o.x - f.x * .5) * 760 * p, sy = HORIZON - 150 * p - (o.y - .8) * 300 * p + Math.sin(f.time * .4 + o.drift) * 4;
      cloud(c, sx, sy, 86 * p * o.s + 6, st.cloud, clamp(.22 + p * .66, 0, .86));
    } else if (it.kind === 'bird') {
      if (it.rel > 1700) continue;
      const pr = project(f, o.x + Math.sin(f.time + o.ph) * .12, o.y + .18, o.z), s = 11 * pr.p + 1.5;
      const flap = Math.sin(f.time * 9 + o.ph) * s * .7;
      c.strokeStyle = 'rgba(30,20,50,.75)'; c.lineWidth = Math.max(1, 2.4 * pr.p); c.lineCap = 'round';
      c.beginPath(); c.moveTo(pr.sx - s, pr.sy - flap); c.quadraticCurveTo(pr.sx - s * .4, pr.sy + s * .3, pr.sx, pr.sy);
      c.quadraticCurveTo(pr.sx + s * .4, pr.sy + s * .3, pr.sx + s, pr.sy - flap); c.stroke();
    } else if (it.kind === 'spire') {
      const base = project(f, o.x, 0, o.z), top = project(f, o.x, o.h, o.z);
      const wdt = 95 * base.p + 3;
      poly(c, [[base.sx - wdt, base.sy + 30 * base.p], [top.sx - wdt * .3, top.sy], [top.sx + wdt * .22, top.sy - 16 * base.p], [base.sx + wdt, base.sy + 30 * base.p]], st.wall[1]);
      poly(c, [[top.sx - wdt * .3, top.sy], [top.sx + wdt * .22, top.sy - 16 * base.p], [base.sx + wdt * .25, base.sy + 30 * base.p], [base.sx - wdt * .1, base.sy + 30 * base.p]], st.wall[2]);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = Math.max(1, 3 * base.p);
      for (let i = 1; i < 4; i++) {
        const y = top.sy + (base.sy - top.sy) * i / 4;
        c.beginPath(); c.moveTo(base.sx - wdt * (1 - i * .16), y); c.lineTo(base.sx + wdt * (1 - i * .16), y - 6 * base.p); c.stroke();
      }
    } else if (it.kind === 'balloon') {
      const pr = project(f, o.x, o.y + Math.sin(f.time * 1.3 + o.z) * .015, o.z), r = 74 * pr.p + 3;
      const cols = [['#e84a5f', '#ffd166'], ['#2fa8d8', '#fff3b0'], ['#7b5ea7', '#ffb3c8']][Math.floor(o.hue * 3) % 3];
      for (let i = 0; i < 6; i++) {
        c.fillStyle = cols[i % 2]; c.beginPath();
        c.ellipse(pr.sx, pr.sy, r * (1 - Math.abs(i - 2.5) * .16), r * 1.12, 0, 0, 7); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(pr.sx - r * .35, pr.sy - r * .45, r * .28, r * .42, -.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(40,25,20,.8)'; c.lineWidth = Math.max(1, 2 * pr.p);
      c.beginPath(); c.moveTo(pr.sx - r * .45, pr.sy + r * .95); c.lineTo(pr.sx - r * .24, pr.sy + r * 1.45);
      c.moveTo(pr.sx + r * .45, pr.sy + r * .95); c.lineTo(pr.sx + r * .24, pr.sy + r * 1.45); c.stroke();
      c.fillStyle = '#8a5a33'; c.fillRect(pr.sx - r * .3, pr.sy + r * 1.42, r * .6, r * .42);
      c.fillStyle = '#fff'; c.font = `700 ${Math.max(6, r * .34)}px system-ui`; c.textAlign = 'center';
      c.fillText('✉', pr.sx, pr.sy + r * 1.76);
    } else if (it.kind === 'star') {
      const pr = project(f, o.x, o.y, o.z), r = (30 + Math.sin(f.time * 5 + o.z) * 5) * pr.p + 2;
      c.save(); c.translate(pr.sx, pr.sy); c.rotate(f.time * 2 + o.z);
      c.shadowColor = '#ffd166'; c.shadowBlur = 22 * pr.p;
      c.fillStyle = '#ffe066'; c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * .45 : r;
        i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath(); c.fill(); c.restore();
    } else if (it.kind === 'ring') {
      const pr = project(f, o.x, o.y, o.z), r = 168 * pr.p + 4, isNext = o === next;
      if (isNext) {
        const beam = c.createLinearGradient(pr.sx, pr.sy - r * 3.4, pr.sx, pr.sy + r * 2.4);
        beam.addColorStop(0, 'rgba(255,209,102,0)'); beam.addColorStop(.5, 'rgba(255,209,102,.34)'); beam.addColorStop(1, 'rgba(255,209,102,0)');
        c.fillStyle = beam; c.fillRect(pr.sx - r * .34, pr.sy - r * 3.4, r * .68, r * 5.8);
      }
      c.save(); c.translate(pr.sx, pr.sy);
      c.shadowColor = isNext ? '#ffb35c' : '#57c8e8'; c.shadowBlur = (isNext ? 34 : 16) * pr.p + 2;
      c.lineWidth = Math.max(2, 17 * pr.p);
      c.strokeStyle = isNext ? '#ffd166' : 'rgba(140,225,245,.9)';
      c.beginPath(); c.ellipse(0, 0, r, r * .94, 0, 0, 7); c.stroke();
      c.shadowBlur = 0; c.lineWidth = Math.max(1, 5 * pr.p); c.strokeStyle = 'rgba(255,255,255,.92)';
      c.beginPath(); c.ellipse(0, 0, r - 9 * pr.p, (r - 9 * pr.p) * .94, 0, 0, 7); c.stroke();
      // chevrons + number plate
      c.fillStyle = isNext ? '#ff8c42' : '#2fa8d8';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + f.time * (isNext ? 1.4 : .5);
        c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r * .94); c.rotate(a + Math.PI / 2);
        const s = Math.max(2, 11 * pr.p);
        poly(c, [[-s, s * .6], [0, -s * .8], [s, s * .6]], c.fillStyle); c.restore();
      }
      if (r > 26) {
        c.fillStyle = 'rgba(20,14,40,.82)';
        c.beginPath(); c.roundRect(-r * .34, -r - 30 * pr.p, r * .68, 34 * pr.p + 8, 8); c.fill();
        c.fillStyle = '#ffe9a8'; c.font = `800 ${Math.max(9, 24 * pr.p)}px system-ui`; c.textAlign = 'center';
        c.fillText('RING ' + o.n, 0, -r - 30 * pr.p + (34 * pr.p + 8) * .72);
      }
      c.restore();
    }
  }
}

export function planeScreen(f) {
  return { x: CX + f.x * 196, y: 528 - f.pitch * 95 + Math.sin(f.time * 2.1) * 3 };
}

export function drawPlane(c, f) {
  const st = STAGES[f.stage], pos = planeScreen(f);
  // ground shadow
  const shY = 668 - f.y * 46;
  c.fillStyle = 'rgba(20,8,20,.34)';
  c.beginPath(); c.ellipse(pos.x + 26, shY, 118 - f.y * 34, 15 - f.y * 4, 0, 0, 7); c.fill();
  // wingtip vapour trails
  for (const side of [-1, 1]) {
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineCap = 'round';
    for (let i = 1; i < f.trail.length; i++) {
      const a = f.trail[i - 1], b = f.trail[i], t = i / f.trail.length;
      c.lineWidth = 1 + t * 5; c.globalAlpha = t * .55;
      c.beginPath();
      c.moveTo(CX + a.x * 196 + side * (168 * Math.cos(a.bank)), 528 - (f.z - a.z) * .16 + side * -168 * Math.sin(a.bank) * .5);
      c.lineTo(CX + b.x * 196 + side * (168 * Math.cos(b.bank)), 528 - (f.z - b.z) * .16 + side * -168 * Math.sin(b.bank) * .5);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  c.save(); c.translate(pos.x, pos.y); c.rotate(-f.bank * .72 + f.roll);
  const bob = Math.sin(f.time * 17) * 1.4;
  // propeller disc (seen through / around the nose)
  c.fillStyle = 'rgba(240,240,255,.16)';
  c.beginPath(); c.ellipse(0, -58 + bob, 58, 62, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0, -58 + bob, 58, 62, 0, f.time * 22, f.time * 22 + 4.4); c.stroke();
  // lower + upper wings with mail stripes
  for (const [wy, ww, wh] of [[26, 356, 30], [-38, 392, 34]]) {
    const wg = c.createLinearGradient(-ww / 2, 0, ww / 2, 0);
    wg.addColorStop(0, '#c73e4e'); wg.addColorStop(.5, '#e85a4f'); wg.addColorStop(1, '#c73e4e');
    c.fillStyle = wg;
    c.beginPath(); c.roundRect(-ww / 2, wy + bob, ww, wh, 16); c.fill();
    c.fillStyle = '#ffd166';
    for (const fx of [-.42, -.3, .3, .42]) c.fillRect(fx * ww - 7, wy + bob + 3, 14, wh - 6);
    c.fillStyle = '#fff3d6'; c.fillRect(-ww / 2 + 12, wy + bob + wh / 2 - 3, ww - 24, 6);
    c.strokeStyle = 'rgba(90,20,30,.55)'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(-ww / 2, wy + bob, ww, wh, 16); c.stroke();
    // navigation lights
    c.fillStyle = '#ff4d4d'; c.shadowColor = '#ff4d4d'; c.shadowBlur = 16;
    c.beginPath(); c.arc(-ww / 2 + 4, wy + bob + wh / 2, 6, 0, 7); c.fill();
    c.fillStyle = '#51ff9e'; c.shadowColor = '#51ff9e';
    c.beginPath(); c.arc(ww / 2 - 4, wy + bob + wh / 2, 6, 0, 7); c.fill(); c.shadowBlur = 0;
  }
  // struts
  c.strokeStyle = '#7a4a2b'; c.lineWidth = 6; c.lineCap = 'round';
  for (const sx of [-128, -64, 64, 128]) { c.beginPath(); c.moveTo(sx, -8 + bob); c.lineTo(sx * .92, 28 + bob); c.stroke(); }
  // fuselage (rear three-quarter)
  const fg = c.createLinearGradient(-46, 0, 46, 0);
  fg.addColorStop(0, '#a83240'); fg.addColorStop(.5, '#f0714f'); fg.addColorStop(1, '#a83240');
  c.fillStyle = fg;
  c.beginPath(); c.ellipse(0, 6 + bob, 47, 86, 0, 0, 7); c.fill();
  c.fillStyle = '#ffe3b3'; c.beginPath(); c.ellipse(0, -50 + bob, 24, 27, 0, 0, 7); c.fill();
  c.fillStyle = '#2b2f3a'; c.beginPath(); c.ellipse(0, -66 + bob, 17, 12, 0, 0, 7); c.fill();
  // cockpit + pilot + scarf
  c.fillStyle = '#26304a'; c.beginPath(); c.ellipse(0, -16 + bob, 27, 31, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(160,225,255,.75)'; c.beginPath(); c.ellipse(-8, -26 + bob, 12, 16, -.5, 0, 7); c.fill();
  c.fillStyle = '#8a5a33'; c.beginPath(); c.arc(0, -2 + bob, 15, 0, 7); c.fill();
  c.fillStyle = '#5e3a1e'; c.beginPath(); c.arc(0, -8 + bob, 15.5, Math.PI, 7); c.fill();
  c.fillStyle = '#ffd166'; c.fillRect(-15, -10 + bob, 30, 5);
  c.strokeStyle = '#3fb6b2'; c.lineWidth = 8;
  c.beginPath(); c.moveTo(10, 4 + bob);
  c.quadraticCurveTo(38 + Math.sin(f.time * 9) * 8, 22 + bob, 30 + Math.sin(f.time * 7 + 2) * 14, 52 + bob); c.stroke();
  // mail sacks + roundel
  c.fillStyle = '#e8d9b0';
  c.beginPath(); c.ellipse(-34, 34 + bob, 17, 21, .3, 0, 7); c.ellipse(34, 34 + bob, 17, 21, -.3, 0, 7); c.fill();
  c.fillStyle = '#c73e4e'; c.font = '800 17px system-ui'; c.textAlign = 'center';
  c.fillText('✉', -34, 40 + bob); c.fillText('✉', 34, 40 + bob);
  c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(0, 38 + bob, 17, 0, 7); c.fill();
  c.fillStyle = '#2fa8d8'; c.beginPath(); c.arc(0, 38 + bob, 12, 0, 7); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, 38 + bob, 6, 0, 7); c.fill();
  // tailplane + rudder with stripes
  c.fillStyle = '#e85a4f';
  c.beginPath(); c.roundRect(-92, 74 + bob, 184, 24, 11); c.fill();
  c.fillStyle = '#ffd166'; c.fillRect(-92, 82 + bob, 184, 7);
  poly(c, [[-9, 52 + bob], [9, 52 + bob], [13, 104 + bob], [-13, 104 + bob]], '#c73e4e');
  c.fillStyle = '#fff3d6'; c.fillRect(-11, 76 + bob, 22, 8);
  // landing gear
  c.strokeStyle = '#333a4a'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(-26, 52 + bob); c.lineTo(-44, 92 + bob); c.moveTo(26, 52 + bob); c.lineTo(44, 92 + bob); c.stroke();
  for (const sx of [-48, 48]) {
    c.fillStyle = '#22262f'; c.beginPath(); c.arc(sx, 98 + bob, 15, 0, 7); c.fill();
    c.fillStyle = '#cfd6e4'; c.beginPath(); c.arc(sx, 98 + bob, 6, 0, 7); c.fill();
  }
  c.restore();
  // speed streaks + particles
  if (f.speed > 175) {
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const a = (i * 2.399) % 6.283, r0 = 300 + ((i * 137 + f.time * 900) % 320);
      c.beginPath();
      c.moveTo(CX + Math.cos(a) * r0, 380 + Math.sin(a) * r0 * .62);
      c.lineTo(CX + Math.cos(a) * (r0 + 54), 380 + Math.sin(a) * (r0 + 54) * .62);
      c.stroke();
    }
  }
  for (const p of f.particles) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1); c.fillStyle = p.color;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  if (f.flash > 0) { c.fillStyle = `rgba(255,60,40,${f.flash * .22})`; c.fillRect(0, 0, W, H); }
  void st;
}
