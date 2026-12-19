// One star lights the whole page. Letters, the menu and the wings stand in its way, so shafts of light stream past them.
const V = `#version 300 es
out vec2 uv;
void main() { uv = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); uv.y = 1. - uv.y; }`;

const F = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D mask;
uniform float t, aspect, power, wave, shade, turn;
uniform vec3 star, A0, B0, C0, A1, B1, C1;
uniform vec2 from;
uniform vec4 sky0, sky1;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

// the menu backgrounds of the client, made large
float aurora(vec2 u, float t) {
  float s = 0.;
  for (int i = 0; i < 3; i++) {
    float l = float(i), w = .5 * sin(u.x * 4. + 5. * t + l * 2.) + .5 * sin(u.x * 7.5 - 3. * t + l), low = .4 + .13 * w + l * .09;
    float r = .62 + .24 * sin(u.x * 23. + 9. * t + l * 4. + w * 2.) + .14 * sin(u.x * 51. - 7. * t + l * 7.);
    s += r * pow(clamp(u.y / low, 0., 1.), 1.6) * (1. - smoothstep(low * .85, low + .24, u.y));
  }
  return s;
}
float drift(vec2 u, float t, float s) {
  float a = 0.;
  for (int i = 0; i < 3; i++) { float l = float(i) + s * 3.; vec2 c = .5 + .5 * vec2(sin(t * (1. + float(i)) + l * 1.9), sin(t * (3. - float(i)) + l * 2.7 + 1.)), d = (u - c) * vec2(aspect, 1.); a += exp(-dot(d, d) * 4.); }
  return a;
}
vec3 skies(vec4 k, vec2 u, vec3 A, vec3 B) {
  vec3 c = vec3(0.); float T = t * .05;
  if (k.x > .01) c += k.x * (A * aurora(u, T) * .3 + B * aurora(u * vec2(1., 1.12) + vec2(.23, 0.), T + 1.) * .24);
  if (k.y > .01) c += k.y * (A * drift(u, T * 2., 0.) * .16 + B * drift(u, T * 2., 1.) * .15);
  if (k.z > .01) for (int l = 0; l < 2; l++) {
    vec2 p = u * vec2(aspect, 1.) * (11. + 9. * float(l)) + vec2(t * .03, star.y * 1.5 * float(l + 1)), i = floor(p), f = fract(p) - .5; float r = h(i + float(l) * 31.);
    vec2 q = f - (vec2(h(i + 1.), h(i + 2.)) - .5) * .7; float d = length(q), w = abs(sin(t * (.4 + r) + r * 40.));
    c += k.z * mix(vec3(1.), A, h(i + 7.) * .7) * step(.45, r) * (smoothstep(.06, .01, d) + .12 * w * smoothstep(.28, 0., abs(q.x) + abs(q.y) * 12.) + .12 * w * smoothstep(.28, 0., abs(q.y) + abs(q.x) * 12.)) * (.25 + .75 * w);
  }
  if (k.w > .01) for (int l = 0; l < 3; l++) {
    vec2 p = u * vec2(aspect, 1.) * (6. + 4. * float(l)); p.y += t * (.3 + .2 * float(l)); p.x += .3 * sin(p.y * .7 + float(l)); vec2 i = floor(p), f = fract(p) - .5; float r = h(i + float(l) * 9.);
    float d = length(f - (vec2(r, h(i + 3.)) - .5) * .6); c += k.w * mix(A, B, h(i + 5.)) * step(.5, r) * (smoothstep(.06, .015, d) + .28 * exp(-d * 10.)) * (.5 + .5 * sin(t * 2. + r * 30.));
  }
  return c;
}
void main() {
  vec2 q = (uv - star.xy) * vec2(aspect, 1.); float d = length(q), s = max(star.z, .001), a = atan(q.y, q.x);
  // a theme change runs over the page as a ring of light
  float w = length((uv - from) * vec2(aspect, 1.)) + .025 * sin(atan(uv.y - from.y, uv.x - from.x) * 5. + t), m = smoothstep(wave, wave - .12, w), front = exp(-pow((w - wave + .06) * 9., 2.)) * step(wave, 2.6);
  vec3 A = mix(A0, A1, m), B = mix(B0, B1, m), C = mix(C0, C1, m); vec4 K = mix(sky0, sky1, m);

  // how much stands between this point and the star
  float grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), block = 0.; vec2 stepTo = (star.xy - uv) / 44.;
  for (int i = 0; i < 44; i++) block += texture(mask, uv + stepTo * (float(i) + grain)).a;
  float clear = exp(-block / 44. * d * 10. * shade);

  float r = .5 + .24 * sin(a * 11. + t * .23) + .16 * sin(a * 23. - t * .37) + .1 * sin(a * 41. + t * .5);
  float ray = exp(-d * 1.75) * (.2 + 1.25 * r * smoothstep(s * .2, s * 2.4, d)), halo = s * .34 / (d + s * .32), near = exp(-d * d / (s * s * .5));
  float cross = exp(-abs(q.y) * 70.) * exp(-abs(q.x) * 2.6) + exp(-abs(q.x) * 70.) * exp(-abs(q.y) * 3.4);
  vec3 c = C * 1.1 + skies(K, uv, A, B) * (.35 + .65 * clear);
  c += power * clear * (mix(B, A, smoothstep(0., .55, d)) * (ray * .95 + halo * .5) + A * cross * .22);
  c += power * B * near * .8 + (A + B) * front * .34;
  c = 1. - exp(-c * 1.15);

  // the star itself
  float ct = cos(turn), st = sin(turn); vec2 e = abs(mat2(ct, -st, st, ct) * q) / s; float f = sqrt(sqrt(e.x) * 1. + 0.) + 0.; f = pow(e.x, .56) + pow(e.y, .56); float g = fwidth(f);
  c = mix(c, mix(vec3(1.), B, smoothstep(.55, 1., f) * .28), smoothstep(1. + g, 1. - g, f) * clamp(power * 3., 0., 1.));
  o = vec4(c + (grain - .5) / 200., 1.);
}`;

export const KIND = { Sunrise: [0, 0, 0, 0], Aurora: [1, 0, 0, 0], Drift: [0, 1, 0, 0], Stars: [0, 0, 1, 0], Sparks: [0, 0, 0, 1], None: [0, 0, 0, 0] };
export const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

export class Sky {
  star = [.5, .45, .001]; power = 0; shade = 1; turn = 0; wave = 9; from = [.5, .45]; scale = 1;
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
    this.canvas = canvas; const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    this.u = Object.fromEntries(Array.from({ length: gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(p, i).name).map(n => [n, gl.getUniformLocation(p, n)]));
    this.mask = document.createElement('canvas'); this.ink = this.mask.getContext('2d');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  size(w, h) {
    const k = Math.min(1, 1500 / Math.max(w, h)) * this.scale; this.w = w; this.h = h; this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k);
    this.k = Math.min(.5, 720 / Math.max(w, h)); this.mask.width = Math.ceil(w * this.k); this.mask.height = Math.ceil(h * this.k);
  }
  paint(theme, kind, from) {
    const next = { A: rgb(theme.a), B: rgb(theme.b), C: rgb(theme.base), K: KIND[kind] || KIND.None };
    this.old = this.now || next; this.now = next; this.from = from ? [...from] : this.star.slice(0, 2); this.wave = this.old === next ? 9 : 0;
  }
  /** Starts the picture of everything that blocks light, drawn in page pixels. */
  begin() { const c = this.ink; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.mask.width, this.mask.height); c.setTransform(this.k, 0, 0, this.k, 0, 0); c.globalAlpha = 1; c.fillStyle = '#fff'; return c; }
  draw(time) {
    const { gl, u, old, now } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    // An empty border, or letters that leave the screen would cast endless shadows.
    const { ink, mask: { width: mw, height: mh } } = this; ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, mw, 2); ink.clearRect(0, mh - 2, mw, 2); ink.clearRect(0, 0, 2, mh); ink.clearRect(mw - 2, 0, 2, mh);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mask);
    for (const [n, v] of [['t', time], ['aspect', this.w / this.h], ['power', this.power], ['wave', this.wave], ['shade', this.shade], ['turn', this.turn]]) gl.uniform1f(u[n], v);
    gl.uniform3fv(u.star, this.star); gl.uniform2fv(u.from, this.from); gl.uniform4fv(u.sky0, old.K); gl.uniform4fv(u.sky1, now.K);
    for (const n of 'ABC') { gl.uniform3fv(u[n + 0], old[n]); gl.uniform3fv(u[n + 1], now[n]); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
