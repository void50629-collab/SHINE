// Draws the world: one picture per frame, from the shadows to the finished colors.
import * as G from './shaders.js?v=5';
import { buildIsland, Mesh, MAT, STAR, ISLETS, RING } from './island.js?v=5';
import { clamp, mix, mix3, smooth, hash, linear, perspective, ortho, lookAt, mul, identity, translate, rotX, rotY, rotZ, chain, apply, norm, sub, cross, add, scale, ease } from './math.js?v=5';

const SUN = [-.318, .742, -.59];
/** Around which point each loose piece turns. */
const PIECES = [.095, .158, .228, .805].map(a => [STAR[0] + Math.sin(a * 6.2832) * RING, STAR[1] + Math.cos(a * 6.2832) * RING, STAR[2]]);

/** Quads that change every frame. */
class Shapes {
  data = new Float32Array(10 * 4 * 2000); n = 0;
  clear() { this.n = 0; }
  room() {
    if (this.n + 40 <= this.data.length) return;
    const next = new Float32Array(this.data.length * 2); next.set(this.data); this.data = next;
  }
  /** Colors are linear [r, g, b, alpha]; light only adds to what is behind it. */
  put(p, c, light, u = 0, v = 0, kind = 0) {
    const d = this.data, i = this.n, a = c[3];
    d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2];
    d[i + 3] = c[0] * a; d[i + 4] = c[1] * a; d[i + 5] = c[2] * a; d[i + 6] = light ? 0 : a;
    d[i + 7] = u; d[i + 8] = v; d[i + 9] = kind;
    this.n += 10;
  }
  quad(a, ca, b, cb, c, cc, d, cd, light = false) { this.room(); this.put(a, ca, light); this.put(b, cb, light); this.put(c, cc, light); this.put(d, cd, light); }
  /** A flat picture that always faces the camera. Kinds: 1 soft light, 2 disc, 3 star, 4 heart. */
  face(cam, p, size, c, kind, light = true, turn = 0, tall = 1) {
    this.room();
    const s = Math.sin(turn) * size, k = Math.cos(turn) * size, R = cam.right, U = cam.up;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = u * k - v * tall * s, y = u * s + v * tall * k;
      this.put([p[0] + R[0] * x + U[0] * y, p[1] + R[1] * x + U[1] * y, p[2] + R[2] * x + U[2] * y], c, light, u, v, kind);
    }
  }
}

