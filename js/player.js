// The character on the island, what it wears, and the sparks it makes.
// Wings, halo, orbit, cape and swings use the same shapes and numbers as the SHINE client.
import { Mesh, MAT, STAR, TREES, floorAt } from './island.js?v=5';
import { clamp, mix, smooth, outCubic, hash, ease, identity, translate, rotX, rotY, rotZ, chain, apply, mul } from './math.js?v=5';

const PX = .0586, TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
const WHITE = [1, 1, 1], BLACK = [0, 0, 0];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Screen color to light, with an alpha and a brightness. */
const lin = (c, a = 1, power = 1) => [c[0] ** 2.2 * power, c[1] ** 2.2 * power, c[2] ** 2.2 * power, a];
const srgb = c => c.map(v => clamp(v) ** (1 / 2.2));

// ------------------------------------------------------------------ the model

function part(mesh, bone, w, h, d, ox, oy, oz, paint, s = PX) {
  for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    if (x && y && z && x < w - 1 && y < h - 1 && z < d - 1) continue;
    const sides = [x === w - 1, x === 0, y === h - 1, y === 0, z === d - 1, z === 0];
    for (let n = 0; n < 6; n++) {
      if (!sides[n]) continue;
      const c = paint(x, y, z, n); if (!c) continue;
      const k = .94 + .12 * hash(x + bone * 9, y, z), q = (a, b, e) => mesh.put((ox + x + a) * s, (oy + y + b) * s, (oz + z + e) * s, c[0] * k, c[1] * k, c[2] * k, 255, n, c[3] || 0, bone, hash(x, y, z) * 255);
      if (n === 0) { q(1, 0, 0); q(1, 1, 0); q(1, 1, 1); q(1, 0, 1); } else if (n === 1) { q(0, 0, 0); q(0, 0, 1); q(0, 1, 1); q(0, 1, 0); }
      else if (n === 2) { q(0, 1, 0); q(0, 1, 1); q(1, 1, 1); q(1, 1, 0); } else if (n === 3) { q(0, 0, 0); q(1, 0, 0); q(1, 0, 1); q(0, 0, 1); }
      else if (n === 4) { q(0, 0, 1); q(1, 0, 1); q(1, 1, 1); q(0, 1, 1); } else { q(0, 0, 0); q(0, 1, 0); q(1, 1, 0); q(1, 0, 0); }
      mesh.quad();
    }
  }
}

const HOOD = [66, 64, 80], DARK = [44, 42, 56], SKIN = [226, 178, 148], PANTS = [74, 78, 104], SHOE = [38, 37, 48], LIT = [255, 255, 255, MAT.TRIM], STEEL = [214, 218, 232];
const emblem = (x, y, cy) => (x === 3 || x === 4) && y >= cy - 2 && y <= cy + 1 || x >= 2 && x <= 5 && (y === cy || y === cy - 1);

export function buildPlayer() {
  const m = new Mesh();
  // head, with the hood around the face
  part(m, 0, 8, 8, 8, -4, 0, -4, (x, y, z, n) => {
    if (n === 5 && x > 0 && x < 7 && y < 7) {
      if (y === 6 || y === 5 && (x < 3 || x === 5)) return [58, 42, 38];
      if (y === 3 && (x === 1 || x === 6)) return [250, 250, 255];
      if (y === 3 && (x === 2 || x === 5)) return LIT;
      if (y === 1 && (x === 3 || x === 4)) return [196, 134, 112];
      return SKIN;
    }
    return n === 3 ? DARK : HOOD;
  });
  part(m, 0, 10, 9, 9, -5, -.35, -4.2, (x, y, z, n) => n === 5 ? (x === 0 || x === 9 || y === 8 ? HOOD : null) : n === 3 ? null : z === 0 || y === 0 || n === 2 && (x === 4 || x === 5) || n === 4 && (y > 6 && (x === 4 || x === 5) || y === 1) ? DARK : n === 4 && emblem(x - 1, y, 4) ? LIT : HOOD, PX * 1.02);
  part(m, 1, 8, 12, 4, -4, -12, -2, (x, y, z, n) => {
    if ((n === 5 || n === 4) && emblem(x, y, 8)) return LIT;
    if (y === 0) return DARK;
    if (n === 5 && y > 1 && y < 5 && x > 0 && x < 7) return DARK;
    return HOOD;
  });
  for (const [bone] of [[2], [3]]) part(m, bone, 4, 12, 4, -2, -10, -2, (x, y) => y < 2 ? SKIN : y === 3 ? LIT : y === 2 ? DARK : HOOD);
  for (const bone of [4, 5]) part(m, bone, 4, 12, 4, -2, -12, -2, (x, y, z, n) => y === 0 ? [232, 232, 240] : y < 3 ? SHOE : y === 3 ? LIT : PANTS);
  // sword: grip, guard and a blade with a glowing core
  part(m, 6, 1, 5, 1, -.5, -2, -.5, () => [70, 48, 42]);
  part(m, 6, 5, 1, 2, -2.5, 3, -1, () => [96, 96, 116]);
  part(m, 6, 3, 14, 1, -1.5, 4, -.5, (x, y) => y === 13 && x !== 1 ? null : x === 1 ? LIT : STEEL);

  // the training dummy
  part(m, 7, 10, 2, 10, -5, 0, -5, (x, y) => y ? [118, 116, 132] : [84, 82, 98]);
  part(m, 7, 2, 14, 2, -1, 2, -1, () => [104, 76, 56]);
  const sack = (x, y, z, n) => [186, 150, 106, MAT.HIT], band = [120, 74, 60, MAT.HIT];
  part(m, 8, 8, 12, 5, -4, 12, -2.5, (x, y, z, n) => y === 2 || y === 9 ? band : n === 4 && emblem(x, y - 1, 5) ? [236, 226, 206, MAT.HIT] : sack());
  part(m, 8, 22, 2, 2, -11, 20, -1, () => [112, 82, 60, MAT.HIT]);
  part(m, 8, 7, 7, 7, -3.5, 24.5, -3.5, (x, y, z, n) => n === 4 && (y === 4 && (x === 1 || x === 5) || y === 2 && x > 1 && x < 5) ? [72, 48, 44, MAT.HIT] : y === 0 ? band : sack());
  return m;
}

