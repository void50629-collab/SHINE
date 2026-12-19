// The floating island. Everything is made of small cubes that are calculated when the page loads.
import { hash, noise, fbm, smooth, clamp, mix } from './math.js?v=5';

export const STAR = [0, 4.5, -6.2];
export const RING = 4.7;
export const TREES = [[7.2, -9.4], [-7.6, -9]];

/** What a surface does in the shader. */
export const MAT = { PLAIN: 0, LEAF: 1, GLOW: 2, GRASS: 3, BLADE: 4, PLAZA: 5, TRIM: 6, HIT: 7, LETTER: 8 };

// id: [red, green, blue, material, how much the color varies]
const BLOCKS = [null,
  [84, 112, 66, MAT.GRASS, .16],  // 1 grass
  [92, 68, 54, MAT.PLAIN, .16],   // 2 earth
  [92, 92, 106, MAT.PLAIN, .13],  // 3 rock
  [66, 66, 82, MAT.PLAIN, .14],   // 4 deep rock
  [255, 255, 255, MAT.GLOW, .25], // 5 light
  [104, 104, 120, MAT.PLAZA, .05],// 6 floor
  [86, 60, 48, MAT.PLAIN, .16],   // 7 trunk
  [255, 255, 255, MAT.LEAF, .3],  // 8 leaves
  [58, 57, 70, MAT.PLAIN, .09],   // 9 ring stone
  [132, 130, 146, MAT.PLAIN, .07],// 10 edge stone
];

export class Mesh {
  data = []; index = []; count = 0;
  /** One corner: position, color, shade in the corner, normal 0..5, material, bone, a random number. */
  put(x, y, z, r, g, b, ao, normal, mat, bone, rnd) { this.data.push(x, y, z, r, g, b, ao, normal, mat, bone, rnd); return this.count++; }
  quad(flip = false) {
    const i = this.count - 4;
    if (flip) this.index.push(i + 1, i + 2, i + 3, i + 1, i + 3, i);
    else this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  pack() {
    const n = this.count, buf = new ArrayBuffer(n * 24), f = new Float32Array(buf), u = new Uint8Array(buf), d = this.data;
    for (let i = 0; i < n; i++) {
      const s = i * 11, o = i * 24;
      f[i * 6] = d[s]; f[i * 6 + 1] = d[s + 1]; f[i * 6 + 2] = d[s + 2];
      for (let k = 0; k < 8; k++) u[o + 12 + k] = k < 4 ? clamp(d[s + 3 + k], 0, 255) : d[s + 3 + k];
    }
    return { buf, index: new Uint32Array(this.index) };
  }
}

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const U = [[0, 1, 0], [0, 0, 1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [0, 1, 0]], V = [[0, 0, 1], [0, 1, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]];

/** A box of cubes. Only the faces you can see become part of the mesh. */
class Grid {
  constructor(nx, ny, nz, size, origin) {
    Object.assign(this, { nx, ny, nz, size, origin });
    this.cells = new Uint8Array(nx * ny * nz);
  }
  at(x, y, z) { return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz ? 0 : this.cells[x + this.nx * (z + this.nz * y)]; }
  set(x, y, z, id) { if (x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz) this.cells[x + this.nx * (z + this.nz * y)] = id; }
  /** Position of a cell's middle in the world. */
  pos(x, y, z) { const { size: s, origin: o } = this; return [o[0] + (x + .5) * s, o[1] + (y + .5) * s, o[2] + (z + .5) * s]; }
  fill(shape) { for (let y = 0; y < this.ny; y++) for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) { const id = shape(...this.pos(x, y, z), x, y, z); if (id) this.set(x, y, z, id); } return this; }
  build(mesh, bone = 0) {
    const { size: s, origin: o } = this;
    for (let y = 0; y < this.ny; y++) for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) {
      const id = this.at(x, y, z);
      if (!id) continue;
      const [r, g, b, mat, vary] = BLOCKS[id], rnd = hash(x + 31 * bone, y, z), k = 1 + (rnd - .5) * 2 * vary;
      for (let f = 0; f < 6; f++) {
        const n = SIDES[f];
        if (this.at(x + n[0], y + n[1], z + n[2])) continue;
        const u = U[f], v = V[f], ao = [];
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const a = i ? 1 : -1, c = j ? 1 : -1, px = x + n[0], py = y + n[1], pz = z + n[2];
          const s1 = this.at(px + u[0] * a, py + u[1] * a, pz + u[2] * a) ? 1 : 0, s2 = this.at(px + v[0] * c, py + v[1] * c, pz + v[2] * c) ? 1 : 0;
          const cr = this.at(px + u[0] * a + v[0] * c, py + u[1] * a + v[1] * c, pz + u[2] * a + v[2] * c) ? 1 : 0;
          const shade = s1 && s2 ? 0 : 3 - s1 - s2 - cr;
          ao.push(shade);
          const q = d => (d === 0 ? x : d === 1 ? y : z) + (n[d] > 0 ? 1 : 0) + u[d] * i + v[d] * j;
          mesh.put(o[0] + q(0) * s, o[1] + q(1) * s, o[2] + q(2) * s, r * k, g * k, b * k, [92, 150, 208, 255][shade], f, mat, bone, rnd * 255);
        }
        mesh.quad(ao[0] + ao[2] < ao[1] + ao[3]);
      }
    }
  }
}