export class World {
  time = 0; wave = 1e3; build = 0; kick = 0; quality = 1; pulse = 99;
  bones = Array.from({ length: 16 }, identity); show = 1;
  letters = [0, 1, 2, 3].map(() => ({ push: 0, at: [0, 0, 0] }));
  solid = new Shapes(); glow = new Shapes();
  /** Everything the page can change. Values glide to their goal. */
  look = { power: 1, full: 0, saturation: 1, contrast: 1, brightness: 1, soft: 0, corners: 0, shadows: [0, 0, 0], lights: [0, 0, 0], blur: 0, edge: 0, edgeColor: [1, .1, .1], air: 0, airKind: 0, airCount: 500, airSize: 1, fade: 1, flash: 0, hit: [1, .2, .2], star: 1, rays: 1, cursor: [0, -50, 0, 0] };

  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.prog = {
      sky: this.program(G.FULL, G.SKY_F), mesh: this.program(G.MESH_V, G.MESH_F), depth: this.program(G.MESH_V, G.DEPTH_F),
      water: this.program(G.WATER_V, G.WATER_F), shape: this.program(G.SHAPE_V, G.SHAPE_F), air: this.program(G.AIR_V, G.AIR_F),
      down: this.program(G.FULL, G.DOWN_F), up: this.program(G.FULL, G.UP_F), rays: this.program(G.FULL, G.RAYS_F), final: this.program(G.FULL, G.FINAL_F),
    };
    this.empty = gl.createVertexArray();
    this.makeNoise();
    this.makeShadow();
    this.makeShapes();
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i), key = name.replace('[0]', ''); u[key] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  texture(w, h, internal, format, type, data = null, filter = this.gl.LINEAR, wrap = this.gl.CLAMP_TO_EDGE) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  makeNoise() {
    const gl = this.gl, d = new Uint8Array(256 * 256); for (let i = 0; i < d.length; i++) d[i] = hash(i % 256, i >> 8, 7) * 256;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.noise = this.texture(256, 256, gl.R8, gl.RED, gl.UNSIGNED_BYTE, d, gl.LINEAR, gl.REPEAT);
  }
  makeShadow() {
    const gl = this.gl, S = this.shadowSize = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const t = this.shadow = this.texture(S, S, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.shadowFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    this.shadowVP = mul(ortho(19, 1, 80), lookAt(add([0, 2, 0], scale(SUN, 40)), [0, 2, 0]));
  }
  makeShapes() {
    const gl = this.gl;
    this.shapeVao = gl.createVertexArray(); this.shapeBuf = gl.createBuffer(); this.shapeIdx = gl.createBuffer(); this.shapeMax = 0;
    gl.bindVertexArray(this.shapeVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.shapeBuf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.shapeIdx);
    for (const [i, n, o] of [[0, 3, 0], [1, 4, 12], [2, 3, 28]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }
    gl.bindVertexArray(null);
  }

  /** Puts a finished mesh on the graphics card. */
  upload(mesh) {
    const gl = this.gl, { buf, index } = mesh.pack(), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 24, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 24, 16);
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  }
  load() {
    const gl = this.gl, { mesh, water } = buildIsland();
    this.letterHome = addLetters(mesh);
    this.island = this.upload(mesh);
    const v = [], ix = [];
    water.forEach((q, i) => { const t0 = q[4], t1 = q[5] ?? t0; q.slice(0, 4).forEach((p, j) => v.push(...p, j < 2 ? t0 : t1)); const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindVertexArray(null);
    this.water = { vao, count: ix.length };
  }

  // ------------------------------------------------------------------ theme

  /** {@code scene}: a, b, top, hor as "#rrggbb" plus sky [stars, aurora, nebula, daylight]. */
  setTheme(scene, now = false) {
    const next = { A: linear(scene.a), B: linear(scene.b), T: linear(scene.top), H: linear(scene.hor), sky: scene.sky };
    const t = clamp(this.wave / 60);
    this.from = now || !this.to ? next : { A: mix3(this.from.A, this.to.A, t), B: mix3(this.from.B, this.to.B, t), T: mix3(this.from.T, this.to.T, t), H: mix3(this.from.H, this.to.H, t), sky: this.sky.slice() };
    this.to = next;
    if (now) { this.wave = 1e3; this.sky = scene.sky.slice(); } else { this.wave = 0; this.kick = 1; }
  }
  /** The theme color near the star, where the wave arrives first. */
  get A() { return mix3(this.from.A, this.to.A, smooth(3, 10, this.wave)); }
  get B() { return mix3(this.from.B, this.to.B, smooth(3, 10, this.wave)); }

  // ------------------------------------------------------------------ frame

  resize(w, h, dpr) {
    const gl = this.gl, W = Math.max(2, Math.round(w * dpr * this.quality)), H = Math.max(2, Math.round(h * dpr * this.quality));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    const kill = this.sized || {}; (kill.tex || []).forEach(t => gl.deleteTexture(t)); (kill.fbo || []).forEach(f => gl.deleteFramebuffer(f)); (kill.rb || []).forEach(r => gl.deleteRenderbuffer(r));
    const all = this.sized = { tex: [], fbo: [], rb: [] }, internal = this.hdr ? gl.RGBA16F : gl.RGBA8, type = this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const target = (w, h, i = internal, t = type) => {
      const tex = this.texture(w, h, i, gl.RGBA, t), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); all.tex.push(tex); all.fbo.push(fbo); return { tex, fbo, w, h };
    };
    const samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, internal, gl.SAMPLES)?.[0] || 0), rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, W, H); all.rb.push(r); return r; };
    this.main = gl.createFramebuffer(); all.fbo.push(this.main); gl.bindFramebuffer(gl.FRAMEBUFFER, this.main);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb(internal)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb(gl.DEPTH_COMPONENT24));
    this.scene = target(W, H); this.mips = []; let a = W, b = H;
    for (let i = 0; i < 7 && Math.min(a, b) > 8; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); this.mips.push(target(a, b)); }
    this.rays = target(this.mips[1].w, this.mips[1].h);
    this.last = [target(W, H, gl.RGBA8, gl.UNSIGNED_BYTE), target(W, H, gl.RGBA8, gl.UNSIGNED_BYTE)]; this.lastReady = false;
  }

  /** {@code view}: eye, at, fov, shift [x, y] in screen halves, wide. */
  camera(view) {
    const aspect = this.W / this.H, P = perspective(view.fov, aspect / (view.wide || 1), .15, 400), V = lookAt(view.eye, view.at, view.up);
    P[8] = -view.shift[0]; P[9] = -view.shift[1];
    const VP = mul(P, V);
    this.cam = { VP, eye: view.eye, right: [V[0], V[4], V[8]], up: [V[1], V[5], V[9]], back: [V[2], V[6], V[10]], P, high: this.H * P[5] / 2, inv: invert(VP) };
  }
  /** Where a place in the world is on the screen: x and y from 0 to 1, and the distance. */
  project(p) { const m = this.cam.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q = apply(m, p); return [q[0] / w * .5 + .5, .5 - q[1] / w * .5, w]; }
  /** The line of sight through a point of the screen. */
  ray(x, y) { const m = this.cam.inv, n = [x * 2 - 1, 1 - y * 2, .5], w = m[3] * n[0] + m[7] * n[1] + m[11] * n[2] + m[15]; return norm(sub(scale(apply(m, n), 1 / w), this.cam.eye)); }

  update(dt) {
    this.time += dt; const t = this.time;
    this.wave += dt * (14 + this.wave * 1.15); if (this.wave > 900) this.wave = 1e3;
    this.kick = ease(this.kick, 0, 2.6, dt); this.pulse += dt * 5;
    this.sky = this.sky.map((v, i) => ease(v, this.to.sky[i], 2.5, dt));
    PIECES.forEach((c, i) => {
      const a = [.16, .22, -.15, .13][i], out = [.5, 1.1, .7, .55][i] + .12 * Math.sin(t * .8 + i * 2), d = norm(sub(c, STAR));
      this.bones[1 + i] = chain(translate(...add(add(c, scale(d, out)), [0, .16 * Math.sin(t * .7 + i), 0])), rotZ(a + .07 * Math.sin(t * .5 + i)), rotY(.25 * Math.sin(t * .4 + i * 1.3)), translate(...scale(c, -1)));
    });
    ISLETS.forEach((v, i) => { this.bones[5 + i] = translate(.5 * Math.sin(t * .13 + i * 2), .7 * Math.sin(t * .32 + i * 1.7), .4 * Math.cos(t * .11 + i)); });
    this.letters.forEach((l, i) => {
      const c = this.letterHome?.[i] || [0, 0, 0];
      l.at = c;
      this.bones[11 + i] = chain(translate(c[0], c[1] + .22 * Math.sin(t * .75 + i * 1.1), c[2] - l.push * 1.6), rotY(.06 * Math.sin(t * .5 + i) + l.push * (i < 2 ? .5 : -.5)), rotX(.03 * Math.sin(t * .6 + i * 2) - l.push * .25), [this.show, 0, 0, 0, 0, this.show, 0, 0, 0, 0, this.show, 0, 0, 0, 0, 1], translate(...scale(c, -1)));
    });
  }

  use(name) { const p = this.prog[name]; this.gl.useProgram(p.p); this.u = p.u; return p.u; }
  common() {
    const gl = this.gl, u = this.u, f = this.from, t = this.to;
    gl.uniform3fv(u.uA0, f.A); gl.uniform3fv(u.uB0, f.B); gl.uniform3fv(u.uA1, t.A); gl.uniform3fv(u.uB1, t.B);
    if (u.uTop0) { gl.uniform3fv(u.uTop0, f.T); gl.uniform3fv(u.uHor0, f.H); gl.uniform3fv(u.uTop1, t.T); gl.uniform3fv(u.uHor1, t.H); }
    if (u.uSky) gl.uniform4fv(u.uSky, this.sky);
    gl.uniform1f(u.uWave, this.wave); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uPower, this.look.power); gl.uniform1f(u.uBuild, this.build);
    gl.uniform3fv(u.uEye, this.cam.eye); gl.uniformMatrix4fv(u.uVP, false, this.cam.VP);
    if (u.uNoise) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.uNoise, 0); }
  }
  meshes(list) {
    const gl = this.gl;
    for (const m of list) { if (!m) continue; gl.uniformMatrix4fv(this.u.uBones, false, (m.bones || this.bones).flat()); gl.uniform1f(this.u.uBuild, m.bones ? 1 : this.build); gl.uniform1f(this.u.uFill, m.bones ? .42 : 0); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); }
  }
  shapes(batch) {
    if (!batch.n) return;
    const gl = this.gl, quads = batch.n / 40; gl.bindVertexArray(this.shapeVao);
    if (quads > this.shapeMax) {
      this.shapeMax = quads * 2 | 0; const ix = new Uint32Array(this.shapeMax * 6);
      for (let i = 0; i < this.shapeMax; i++) ix.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.shapeBuf); gl.bufferData(gl.ARRAY_BUFFER, batch.data.subarray(0, batch.n), gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, quads * 6, gl.UNSIGNED_INT, 0);
  }
  full(target, tex, set) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo || null); gl.viewport(0, 0, target?.w || this.W, target?.h || this.H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(this.u.uTex, 0); set?.();
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** {@code actors}: meshes with their own bones, such as the player. */
  draw(actors) {
    const gl = this.gl, L = this.look; let u;
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true);
    // shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = this.use('depth'); gl.uniformMatrix4fv(u.uVP, false, this.shadowVP); gl.uniform1f(u.uTime, this.time);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.meshes([this.island, ...actors]); gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main); gl.viewport(0, 0, this.W, this.H); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = this.use('mesh'); this.common();
    gl.uniformMatrix4fv(u.uShadowVP, false, this.shadowVP); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadow); gl.uniform1i(u.uShadow, 1);
    gl.uniform4fv(u.uCursor, L.cursor); gl.uniform1f(u.uFull, L.full); gl.uniform1f(u.uFlash, L.flash); gl.uniform3fv(u.uHit, L.hit); gl.uniform1f(u.uPulse, this.pulse);
    this.meshes([this.island, ...actors]);
    gl.disable(gl.CULL_FACE);
    // the sky comes last, so nothing is calculated for the parts you can't see
    gl.depthFunc(gl.LEQUAL); u = this.use('sky'); this.common(); gl.uniformMatrix4fv(u.uInv, false, this.cam.inv); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    u = this.use('shape'); gl.uniformMatrix4fv(u.uVP, false, this.cam.VP); this.shapes(this.solid);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (this.water) { this.use('water'); this.common(); gl.bindVertexArray(this.water.vao); gl.drawElements(gl.TRIANGLES, this.water.count, gl.UNSIGNED_INT, 0); }
    u = this.use('shape'); gl.uniformMatrix4fv(u.uVP, false, this.cam.VP); this.shapes(this.glow);
    if (L.air > .01) { u = this.use('air'); this.common(); gl.uniform1f(u.uHigh, this.cam.high); gl.uniform1f(u.uKind, L.airKind); gl.uniform1f(u.uSize, L.airSize); gl.uniform1f(u.uAmount, L.air); gl.bindVertexArray(this.empty); gl.drawArrays(gl.POINTS, 0, L.airCount); }
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.fbo); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);

    // light that spills over the edges of bright things
    gl.disable(gl.BLEND); u = this.use('down');
    this.mips.forEach((m, i) => this.full(m, i ? this.mips[i - 1].tex : this.scene.tex, () => gl.uniform1f(u.uFirst, i ? 0 : 1)));
    const s = this.project(STAR), inFront = s[2] > 0 ? smooth(1.5, .7, Math.abs(s[0] * 2 - 1)) * smooth(1.6, .8, Math.abs(s[1] * 2 - 1)) : 0;
    u = this.use('rays'); this.full(this.rays, this.mips[1].tex, () => gl.uniform3f(u.uSunAt, s[0], 1 - s[1], .11 * L.rays * inFront));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = this.use('up');
    for (let i = this.mips.length - 1; i > 0; i--) this.full(this.mips[i - 1], this.mips[i].tex, () => gl.uniform1f(u.uGain, .9));
    gl.disable(gl.BLEND);

    u = this.use('final'); const blur = L.blur > .01 && this.lastReady, keep = L.blur > .01, out = keep ? this.last[0] : null;
    this.full(out, this.scene.tex, () => {
      [[u.uBloom, this.mips[0].tex], [u.uRays, this.rays.tex], [u.uLast, this.last[1].tex]].forEach(([loc, t], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i + 1); });
      gl.uniform4f(u.uGrade, L.saturation, L.contrast, L.brightness, L.soft); gl.uniform4f(u.uShadows, ...L.shadows, L.corners); gl.uniform4f(u.uLights, ...L.lights, blur ? L.blur : 0);
      gl.uniform4f(u.uEdge, ...L.edgeColor, L.edge); gl.uniform2f(u.uHeat, s[0], 1 - s[1]); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uExposure, 1.05); gl.uniform1f(u.uKick, this.kick); gl.uniform1f(u.uFade, L.fade);
    });
    if (keep) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, out.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      this.last.reverse(); this.lastReady = true;
    } else this.lastReady = false;
  }
}