/** Where the dummy stands. */
export const DUMMY = [0, 0, -2.1];
const SOLID = [[...TREES[0], .85], [...TREES[1], .75], [-4.6, 4.9, .6], [4.6, 4.9, .6], [-6.6, -1.6, .6], [6.5, 1.2, .6]];

// ------------------------------------------------------------------ the player

export class Player {
  pos = [0, 0, 1.6]; vel = [0, 0, 0]; yaw = 0; look = [0, 0]; ground = true; walk = 0; speed = 0; swing = 1; hop = 0;
  beat = 0; orbit = 0; time = 0; sparks = []; rings = []; tilt = 0; tiltV = 0; trailed = 0; fell = 0; land = 0;
  bones = Array.from({ length: 16 }, identity);
  show = { wings: 1, halo: 0, orbit: 0, cape: 0, sword: 1, dummy: 0 };
  tint = { a: [1, .6, .15], b: [1, .76, .3] };

  constructor(world) { this.world = world; this.mesh = world.upload(buildPlayer()); this.mesh.bones = this.bones; }

  jump(mods) { if (!this.ground) return false; this.vel[1] = 8.6; this.ground = false; this.ring(mods, 'Jump'); return true; }
  ring(mods, when) {
    const m = mods['Jump Rings'];
    if (m.on && (m.set.When === 'Jump and land' || m.set.When === when)) this.rings.push({ p: [this.pos[0], Math.max(this.floor(), -30) + .05, this.pos[2]], age: 0, life: m.set.Duration, size: m.set.Size, kind: m.set.Style });
    if (Math.hypot(this.pos[0], this.pos[2]) < 6) this.world.pulse = Math.hypot(this.pos[0], this.pos[2]) * .5;
  }
  strike(mods) {
    if (this.swing < .55) return false;
    this.swing = 0; const near = this.show.dummy > .5 && Math.hypot(this.pos[0] - DUMMY[0], this.pos[2] - DUMMY[2]) < 3;
    if (near) setTimeout(() => this.hit(mods), 110);
    return near;
  }
  hit(mods) {
    this.tiltV = -5.5; this.world.look.flash = mods['Hit Color'].on ? 1.25 : .8;
    this.burst(mods, [DUMMY[0], 1.35, DUMMY[2] + .25]);
  }
  burst(mods, at) {
    const m = mods['Hit Effects']; if (!m.on) return;
    const n = m.set.Amount, size = m.set.Size / 100, kind = m.set.Style, { a, b } = this.tint;
    for (let i = 0; i < n * (kind === 'Sparks' ? 2 : 1); i++) {
      const r = Math.random(), t = Math.random() * TAU, up = Math.random() * 2 - .4, v = (kind === 'Nova' ? 6.5 : 2.4) * (kind === 'Nova' ? 1 : .5 + r);
      const ang = kind === 'Nova' ? i / n * TAU : t;
      this.spark({ p: at.slice(), v: [Math.cos(ang) * v, kind === 'Nova' ? Math.sin(ang) * v : up * 2.2 + 1, kind === 'Nova' ? 0 : Math.sin(ang) * v], c: lerp(a, b, Math.random()), life: .5 + .7 * r, drag: kind === 'Nova' ? 3.5 : 1.6, pull: kind === 'Nova' ? 0 : kind === 'Hearts' ? -.4 : 5, size: (kind === 'Sparks' ? .035 : .085) * size * (.7 + .6 * r), kind: kind === 'Hearts' ? 4 : kind === 'Stars' ? 3 : 2, spin: (r - .5) * 8 });
    }
    if (kind === 'Nova') this.rings.push({ p: at.slice(), age: 0, life: .6, size: 1.7 * size, kind: 'Ring', wall: true });
  }
  spark(s) { if (this.sparks.length < 700) this.sparks.push({ age: 0, turn: Math.random() * 6, spin: 0, drag: 1, pull: 0, ...s }); }
  floor(x = this.pos[0], z = this.pos[2]) {
    let f = floorAt(x, z);
    if (Math.abs(z - STAR[2]) < .75 && Math.abs(x) < 2.6) f = Math.max(f, .5); // the ring's foot
    return f;
  }