// ------------------------------------------------------------------ the land

const POND = [-7.6, 2.4];
const edge = (x, z) => { const a = Math.atan2(z, x); return 12.6 + 2.6 * noise(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + 4, 3) + .8 * noise(x * .9, z * .9, 5); };
/** Below zero inside the pond and the stream that leaves it. */
const wet = (x, z) => {
  const pond = Math.hypot(x - POND[0], (z - POND[1]) * 1.15) - 2.5 - noise(x, z, 7) * .7;
  const stream = x < POND[0] ? Math.abs(z - POND[1] - .7 * Math.sin(x * .8)) - .95 : 9;
  return Math.min(pond, stream);
};
/** Height of the ground, in steps of half a block. */
export function ground(x, z) {
  const d = Math.hypot(x, z), away = smooth(6.4, 10.5, d), w = wet(x, z);
  let h = away * Math.max(0, fbm(x * .17 + 3, z * .17 + 8, 11) * 7.4 - 2.4) * (z > 4 ? mix(1, .25, smooth(4, 8, z)) : 1);
  h *= smooth(.2, 2.6, w) * mix(.12, 1, smooth(1.5, 5, Math.abs(z + 5.4)));
  h = Math.round(h * 2) / 2;
  if (w < 0) h = -1;
  return h;
}
/** How deep you would fall at this spot: the ground, or nothing at all. */
export const floorAt = (x, z) => Math.hypot(x, z) < edge(x, z) - .2 ? ground(x, z) : -Infinity;

