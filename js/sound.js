// Small sounds, made on the spot. Off until you switch them on.
let ctx, out;
export const sound = { on: false };
export function toggleSound() {
  sound.on = !sound.on;
  if (sound.on && !ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .22; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination); }
  if (sound.on) ctx.resume();
  return sound.on;
}
function tone(freq, time, length, volume, type = 'sine', to = freq) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + time; o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + length); o.connect(g).connect(out); o.start(t); o.stop(t + length + .05);
}
function air(time, length, volume, from, to) {
  const n = ctx.sampleRate * length | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + time; s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length); g.gain.value = volume; s.connect(f).connect(g).connect(out); s.start(t);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26], note = i => 293.66 * 2 ** (SCALE[i % 12] / 12);
const play = {
  on: () => { tone(880, 0, .12, .25); tone(1320, .05, .18, .2); }, off: () => { tone(880, 0, .1, .2); tone(587, .05, .16, .2); }, tick: () => tone(1500, 0, .04, .12),
  theme: i => { air(0, 1.1, .5, 300, 3800); [0, 4, 7].forEach((s, k) => tone(note(i) * 2 ** (s / 12), .05 + k * .07, 1.3, .16)); },
  jump: () => { air(0, .18, .3, 500, 1400); tone(440, 0, .5, .1, 'sine', 660); }, hit: () => { tone(170, 0, .16, .7, 'triangle', 60); air(0, .12, .7, 2600, 700); tone(1174, .04, .5, .12); tone(1760, .07, .6, .08); }, swing: () => air(0, .2, .35, 900, 2600),
};
export const sfx = (name, arg) => { if (sound.on) play[name](arg); };