  /** {@code move}: [x, z] in the world, at most 1 long. */
  update(dt, move, mods, aim) {
    this.time += dt; const p = this.pos, v = this.vel, push = Math.hypot(...move), want = 4.7;
    v[0] = ease(v[0], move[0] * want, this.ground ? 14 : 5, dt); v[2] = ease(v[2], move[1] * want, this.ground ? 14 : 5, dt);
    this.speed = Math.hypot(v[0], v[2]);
    if (push > .1) { let d = Math.atan2(-move[0], -move[1]) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-12 * dt)); }
    const was = p[2];
    for (const i of [0, 2]) {
      const next = p.slice(); next[i] += v[i] * dt; const f = this.floor(next[0], next[2]);
      const wall = f > p[1] + .55 || Math.abs(next[2] - STAR[2]) < .75 && Math.abs(next[0]) > 2.1 && Math.abs(next[0]) < 5.4 && p[1] < 8;
      if (wall) v[i] = 0; else p[i] = next[i];
    }
    for (const [x, z, r] of this.show.dummy > .5 ? [...SOLID, [DUMMY[0], DUMMY[2], .75]] : SOLID) { const dx = p[0] - x, dz = p[2] - z, d = Math.hypot(dx, dz) || 1; if (d < r + .25) { p[0] = x + dx / d * (r + .25); p[2] = z + dz / d * (r + .25); } }
    if ((was - STAR[2]) * (p[2] - STAR[2]) < 0 && Math.abs(p[0]) < 2.4) this.onPortal?.();
    const f = this.floor();
    if (this.ground && f > p[1] - .56) { p[1] = ease(p[1], f, 22, dt); v[1] = 0; if (Math.abs(p[1] - f) < .004) p[1] = f; }
    else {
      this.ground = false; v[1] -= 25 * dt; p[1] += v[1] * dt;
      if (p[1] <= f && v[1] < 0 && p[1] > f - 1.2) { p[1] = f; this.ground = true; this.land = Math.min(1, -v[1] / 12); v[1] = 0; this.ring(mods, 'Land'); }
      if (p[1] < -26) { p[0] = 0; p[2] = 2; p[1] = 11; v[0] = v[1] = v[2] = 0; this.fell = 1; }
    }
    this.land = ease(this.land, 0, 9, dt); this.fell = ease(this.fell, 0, 1.2, dt);
    this.walk += this.speed * dt * 2.6; this.hop = ease(this.hop, this.ground ? 0 : 1, 12, dt);
    this.swing = Math.min(1, this.swing + dt * 3.1 * (mods.Swing.on ? mods.Swing.set.Speed / 70 : 1.3));
    const la = aim || [0, 0]; this.look[0] = ease(this.look[0], la[0], 7, dt); this.look[1] = ease(this.look[1], la[1], 7, dt);
    this.tiltV += (-this.tilt * 130 - this.tiltV * 7) * dt; this.tilt += this.tiltV * dt;
    this.world.look.flash = ease(this.world.look.flash, 0, 7, dt);

    const trail = mods.Trail;
    if (trail.on && (this.speed > .7 || !this.ground)) {
      this.trailed += dt * 18 * trail.set.Amount;
      while (this.trailed > 1) {
        this.trailed--; const kind = trail.set.Style, r = Math.random(), { a, b } = this.tint;
        const c = kind === 'Flames' ? lerp([1, .35, .08], [1, .8, .2], r) : kind === 'Snow' ? WHITE : lerp(a, b, r);
        this.spark({ p: [p[0] + (Math.random() - .5) * .4, p[1] + .1 + Math.random() * .5, p[2] + (Math.random() - .5) * .4], v: [0, kind === 'Flames' ? 1 : .25, 0], c, life: .7 + .7 * r, pull: kind === 'Snow' ? 1 : -.2, size: kind === 'Shine' ? .035 : .06, kind: { Shine: 2, Stars: 3, Flames: 2, Hearts: 4, Notes: 3, Snow: 2 }[kind], spin: 2 * r });
      }
    }
    for (const s of this.sparks) { s.age += dt; const keep = Math.exp(-s.drag * dt); s.v[0] *= keep; s.v[2] *= keep; s.v[1] = s.v[1] * keep - s.pull * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt; s.turn += s.spin * dt; }
    this.sparks = this.sparks.filter(s => s.age < s.life);
    for (const r of this.rings) r.age += dt; this.rings = this.rings.filter(r => r.age < r.life);
    this.pose(mods);
  }

  pose(mods) {
    const t = this.time, B = this.bones, run = clamp(this.speed / 4.7), s = Math.sin(this.walk) * run, air = this.hop, breathe = Math.sin(t * 1.7) * .03, sq = this.land * .12;
    const root = mul(translate(this.pos[0], this.pos[1] - sq, this.pos[2]), rotY(this.yaw)), lean = -.12 * run - .05 * air;
    const body = chain(root, translate(0, 24 * PX, 0), rotX(lean));
    this.body = body;
    let k = this.swing, style = mods.Swing.on ? mods.Swing.set.Style : 'Normal', force = mods.Swing.on ? mods.Swing.set.Strength / 100 : 1;
    const arc = k < 1 ? Math.sin(Math.sqrt(k) * Math.PI) : 0, twist = k < 1 ? -.28 * arc * force : 0;
    B[1] = mul(body, rotY(twist));
    B[0] = chain(body, rotX(-lean), rotY(clamp(this.look[0], -1.1, 1.1)), rotX(clamp(this.look[1], -.7, .6) + .5 * breathe));
    let ax = -.85 * s + .15 * air, az = .06 + breathe, ay = 0, spin = 0;
    if (k < 1 && style !== 'None') {
      if (style === 'Push') ax += 1.5 * arc * force; else if (style === 'Slash') { ax += 1.5 * arc * force; az += mix(1.1, -1, outCubic(k)) * arc * force; ay = -.7 * arc * force; } else ax += (style === 'Smooth' ? 1.75 : 2) * arc * force;
      if (style === 'Spin') spin = outCubic(k) * TAU;
    }
    B[2] = chain(B[1], translate(6 * PX, -2 * PX, 0), rotZ(az), rotY(ay), rotX(ax + .12));
    B[3] = chain(B[1], translate(-6 * PX, -2 * PX, 0), rotZ(-.06 - breathe - .35 * air), rotX(.85 * s - .2 * air));
    const hip = mul(root, translate(0, 12 * PX, 0));
    B[4] = chain(hip, translate(2 * PX, 0, 0), rotX(.9 * s + .35 * air)); B[5] = chain(hip, translate(-2 * PX, 0, 0), rotX(-.9 * s - .25 * air));
    const size = this.show.sword; B[6] = size > .02 ? chain(B[2], translate(0, -9 * PX, -1.5 * PX), rotX(-1.25 + spin), [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, 0, 0, 0, 1]) : translate(0, -500, 0);
    const d = this.show.dummy, rise = -2.4 * (1 - outCubic(d));
    B[7] = d > .01 ? translate(DUMMY[0], rise, DUMMY[2]) : translate(0, -500, 0);
    B[8] = d > .01 ? chain(translate(DUMMY[0], rise, DUMMY[2]), rotX(this.tilt * .55), rotY(.35 * this.tilt)) : translate(0, -500, 0);
  }

  // ---------------------------------------------------------------- shapes

  draw(dt, mods) {
    const { solid, glow, A, B } = this.world; solid.clear(); glow.clear();
    this.tint = { a: srgb(A), b: srgb(B) };
    const main = this.tint.a;
    if (this.show.wings > .01) this.wings(dt, mods.Wings.set, main);
    if (this.show.cape > .01) this.cape(mods.Cape.set);
    if (this.show.halo > .01) this.halo(mods.Halo.set, main);
    if (this.show.orbit > .01) this.circle(dt, mods.Orbit.set, main);
    const cam = this.world.cam;
    for (const s of this.sparks) {
      const a = clamp(s.age / Math.min(.1, s.life * .15)) * clamp((s.life - s.age) / (s.life * .5));
      glow.face(cam, s.p, s.size * 4.5, lin(s.c, .28 * a, 1.6), 1); glow.face(cam, s.p, s.size * (s.kind === 2 ? 1 : 1.5), lin(lerp(s.c, WHITE, s.kind === 4 ? .1 : .55), a, 2.2), s.kind, s.kind !== 4, s.kind === 4 ? Math.sin(s.turn) * .3 : s.turn);
    }
    for (const r of this.rings) this.wave(r);
    this.star(cam);
  }

  /** The star in the ring: the sun of this world. */
  star(cam) {
    const w = this.world, t = this.time, k = w.look.star * (1 + .03 * Math.sin(t * 1.4)) * (1 + .5 * w.kick), { a, b } = this.tint, g = w.glow; if (k < .01) return;
    const S = STAR, hot = lerp(b, WHITE, .72);
    g.face(cam, S, 9 * k, lin(a, .2, 1), 1); g.face(cam, S, 3.4 * k, lin(a, .55, 1.2), 1);
    g.face(cam, S, 2.7 * k, lin(a, .55, 1.4), 3, true, Math.PI / 4 + .05 * Math.sin(t * .5));
    g.face(cam, S, 4.1 * k, lin(hot, 1, 2.4), 3, true, .03 * Math.sin(t * .4));
    // flakes of light that circle in the ring
    for (let i = 0; i < 26; i++) {
      const at = t * (.12 + .1 * hash(i, 1)) * (i % 2 ? 1 : -1) + i * 2.4, r = 3.2 + .95 * hash(i, 2) + .12 * Math.sin(t + i);
      g.face(cam, [S[0] + Math.cos(at) * r, S[1] + Math.sin(at) * r, S[2] + (hash(i, 3) - .5) * .7], .05 + .08 * hash(i, 4), lin(hot, (.3 + .7 * Math.abs(Math.sin(t * 1.3 + i))) * k, 2.2), 3, true, i);
    }
  }

  wave(r) {
    const g = this.world.glow, f = r.age / r.life, out = outCubic(f), fade = (1 - f) ** 1.5, { a, b } = this.tint, n = r.kind === 'Star' ? 64 : 48;
    for (let e = 0; e < (r.kind === 'Ripple' ? 3 : 1); e++) {
      const R = r.size * Math.max(0, out - e * .22), wide = .32 * r.size * (1 - .5 * f); if (R <= .02) continue;
      const at = (i, d) => { const ang = i / n * TAU + f * .5, k = r.kind === 'Star' ? .62 + .38 * Math.pow(Math.abs(Math.cos(ang * 2)), 3) : 1, x = Math.cos(ang) * d * k, y = Math.sin(ang) * d * k; return r.wall ? [r.p[0] + x, r.p[1] + y, r.p[2]] : [r.p[0] + x, r.p[1], r.p[2] + y]; };
      const hot = lin(lerp(b, WHITE, .4), .95 * fade, 2.2), soft = lin(a, 0), mid = lin(a, .5 * fade, 1.3);
      for (let i = 0; i < n; i++) { g.quad(at(i, Math.max(0, R - wide)), soft, at(i + 1, Math.max(0, R - wide)), soft, at(i + 1, R), mid, at(i, R), mid, true); g.quad(at(i, R - .025), hot, at(i + 1, R - .025), hot, at(i + 1, R + .025), hot, at(i, R + .025), hot, true); }
    }
  }

  wings(dt, set, main) {
    this.beat += dt * 2.4 * set.Beat / 100 * (1 + 1.6 * clamp(this.speed / 4.7) + 1.5 * this.hop);
    const angle = rad(38 + 20 * Math.sin(this.beat + .45 * Math.sin(this.beat))), size = set.Size / 100 * .94 * outCubic(this.show.wings), z = this.show.cape > .5 ? .2 : .14, M = this.body, kind = set.Style;
    const cos = Math.cos(angle), sin = Math.sin(angle), w = this.world;
    for (const light of set.Glow ? [false, true] : [false]) for (const side of [-1, 1]) {
      const at = (x, y, lift) => { const d = x * size; return apply(M, [side * (.06 + d * cos - lift * sin), -.16 + y * size, z + d * sin + lift * cos]); };
      const clear = kind === 'Fairy', batch = light || clear ? w.glow : w.solid, power = light ? 1.7 : clear ? 1.5 : 1.25;
      const col = c => lin(c, c[3] ?? 1, power);
      const s = {
        light, quad: (l, x0, y0, c0, x1, y1, c1, x2, y2, c2, x3, y3, c3) => batch.quad(at(x0, y0, l), col(c0), at(x1, y1, l), col(c1), at(x2, y2, l), col(c2), at(x3, y3, l), col(c3), light),
        line(l, x0, y0, x1, y1, w0, w1, c0, c1) { const dx = x1 - x0, dy = y1 - y0, len = Math.max(1e-4, Math.hypot(dx, dy)), nx = -dy / len, ny = dx / len; this.quad(l, x0 + nx * w0, y0 + ny * w0, c0, x0 - nx * w0, y0 - ny * w0, c0, x1 - nx * w1, y1 - ny * w1, c1, x1 + nx * w1, y1 + ny * w1, c1); },
      };
      (kind === 'Fairy' ? fairy : kind === 'Dragon' ? dragon : feathers)(s, main);
    }
  }

  cape(set) {
    const { a, b } = this.tint, key = [set.Design, ...a, ...b].map(v => v.toFixed ? v.toFixed(2) : v).join();
    const W = 20, H = 32, w = .62 * .94 / W, h = 1 / H * .94;
    if (this.capeKey !== key) {
      this.capeKey = key; const dark = lerp(a, BLACK, .86); this.capeCols = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.capeCols.push(lin(capeColor(set.Design, (x + .5) / W, (y + .5) / H, a, b, dark), 1, 1.15));
      this.capeIn = lin(lerp(dark, a, .2));
    }
    const base = .12 + .75 * clamp(this.speed / 4.7) + .5 * this.hop, t = this.time, rows = [[0, 0]], show = outCubic(this.show.cape);
    for (let y = 1; y <= H; y++) { const f = y / H, ang = base * (.55 + .5 * f) + .05 * Math.sin(t * 1.8 - f * 3) * (1 + 3 * clamp(this.speed / 4.7)), [py, pz] = rows[y - 1]; rows.push([py - Math.cos(ang) * h * show, pz + Math.sin(ang) * h * show]); }
    const at = (x, y, d) => apply(this.body, [(x - W / 2) * w, rows[y][0] - .02, .15 + rows[y][1] + d]), s = this.world.solid, grid = rows.map((_, y) => Array.from({ length: W + 1 }, (_, x) => at(x, y, .02)));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = this.capeCols[y * W + x]; s.quad(grid[y][x], c, grid[y][x + 1], c, grid[y + 1][x + 1], c, grid[y + 1][x], c); }
    for (let y = 0; y < H; y++) s.quad(at(0, y, 0), this.capeIn, at(W, y, 0), this.capeIn, at(W, y + 1, 0), this.capeIn, at(0, y + 1, 0), this.capeIn);
  }

  halo(set, main) {
    const r = .27 * set.Size / 100 * outCubic(this.show.halo), M = mul(this.bones[0], translate(0, .5 + .13 + .02 * Math.sin(this.time * 2), 0));
    this.torus(M, r, .022, lerp(main, WHITE, .45), main); this.band(M, r, main);
  }
  torus(M, r, t, top, bottom) {
    const n = 40, m = 6, s = this.world.solid, pt = (i, j) => { const a = i / n * TAU, b = j / m * TAU, d = r + t * Math.cos(b); return apply(M, [Math.cos(a) * d, t * Math.sin(b), Math.sin(a) * d]); }, col = j => lin(lerp(bottom, top, Math.sin(j / m * TAU) * .5 + .5), 1, 2.4);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s.quad(pt(i, j), col(j), pt(i + 1, j), col(j), pt(i + 1, j + 1), col(j + 1), pt(i, j + 1), col(j + 1));
  }
  band(M, r, color) {
    const n = 40, g = this.world.glow, far = lin(color, 0);
    for (const [dx, dy] of [[.11, 0], [-.11, 0], [0, .11], [0, -.11]]) { const near = lin(color, dy ? .2 : .42, 1.5), pt = (i, o) => { const a = i / n * TAU, d = r + (o ? dx : 0); return apply(M, [Math.cos(a) * d, o ? dy : 0, Math.sin(a) * d]); }; for (let i = 0; i < n; i++) g.quad(pt(i, 0), near, pt(i + 1, 0), near, pt(i + 1, 1), far, pt(i, 1), far, true); }
  }

  circle(dt, set, main) {
    this.orbit += dt * 1.7 * set.Speed / 100; const at = this.orbit, n = set.Amount, r = .72 * set.Distance / 100 * outCubic(this.show.orbit), core = lerp(main, WHITE, .6), g = this.world.glow;
    const M = translate(this.pos[0], this.pos[1] + 24 * PX, this.pos[2]), height = (a, i) => .5 + .42 * Math.sin(a * (i % 2 ? -1 : 1) + i * 1.9);
    const strip = (a, ya, ha, ca, b, yb, hb, cb) => { const p = (t, y) => apply(M, [r * Math.cos(t), -y, r * Math.sin(t)]); g.quad(p(a, ya - ha), ca, p(a, ya + ha), ca, p(b, yb + hb), cb, p(b, yb - hb), cb, true); };
    if (set.Style === 'Rings') for (let i = 0; i < n; i++) { const R = chain(M, translate(0, -.45, 0), rotY(Math.PI * i / n), rotX(1.1 + .25 * Math.sin(at * .7 + i))), a = at * 2 + i; this.torus(R, r, .011, core, main); this.band(R, r, main); this.gem(apply(R, [r * Math.cos(a), 0, r * Math.sin(a)]), .05, core, main); }
    else if (set.Style === 'Spiral') for (let i = 0; i < n; i++) for (let p = 0; p < 54; p++) { const s = p / 54, t = (p + 1) / 54, fs = Math.sin(Math.PI * s), ft = Math.sin(Math.PI * t), o = at + TAU * i / n; strip(o + TAU * 1.4 * s, 1.45 - 2.05 * s, .06 * fs, lin(lerp(main, core, s), .6 * fs, 1.8), o + TAU * 1.4 * t, 1.45 - 2.05 * t, .06 * ft, lin(lerp(main, core, t), .6 * ft, 1.8)); }
    else for (let i = 0; i < n; i++) {
      const o = at + TAU * i / n; this.gem(apply(M, [r * Math.cos(o), -height(o, i), r * Math.sin(o)]), .065, WHITE, main);
      for (let p = 0; p < 22; p++) { const s = p / 22, t = (p + 1) / 22, a = o - 1.5 * s, b = o - 1.5 * t; strip(a, height(a, i), .05 * (1 - s), lin(main, .75 * (1 - s) ** 2, 1.8), b, height(b, i), .05 * (1 - t), lin(main, .75 * (1 - t) ** 2, 1.8)); }
    }
  }
  gem(c, size, top, side) {
    const w = size * .55, s = this.world.solid, hot = lin(top, 1, 2.6);
    for (let i = 0; i < 4; i++) { const a = TAU / 4 * i, b = a + TAU / 4, shade = lin(lerp(side, i % 2 ? BLACK : WHITE, .14), 1, 1.6), A = [c[0] + w * Math.cos(a), c[1], c[2] + w * Math.sin(a)], B = [c[0] + w * Math.cos(b), c[1], c[2] + w * Math.sin(b)]; for (const up of [-size, size]) { const T = [c[0], c[1] + up, c[2]]; s.quad(T, hot, A, shade, B, shade, T, hot); } }
  }
}