function land(mesh, water) {
  const S = .5, N = 66, grid = new Grid(N, 62, N, S, [-N * S / 2, -23, -N * S / 2]);
  grid.fill((x, y, z) => {
    const d = Math.hypot(x, z), e = edge(x, z);
    if (d > e) return 0;
    const top = ground(x, z), rim = 1 - d / e;
    const depth = 1 + 15 * Math.pow(rim, .62) + 5.5 * (noise(x * .75, z * .75, 21) - .35) * smooth(0, .5, rim);
    if (y > top || y < -depth) return 0;
    const below = top - y;
    if (d < 6.1 && below < .5) return d > 5.6 ? 10 : 6;
    if (wet(x, z) < 0) return below < .5 ? 3 : y < -3 ? 4 : 2;
    if (below < .5) return rim < .05 && hash(x * 2, z * 2) < .4 ? 3 : 1;
    if (below < 1.6 + noise(x, z, 2) * 1.5) return 2;
    // veins of light run through the rock
    const vein = Math.abs(noise(x * .42 + y * .35, z * .42 - y * .3, 33) - .5);
    if (vein < .022 && y < -2.5) return 5;
    return noise(x * .5 + y * .4, z * .5, 17) > .52 ? 3 : 4;
  });
  grid.build(mesh);

  // grass and flowers
  for (let i = 0; i < 5200; i++) {
    const a = hash(i, 1) * Math.PI * 2, r = 6.2 + 8.5 * Math.sqrt(hash(i, 2)), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const clump = noise(x * .8, z * .8, 41);
    if (r > edge(x, z) - .6 || wet(x, z) < .15 || clump < .4) continue;
    const y = ground(x, z), h = (.16 + .4 * hash(i, 3)) * (.5 + clump), t = hash(i, 4) * 6.28, w = .026 + .016 * hash(i, 5), dx = Math.cos(t) * w, dz = Math.sin(t) * w;
    if (ground(x + .1, z + .1) !== y || ground(x - .1, z - .1) !== y) continue;
    const flower = hash(i, 6) > .95, k = .75 + .5 * hash(i, 7), c = [78 * k, 112 * k, 62 * k], lean = (hash(i, 8) - .5) * .25;
    mesh.put(x - dx, y, z - dz, c[0] * .5, c[1] * .5, c[2] * .5, 150, 2, MAT.GRASS, 0, 0);
    mesh.put(x + dx, y, z + dz, c[0] * .5, c[1] * .5, c[2] * .5, 150, 2, MAT.GRASS, 0, 0);
    mesh.put(x + dx * .2 + lean, y + h, z + dz * .2, ...c, 255, 2, MAT.BLADE, 0, hash(i, 9) * 255);
    mesh.put(x - dx * .2 + lean, y + h, z - dz * .2, ...c, 255, 2, MAT.BLADE, 0, hash(i, 9) * 255);
    mesh.quad();
    if (flower) {
      const s = .07;
      for (const [u, v] of [[-s, -s], [s, -s], [s, s], [-s, s]]) mesh.put(x + lean + u, y + h + .05, z + v, 255, 255, 255, 255, 2, MAT.GLOW, 0, 200);
      mesh.quad();
    }
  }

  // water: the pond, the stream, and where it falls off the edge
  for (let ix = -33; ix < 0; ix++) for (let iz = -20; iz < 30; iz++) {
    const x = ix * S + .25, z = iz * S + .25;
    if (wet(x, z) >= 0 || Math.hypot(x, z) > edge(x, z)) continue;
    water.push([[ix * S, -.3, iz * S], [ix * S + S, -.3, iz * S], [ix * S + S, -.3, iz * S + S], [ix * S, -.3, iz * S + S], 0]);
    if (Math.hypot(x - S, z) > edge(x - S, z)) {
      const bend = 14;
      for (let k = 0; k < bend; k++) {
        const f = t => [ix * S - 1.5 * Math.sqrt(t) * .9, -.3 - 17 * t * t * .9 - t * 1.5];
        const [x0, y0] = f(k / bend), [x1, y1] = f((k + 1) / bend);
        water.push([[x0, y0, iz * S], [x0, y0, iz * S + S], [x1, y1, iz * S + S], [x1, y1, iz * S], 1 + k / bend, 1 + (k + 1) / bend]);
      }
    }
  }
}

function tree(mesh, at, height, spread, seed, bone = 0, S = .4) {
  const N = Math.ceil((spread * 2 + 5) / S), NY = Math.ceil((height + spread + 2) / S);
  const origin = [at[0] - N * S / 2, at[1] - .4, at[2] - N * S / 2], grid = new Grid(N, NY, N, S, origin), blobs = [], limbs = [];
  const lean = [(hash(seed, 1) - .7) * 2.2, (hash(seed, 2) - .5) * 1.4];
  const stem = t => [at[0] + lean[0] * t * t, at[1] + height * t, at[2] + lean[1] * t * t];
  for (let i = 0; i <= 24; i++) limbs.push([...stem(i / 24), mix(.62, .26, i / 24) * (height / 6) ** .6]);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.28 + hash(seed, i, 3), out = spread * (.5 + .4 * hash(seed, i, 4)), from = stem(.55 + .07 * i), to = [from[0] + Math.cos(a) * out, at[1] + height * (.86 + .22 * hash(seed, i, 5)), from[2] + Math.sin(a) * out];
    for (let k = 0; k <= 12; k++) limbs.push([mix(from[0], to[0], k / 12), mix(from[1], to[1], (k / 12) ** .7), mix(from[2], to[2], k / 12), .24]);
    blobs.push([...to, spread * (.4 + .18 * hash(seed, i, 6))]);
  }
  blobs.push([stem(1)[0], at[1] + height * 1.12, stem(1)[2], spread * .62]);
  grid.fill((x, y, z) => {
    for (const l of limbs) if (Math.hypot(x - l[0], y - l[1], z - l[2]) < l[3] + .12) return 7;
    for (const b of blobs) {
      const d = Math.hypot(x - b[0], (y - b[1]) * 1.5, z - b[2]) / b[3];
      if (d < 1 && hash(x / S, y / S, z / S + seed) > .16 + .62 * smooth(.62, 1, d)) return 8;
    }
    return 0;
  });
  grid.build(mesh, bone);
}