function invert(m) {
  const a = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => m[c * 4 + r]).concat([0, 1, 2, 3].map(c => c === r ? 1 : 0)));
  for (let i = 0; i < 4; i++) {
    let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i] || 1e-9; a[i] = a[i].map(v => v / d);
    for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, k) => v - f * a[i][k]); }
  }
  const o = new Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]; return o;
}

/** S, H, N and E out of cubes. The I between them is the star. */
function addLetters(mesh) {
  const S = .17, C = document.createElement('canvas'), x = C.getContext('2d', { willReadFrequently: true }); C.width = C.height = 64;
  return [['S', -14], ['H', -8.25], ['N', 8.25], ['E', 13.7]].map(([ch, cx], n) => {
    x.clearRect(0, 0, 64, 64); x.fillStyle = '#fff'; x.font = '34px Michroma, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 32, 32);
    const d = x.getImageData(0, 0, 64, 64).data, on = (i, j) => i >= 0 && j >= 0 && i < 64 && j < 64 && d[(j * 64 + i) * 4 + 3] > 110, c = [cx, 4.9, STAR[2] + .6], D = 5, bone = 11 + n;
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      if (!on(i, j)) continue;
      const px = c[0] + (i - 32) * S, py = c[1] + (32 - j) * S, rim = !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
      for (let k = 0; k < D; k++) {
        const pz = c[2] + (k - D / 2) * S, r = hash(i, j + 64 * n, k), tone = 206 + 40 * r, core = k === 2 && rim;
        const face = (nor, a, b, e, f) => { for (const p of [a, b, e, f]) mesh.put(px + p[0] * S, py + p[1] * S, pz + p[2] * S, tone, tone * .985, tone * 1.02, 255, nor, core ? MAT.GLOW : MAT.LETTER, bone, r * 255); mesh.quad(); };
        if (!on(i + 1, j)) face(0, [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]);
        if (!on(i - 1, j)) face(1, [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]);
        if (!on(i, j - 1)) face(2, [0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]);
        if (!on(i, j + 1)) face(3, [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]);
        if (k === D - 1) face(4, [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]);
        if (k === 0) face(5, [0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]);
      }
    }
    return c;
  });
}