// ------------------------------------------------------------------ wings

const withA = (c, a) => [c[0], c[1], c[2], a];
const ALONG = [0, .22, .6, .86, 1], WIDE = [.4, .95, 1, .62, 0];
const mixA = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3] ?? 1, b[3] ?? 1, t)];
function feather(s, at, degrees, length, width, lift, root, tip) {
  const bx = .6 * at, by = .4 * Math.sin(at * 1.75), dx = Math.cos(rad(degrees)), dy = Math.sin(rad(degrees));
  for (let i = 0; i < 4; i++) {
    const a = ALONG[i] * length, b = ALONG[i + 1] * length, wa = WIDE[i] * width, wb = WIDE[i + 1] * width, ca = mixA(root, tip, ALONG[i]), cb = mixA(root, tip, ALONG[i + 1]);
    s.quad(lift, bx + dx * a - dy * wa, by + dy * a + dx * wa, ca, bx + dx * a + dy * wa, by + dy * a - dx * wa, ca, bx + dx * b + dy * wb, by + dy * b - dx * wb, cb, bx + dx * b - dy * wb, by + dy * b + dx * wb, cb);
  }
}
function feathers(s, main) {
  let pale = lerp(main, WHITE, .82), deep = lerp(main, BLACK, .12), w = 1;
  if (s.light) { pale = withA(main, .05); deep = withA(main, .3); w = 1.7; }
  for (let i = 0; i < 9; i++) { const t = i / 8; feather(s, 1 - .45 * t, mix(46, -62, t), mix(.66, .46, t), .05 * w, -.002 * i, pale, deep); }
  for (let i = 0; i < 7; i++) { const t = i / 6; feather(s, mix(.52, .04, t), mix(-60, -84, t), mix(.46, .3, t), .052 * w, -.02 - .002 * i, pale, deep); }
  if (s.light) return;
  const cover = lerp(main, WHITE, .6);
  for (const front of [-1, 1]) for (let i = 0; i < 10; i++) { const t = i / 9; feather(s, 1 - .97 * t, mix(22, -78, t), .2, .045, front > 0 ? .012 + .0015 * i : -.045 - .0015 * i, pale, cover); }
}
function fairy(s, main) { lobe(s, 40, .98, .27, 0, main); lobe(s, -38, .68, .21, .014, main); }
function lobe(s, degrees, length, width, lift, main) {
  const n = 28, dx = Math.cos(rad(degrees)), dy = Math.sin(rad(degrees)), light = lerp(main, WHITE, .55), inner = withA(light, s.light ? .02 : .28), edge = withA(main, s.light ? .22 : .62), rim = withA(light, s.light ? .35 : 1);
  let px = 0, py = 0;
  for (let i = 1; i <= n; i++) {
    const t = TAU * i / n, along = length * (.5 - .5 * Math.cos(t)), across = width * Math.sin(t) * Math.pow(Math.abs(Math.sin(t / 2)), 1.4) * 1.5, x = dx * along - dy * across, y = dy * along + dx * across;
    s.quad(lift, 0, 0, inner, px, py, edge, x, y, edge, 0, 0, inner); s.line(lift + .002, px, py, x, y, .009, .009, rim, rim); px = x; py = y;
  }
  if (s.light) return;
  for (let i = -1; i <= 1; i++) { const along = length * (i ? .7 : .86), across = width * .5 * i; s.line(lift + .003, 0, 0, dx * along - dy * across, dy * along + dx * across, .007, .002, withA(light, .9), withA(light, .2)); }
}
const WRIST = [.4, .46], FINGERS = [[1.12, .6], [1.08, .02], [.76, -.36], [.34, -.46], [0, -.24]];
function dragon(s, main) {
  let dark = lerp(main, BLACK, .72), skin = lerp(main, BLACK, .3), bone = lerp(main, WHITE, .3);
  if (s.light) { dark = withA(main, 0); skin = bone = withA(main, .3); }
  for (let i = 0; i < 4; i++) {
    const a = FINGERS[i], b = FINGERS[i + 1], mx = mix((a[0] + b[0]) / 2, WRIST[0], .5), my = mix((a[1] + b[1]) / 2, WRIST[1], .5); let [px, py] = a;
    for (let n = 1; n <= 8; n++) { const t = n / 8, u = 1 - t, x = u * u * a[0] + 2 * u * t * mx + t * t * b[0], y = u * u * a[1] + 2 * u * t * my + t * t * b[1]; s.quad(0, ...WRIST, dark, px, py, skin, x, y, skin, ...WRIST, dark); px = x; py = y; }
  }
  s.quad(0, 0, .02, dark, ...WRIST, dark, ...FINGERS[4], skin, 0, .02, dark);
  for (const side of [-1, 1]) {
    const l = .006 * side, w = s.light ? 2 : 1; s.line(l, 0, .02, ...WRIST, .032 * w, .026 * w, bone, bone);
    for (let i = 0; i < 4; i++) s.line(l, ...WRIST, ...FINGERS[i], .02 * w, .003, bone, s.light ? dark : skin);
    s.line(l, ...WRIST, WRIST[0] + .03, WRIST[1] + .13, .02, .001, bone, s.light ? bone : lerp(bone, WHITE, .6));
  }
}

