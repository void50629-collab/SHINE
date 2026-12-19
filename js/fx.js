// Everything small that moves: the air of each theme, bursts where you click, and the trail behind your cursor.
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

function sprite(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.translate(size / 2, size / 2); draw(x, size / 2); return c; }
const starPath = (x, r) => { x.beginPath(); x.moveTo(0, -r); for (let i = 0; i < 4; i++) { const a = i * TAU / 4, b = a + TAU / 4; x.quadraticCurveTo(Math.sin(a + TAU / 8) * r * .1, -Math.cos(a + TAU / 8) * r * .1, Math.sin(b) * r, -Math.cos(b) * r); } x.closePath(); };
const heartPath = (x, r) => { x.beginPath(); x.moveTo(0, r * .8); x.bezierCurveTo(-r * 1.4, -r * .15, -r * .7, -r * 1.05, 0, -r * .35); x.bezierCurveTo(r * .7, -r * 1.05, r * 1.4, -r * .15, 0, r * .8); };

export class Fx {
  list = []; air = []; kind = 'Fireflies'; amount = 1; trail = 'Shine'; trailOn = true; airOn = true;
  constructor(canvas, back) { this.canvas = canvas; this.back = back; this.front = canvas.getContext('2d'); this.behind = back.getContext('2d'); }
  size(w, h) { this.w = w; this.h = h; for (const c of [this.canvas, this.back]) { c.width = w; c.height = h; } this.fill(); }
  tint(a, b) {
    const halo = (x, r, col, k) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col + k); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); };
    const lit = (shape, c) => sprite(64, (x, r) => { halo(x, r, c, '88'); shape(x, r * .62); const g = x.createLinearGradient(0, -r * .6, 0, r * .6); g.addColorStop(0, '#fff'); g.addColorStop(1, c); x.fillStyle = g; x.fill(); });
    this.s = {
      dot: [a, b].map(c => sprite(64, (x, r) => { halo(x, r, c, 'aa'); x.beginPath(); x.arc(0, 0, r * .2, 0, TAU); x.fillStyle = '#fff'; x.fill(); })),
      star: [a, b].map(c => lit(starPath, c)), heart: [a, b].map(c => lit(heartPath, c)),
      petal: [a, b].map(c => sprite(40, (x, r) => { x.beginPath(); x.moveTo(0, -r * .9); x.bezierCurveTo(r * .9, -r * .4, r * .6, r * .7, 0, r * .9); x.bezierCurveTo(-r * .6, r * .7, -r * .9, -r * .4, 0, -r * .9); const g = x.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffffffcc'); g.addColorStop(1, c + 'cc'); x.fillStyle = g; x.fill(); })),
      flake: [a, b].map(() => sprite(32, (x, r) => halo(x, r, '#ffffff', 'ee'))),
    };
    this.a = a; this.b = b;
  }
  setAir(kind) { if (kind === this.kind && this.air.length) return; this.kind = kind; this.air.forEach(p => p.old = p.kind ?? kind); this.fill(); }
  fill() {
    const n = Math.round(Math.min(90, this.w * this.h / 15000) * this.amount);
    this.air = Array.from({ length: n }, (_, i) => Object.assign(this.air[i] || { x: Math.random() * this.w, y: Math.random() * this.h, z: rnd(.35, 1), r: Math.random() * TAU, c: i & 1 }, {}));
  }
  burst(x, y, style = 'Stars', size = 1, count = 14) {
    const add = (type, v, life, s, more) => { const a = rnd(0, TAU), k = rnd(.35, 1) * v; this.list.push({ type, x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, life: life * rnd(.7, 1.1), t: 0, s: s * rnd(.6, 1.2) * size, r: rnd(0, TAU), w: rnd(-5, 5), c: Math.random() < .5 ? 0 : 1, g: 0, ...more }); };
    if (style === 'Stars') for (let i = 0; i < count; i++) add('star', 420 * size, .9, 30);
    if (style === 'Hearts') for (let i = 0; i < count; i++) add('heart', 260 * size, 1.2, 30, { g: -190, w: rnd(-.8, .8), r: rnd(-.4, .4) });
    if (style === 'Sparks') for (let i = 0; i < count * 2.2; i++) add('line', 760 * size, .6, 2.2, { g: 720 });
    if (style === 'Nova') { for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; this.list.push({ type: 'dot', x, y, vx: Math.cos(a) * 420 * size, vy: Math.sin(a) * 420 * size, life: .8, t: 0, s: 20 * size, r: 0, w: 0, c: i & 1, g: 0 }); } }
    this.list.push({ type: 'ring', x, y, vx: 0, vy: 0, life: style === 'Nova' ? .85 : .5, t: 0, s: (style === 'Nova' ? 190 : 80) * size, r: 0, w: 0, c: 0, g: 0 });
    if (this.list.length > 700) this.list.splice(0, this.list.length - 700);
  }
  follow(x, y, moved) {
    if (!this.trailOn || moved < 1) return;
    this.gap = (this.gap || 0) + moved; if (this.gap < 13) return; this.gap = 0;
    const k = { Shine: 'dot', Stars: 'star', Flames: 'dot', Hearts: 'heart', Notes: 'star', Snow: 'flake' }[this.trail] || 'dot';
    this.list.push({ type: k, x: x + rnd(-4, 4), y: y + rnd(-4, 4), vx: rnd(-18, 18), vy: rnd(-18, 18), life: .75, t: 0, s: k === 'dot' ? rnd(12, 22) : rnd(12, 20), r: rnd(0, TAU), w: rnd(-2, 2), c: Math.random() < .5 ? 0 : 1, g: this.trail === 'Flames' ? -160 : 34 });
  }
  frame(dt, time, scrolled) {
    const { w, h, s } = this; let c = this.front; if (this.busy) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); } c = this.behind; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, w, h);
    const put = (img, x, y, size, turn, alpha, flat = 1) => { if (alpha <= .01) return; const C = Math.cos(turn) * size / img.width, S = Math.sin(turn) * size / img.width; c.setTransform(C, S, -S * flat, C * flat, x, y); c.globalAlpha = alpha; c.drawImage(img, -img.width / 2, -img.height / 2); };
    c.globalCompositeOperation = 'lighter';
    if (this.airOn) for (const p of this.air) {
      const k = this.kind, z = p.z; let vx = 0, vy = 0;
      if (k === 'Snow') { vx = Math.sin(time * .6 + p.r) * 22; vy = 46; } else if (k === 'Petals') { vx = 34 + Math.sin(time * .9 + p.r) * 30; vy = 42; } else if (k === 'Rain') { vx = -90; vy = 1050; }
      else if (k === 'Embers') { vx = Math.sin(time * 1.3 + p.r) * 26; vy = -64; } else if (k === 'Fireflies') { vx = Math.sin(time * .5 + p.r * 3) * 24; vy = Math.cos(time * .4 + p.r * 5) * 20; } else { vx = 5; vy = -5; }
      p.x += vx * z * dt; p.y += vy * z * dt - scrolled * z * .55;
      if (p.x < -30) p.x += w + 60; if (p.x > w + 30) p.x -= w + 60; if (p.y < -30) p.y = h + 30 - (-30 - p.y) % (h + 60); if (p.y > h + 30) p.y = -30 + (p.y - h - 30) % (h + 60);
      if (k === 'Snow') put(s.flake[0], p.x, p.y, 13 * z, 0, .75 * z);
      else if (k === 'Petals') put(s.petal[p.c], p.x, p.y, 19 * z, time * .8 * (p.c ? 1 : -1) + p.r, .75, .35 + .65 * Math.abs(Math.sin(time * 1.3 + p.r)));
      else if (k === 'Rain') { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .3 * z; c.strokeStyle = this.a; c.lineWidth = 1.3 * z; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + 5 * z, p.y - 46 * z); c.stroke(); }
      else if (k === 'Stardust') put(s.star[p.c], p.x, p.y, 20 * z, 0, .75 * Math.abs(Math.sin(time * (.5 + z * .5) + p.r)) ** 2);
      else put(s.dot[p.c], p.x, p.y, (k === 'Embers' ? 13 : 19) * z, 0, .25 + .7 * Math.abs(Math.sin(time * (k === 'Embers' ? 2 : .8) + p.r)) ** 2);
    }
    c = this.front; c.globalCompositeOperation = 'lighter'; this.busy = this.list.length > 0;
    for (const p of this.list) {
      p.t += dt; const u = p.t / p.life; if (u >= 1) continue;
      const slow = Math.exp(-dt * (p.type === 'line' ? 1.4 : 3.2)); p.vx *= slow; p.vy = p.vy * slow + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt;
      const fade = 1 - u * u;
      if (p.type === 'ring') { const e = 1 - (1 - u) ** 3; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - u) * .9; c.strokeStyle = this.b; c.lineWidth = 1 + 7 * (1 - u); c.beginPath(); c.arc(p.x, p.y, p.s * e, 0, TAU); c.stroke(); }
      else if (p.type === 'line') { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = fade; c.strokeStyle = p.c ? this.b : '#fff'; c.lineWidth = p.s * (1 - u * .6); c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); c.stroke(); }
      else put(s[p.type][p.c], p.x, p.y, p.s * (1 - u * .45), p.r, fade);
    }
    this.list = this.list.filter(p => p.t < p.life);
  }
}
