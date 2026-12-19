// The three pairs of wings from the client, plus halo and spiral, drawn flat and lit from the star between them.
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;

export class Wings {
  kind = 'Feather'; open = 0; size = 1; beat = 1;
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); }
  resize(w, h) { const k = this.k = Math.min(1.5, devicePixelRatio || 1, 1900 / w); this.w = w; this.h = h; this.canvas.width = w * k; this.canvas.height = h * k; }
  clear() { if (this.empty) return; this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.canvas.width, this.canvas.height); this.empty = true; }

  /** {@code at}: where they grow from, {@code span}: how far one wing reaches, both in page pixels. */
  draw(at, span, time, a, b) {
    if (this.open < .004) return this.clear();
    const c = this.c; this.empty = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.phase = (this.phase ?? 0) + 0; const flap = Math.sin(time * 2.1 * this.beat) * .5 + Math.sin(time * 2.1 * this.beat - .9) * .5;
    for (const side of [-1, 1]) {
      c.setTransform(side * this.k * span, 0, 0, this.k * span, at[0] * this.k, at[1] * this.k);
      if (this.kind === 'Feather') this.feather(c, flap, a, b); else if (this.kind === 'Fairy') this.fairy(c, flap, time, a, b); else if (this.kind === 'Dragon') this.dragon(c, flap, a, b);
    }
    if (this.kind === 'Halo') this.spiral(c, at, span, time, a, b);
    c.globalAlpha = 1;
  }

  feather(c, flap, a, b) {
    const o = this.open, lift = -.5 - flap * .16, arm = t => { const x = t * .5 * (.25 + .75 * o), y = -Math.sin(t * 2.2) * .26 * (1 + flap * .12); return [x * Math.cos(lift * .35) + y * Math.sin(lift * .1), y + x * Math.sin(lift * .35)]; };
    const row = (n, long, wide, start, end, bright, t0, t1) => {
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), [x, y] = arm(mix(t1, t0, f)), turn = mix(start, end, f ** .85) + flap * .13 * (1 - f) + (1 - o) * mix(1.5, .4, f), l = long * (1 - .56 * f ** 1.25) * (.55 + .45 * o), w = wide * (1 - .25 * f);
        c.save(); c.translate(x, y); c.rotate(turn);
        const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(bright, '#ffffff'); g.addColorStop(mix(bright, 1, .6), b); g.addColorStop(1, a);
        c.globalAlpha = clamp(o * 1.6 - f * .4); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w * .25); c.bezierCurveTo(l * .3, -w * .95, l * .82, -w * .7, l, w * .12); c.bezierCurveTo(l * .8, w * .62, l * .3, w * .6, 0, w * .25); c.closePath();
        c.shadowColor = 'rgb(0 0 0 / .42)'; c.shadowBlur = 12; c.shadowOffsetY = 2; c.fill(); c.shadowColor = 'transparent';
        c.globalAlpha *= .3; c.strokeStyle = a; c.lineWidth = .003; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * .5, -w * .12, l * .95, w * .1); c.stroke();
        c.restore();
      }
    };
    row(19, .98, .105, -.5, 1.62, .3, 0, 1); row(17, .7, .1, -.46, 1.56, .42, 0, .98); row(15, .46, .088, -.42, 1.5, .55, 0, .96); row(13, .27, .07, -.38, 1.4, .72, 0, .94); row(11, .13, .052, -.3, 1.25, .9, 0, .92);
  }

  fairy(c, flap, time, a, b) {
    const o = this.open, lobe = (len, wide, turn, scale) => {
      c.save(); c.rotate(turn); c.scale(scale, 1); const path = new Path2D(`M0 0C${len * .12} ${-wide * .9} ${len * .62} ${-wide * 1.25} ${len * .93} ${-wide * .55}C${len * 1.12} ${-wide * .05} ${len * .86} ${wide * .62} ${len * .5} ${wide * .5}C${len * .24} ${wide * .42} ${len * .06} ${wide * .2} 0 0Z`);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, len * 1.05); g.addColorStop(0, '#ffffffd0'); g.addColorStop(.4, a + '55'); g.addColorStop(.8, b + '66'); g.addColorStop(1, '#ffffff99'); c.globalAlpha = clamp(o * 1.5); c.fillStyle = g; c.fill(path);
      c.save(); c.clip(path); c.strokeStyle = '#ffffff'; c.lineWidth = .0035; c.globalAlpha *= .5; c.beginPath();
      for (let i = 0; i < 8; i++) { const y = mix(-1.05, .55, i / 7) * wide; c.moveTo(0, 0); c.quadraticCurveTo(len * .42, y * .45, len * 1.02, y); if (i % 2) { c.moveTo(len * .45, y * .4); c.quadraticCurveTo(len * .7, y * .4, len * .95, y * .62); } } c.stroke();
      const s = ((time * .16) % 1.6 - .3) * len, shine = c.createLinearGradient(s, -wide, s + len * .34, -wide * .4); shine.addColorStop(0, '#ffffff00'); shine.addColorStop(.5, '#ffffff70'); shine.addColorStop(1, '#ffffff00'); c.globalAlpha = o; c.globalCompositeOperation = 'lighter'; c.fillStyle = shine; c.fillRect(0, -wide * 1.5, len * 1.2, wide * 3); c.restore();
      c.globalAlpha = o; c.strokeStyle = '#fff'; c.lineWidth = .009; c.shadowColor = a; c.shadowBlur = 24; c.stroke(path); c.restore();
    };
    const open = mix(.12, 1, o) * (1 + flap * .07); lobe(.62, .27, .72 + flap * .1 + (1 - o) * .6, open); lobe(.96, .42, -.5 - flap * .09 - (1 - o) * .7, open);
  }

  dragon(c, flap, a, b) {
    const o = this.open, fold = 1 - o, elbow = [.3 * mix(.5, 1, o), -.34 - flap * .04], wrist = [.5 * mix(.4, 1, o), -.5 - flap * .09];
    const tips = [[1.06, -.32], [.98, .12], [.74, .42], [.42, .52]].map(([x, y], i) => [x * mix(.36, 1, o) + flap * .03 * (3 - i), y + fold * .35 + flap * .1 * (1 - i * .22)]);
    const hip = [.04, .24], all = [...tips, hip], skin = c.createRadialGradient(0, 0, .05, .1, 0, 1.1); skin.addColorStop(0, b); skin.addColorStop(.5, a); skin.addColorStop(1, a + 'b0');
    c.globalAlpha = clamp(o * 1.6) * .93; c.beginPath(); c.moveTo(0, 0); c.lineTo(...elbow); c.lineTo(...wrist); c.quadraticCurveTo(.86 * mix(.4, 1, o), -.52, ...tips[0]);
    for (let i = 0; i < all.length - 1; i++) { const [p, q] = [all[i], all[i + 1]], pull = i === 3 ? .2 : .36, mx = mix((p[0] + q[0]) / 2, wrist[0] * .8, pull), my = mix((p[1] + q[1]) / 2, wrist[1] * .4, pull); c.quadraticCurveTo(mx, my, ...q); } c.closePath(); c.fillStyle = skin; c.shadowColor = 'rgb(0 0 0 / .4)'; c.shadowBlur = 18; c.fill(); c.shadowColor = 'transparent';
    c.globalAlpha *= .22; c.strokeStyle = '#fff'; c.lineWidth = .004; c.beginPath(); for (let i = 0; i < 3; i++) for (let k = 1; k < 5; k++) { const p = [mix(wrist[0], tips[i][0], k / 5), mix(wrist[1], tips[i][1], k / 5)], q = [mix(wrist[0], tips[i + 1][0], k / 5), mix(wrist[1], tips[i + 1][1], k / 5)]; c.moveTo(...p); c.quadraticCurveTo(mix(p[0], q[0], .5) * .96, mix(p[1], q[1], .5) - .02, ...q); } c.stroke();
    const bone = (p, q, w0, w1, bend = .05) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (p[0] + q[0]) / 2 - nx * bend, my = (p[1] + q[1]) / 2 - ny * bend; c.beginPath(); c.moveTo(p[0] + nx * w0, p[1] + ny * w0); c.quadraticCurveTo(mx + nx * (w0 + w1) / 2, my + ny * (w0 + w1) / 2, q[0] + nx * w1, q[1] + ny * w1); c.lineTo(q[0] - nx * w1, q[1] - ny * w1); c.quadraticCurveTo(mx - nx * (w0 + w1) / 2, my - ny * (w0 + w1) / 2, p[0] - nx * w0, p[1] - ny * w0); c.closePath(); c.fill(); };
    c.globalAlpha = clamp(o * 2); const g = c.createLinearGradient(0, 0, 1, 0); g.addColorStop(0, '#fff'); g.addColorStop(.6, b); g.addColorStop(1, a); c.fillStyle = g; tips.forEach((t, i) => bone(wrist, t, .015, .002, .05 - i * .012)); bone([0, 0], elbow, .032, .026, .04); bone(elbow, wrist, .027, .018, .015);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(wrist[0] - .02, wrist[1]); c.quadraticCurveTo(wrist[0] - .02, wrist[1] - .1, wrist[0] + .06, wrist[1] - .14); c.quadraticCurveTo(wrist[0] + .015, wrist[1] - .07, wrist[0] + .022, wrist[1]); c.fill();
  }

  /** Ribbons that climb around the star, and the ring that floats above it. */
  spiral(c, at, span, time, a, b) {
    c.setTransform(this.k * span, 0, 0, this.k * span, at[0] * this.k, at[1] * this.k); c.lineCap = 'butt';
    const o = this.open;
    for (let n = 0; n < 3; n++) for (let i = 0; i < 110; i++) {
      const u = i / 110; if (u > o * 1.1) break; const w = t => { const g = t * 7.5 + n * TAU / 3 + time * 1.5; return [Math.cos(g) * .52 * (.82 + .18 * Math.sin(t * 3)), mix(.72, -.56, t) + Math.sin(g) * .075, Math.sin(g)]; }, p = w(u), q = w(u + 1 / 110);
      c.globalAlpha = Math.sin(u * Math.PI) * (.3 + .7 * (p[2] * .5 + .5)); c.strokeStyle = n === 1 ? '#fff' : n ? b : a; c.lineWidth = .012 + .022 * (p[2] * .5 + .5); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0] + (q[0] - p[0]) * .12, q[1] + (q[1] - p[1]) * .12); c.stroke();
    }
    c.globalAlpha = o; c.shadowColor = a; c.shadowBlur = 40; c.strokeStyle = '#fff'; c.lineWidth = .026; c.beginPath(); c.ellipse(0, -.6 + Math.sin(time * 1.6) * .012, .3 * o, .065 * o, 0, 0, TAU); c.stroke(); c.shadowColor = 'transparent'; c.globalCompositeOperation = 'source-over';
  }
}