function capeColor(design, u, v, a, b, dark) {
  const px = (u - .5) * 10, py = v * 16; let c;
  if (design === 'Star') c = lerp(dark, a, .08 + .3 * v * v);
  else if (design === 'Stripes') { const q = (px + py) / 3.2; c = lerp(dark, lerp(a, b, v), q - Math.floor(q) < .5 ? .75 : .12); }
  else { const d = Math.hypot(px, 17 - py), ray = .5 + .5 * Math.cos(Math.atan2(px, 17 - py) * 14), light = Math.exp(-d * .17) * (.7 + .9 * ray) + Math.exp(-d * d * .03); c = lerp(lerp(dark, a, Math.min(1, light * 1.3)), b, clamp(light * 1.5 - .8)); }
  const size = design === 'Star' ? 4.1 : 2.9, sx = Math.abs(px) / size, sy = Math.abs(py - 6) / size, star = 1 - (sx ** .56 + sy ** .56), r = Math.hypot(sx, sy);
  c = lerp(c, a, .55 * Math.exp(-r * r * 2.2));
  if (star > 0) c = lerp(c, lerp(WHITE, b, clamp((py - 6) / size * .5 + .5)), Math.min(1, star * 12));
  return Math.abs(px) > 4.6 || py < .4 || py > 15.6 ? lerp(a, b, v) : c;
}
