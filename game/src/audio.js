// Procedural WebAudio: engine hum, wind, chimes and thuds. No audio files.
let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0; engineGain.connect(ctx.destination);
  engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 72;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  engine.connect(filter); filter.connect(engineGain); engine.start();
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  wind.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination); wind.start();
}
export function setEngine(throttle, speed, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(58 + throttle * 86, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.035 : 0, t, 0.15);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.05, speed / 5200) : 0, t, 0.2);
}
function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  ring(combo) { const b = 660 + Math.min(combo, 8) * 55; tone(b, .35, 'sine', .14); tone(b * 1.5, .45, 'sine', .1, .07); tone(b * 2, .5, 'triangle', .07, .14); },
  star() { tone(1180, .22, 'triangle', .1); tone(1760, .3, 'sine', .07, .06); },
  miss() { tone(220, .3, 'triangle', .08, 0, -90); },
  hit() { tone(90, .4, 'sawtooth', .16, 0, -45); tone(55, .5, 'square', .1, .02, -20); },
  roll() { tone(320, .45, 'sine', .07, 0, 520); },
  click() { tone(840, .08, 'triangle', .06); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .55, 'triangle', .11, i * .13)); },
  over() { [392, 330, 262].forEach((f, i) => tone(f, .5, 'triangle', .1, i * .18)); },
};
export function toggleMute() {
  muted = !muted;
  if (ctx && muted) { engineGain.gain.value = 0; windGain.gain.value = 0; }
  return muted;
}