/** The stone ring. It is broken: some pieces hang loose in the air. */
function ring(mesh) {
  const S = .25, N = 46, LOOSE = [[.06, .13, 1], [.135, .18, 2], [.19, .265, 3], [.78, .83, 4]];
  const build = (from, to, bone) => new Grid(N, N, 8, S, [STAR[0] - N * S / 2, STAR[1] - N * S / 2, STAR[2] - 1]).fill((x, y, z) => {
    const dx = x - STAR[0], dy = y - STAR[1], d = Math.hypot(dx, dy), a = (Math.atan2(dx, dy) / 6.2832 + 1) % 1;
    if (bone ? a < from || a > to : LOOSE.some(l => a > l[0] - .012 && a < l[1] + .012)) return 0;
    const t = Math.abs(z - STAR[2]), block = Math.floor(a * 28), chip = hash(x / S, y / S, z / S), wide = .52 + .16 * hash(block, 5);
    if (Math.abs(d - RING) > wide || t > .62) return 0;
    if (chip > .9 && (Math.abs(d - RING) > wide - .24 || t > .4)) return 0;
    if (a * 28 % 1 < .07 && t > .36) return 0;
    if (Math.abs(d - RING) < .14 && t > .3) return t > .55 ? 0 : 5; // a groove filled with light
    return block % 4 === 0 ? 10 : 9;
  }).build(mesh, bone);
  build(0, 1, 0);
  for (const [from, to, bone] of LOOSE) build(from, to, bone);
}

function lantern(mesh, x, z) {
  const y = ground(x, z), S = .18;
  new Grid(6, 15, 6, S, [x - 3 * S, y, z - 3 * S]).fill((px, py, pz, i, j, k) => {
    const c = Math.max(Math.abs(i - 2.5), Math.abs(k - 2.5));
    if (j < 2) return c < 2.6 ? 10 : 0;
    if (j < 9) return c < 1 ? 9 : 0;
    if (j === 9 || j === 13) return c < 2.6 ? 9 : 0;
    if (j === 14) return c < 1.6 ? 9 : 0;
    return c > 1.6 && c < 2.6 && Math.abs(i - 2.5) === Math.abs(k - 2.5) ? 9 : c < 1.6 ? 5 : 0;
  }).build(mesh);
}

/** Small pieces of land around the big one, each with its own slow movement. */
export const ISLETS = [[-19, 3.5, -13, 3.6, 5], [20, 6.5, -17, 4.4, 6], [15.5, -3.5, 8, 2.6, 7], [-17, -5, 13, 2.9, 8], [4, 12, -32, 3.8, 9], [-29, 10, -30, 5, 10]];
function islet(mesh, [x, y, z, r, bone], i) {
  const S = .5, N = Math.ceil(r * 2 / S) + 4;
  new Grid(N, 26, N, S, [x - N * S / 2, y - 10, z - N * S / 2]).fill((px, py, pz) => {
    const d = Math.hypot(px - x, pz - z), e = r * (.78 + .36 * noise(px, pz, 60 + i)), rim = 1 - d / e;
    if (rim < 0 || py > y || py < y - 1 - r * 1.9 * rim ** .7 - noise(px * 1.3, pz * 1.3, 70 + i) * 1.6) return 0;
    const b = y - py;
    return b < .5 ? 1 : b < 1.5 ? 2 : hash(px * 2, py * 2, pz * 2) > .965 ? 5 : noise(px * .8, py * .8, 3) > .5 ? 3 : 4;
  }).build(mesh, bone);
  if (i !== 3) tree(mesh, [x + .2, y, z], 2.2 + r * .5, r * .62, 80 + i, bone);
}

export function buildIsland() {
  const mesh = new Mesh(), water = [];
  land(mesh, water);
  ring(mesh);
  tree(mesh, [TREES[0][0], ground(...TREES[0]), TREES[0][1]], 8.2, 4.3, 2);
  tree(mesh, [TREES[1][0], ground(...TREES[1]), TREES[1][1]], 6.6, 3, 12);
  for (const [x, z] of [[-4.6, 4.9], [4.6, 4.9], [-6.6, -1.6], [6.5, 1.2]]) lantern(mesh, x, z);
  ISLETS.forEach((v, i) => islet(mesh, v, i));
  return { mesh, water };
}
