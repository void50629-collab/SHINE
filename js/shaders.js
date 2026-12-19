// All shaders. Colors are calculated in linear light and turned into screen colors at the very end.
const HEAD = `#version 300 es
precision highp float;
precision highp int;
const vec3 STAR = vec3(0., 4.5, -6.2);
const vec3 SUN = vec3(-.318, .742, -.59);
`;

/** Theme and sky colors. A switch runs through the world as a wave of light that starts at the star. */
const THEME = `
uniform vec3 uA0, uB0, uA1, uB1, uTop0, uHor0, uTop1, uHor1;
uniform vec4 uSky;   // stars, aurora, nebula, daylight
uniform float uWave, uTime;
float passed(vec3 p) { return 1. - smoothstep(uWave - 2.5, uWave, distance(p, STAR)); }
float front(vec3 p) { float d = distance(p, STAR) - uWave; return exp(-d * d * .35) * smoothstep(70., 30., uWave); }
vec3 theme(vec3 p, float t) { return mix(mix(uA0, uB0, t), mix(uA1, uB1, t), passed(p)); }
`;

const NOISE = `
uniform sampler2D uNoise;
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(uNoise, (i + f + .5) / 256., 0.).r; }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`;

const SKY = `
vec3 skyColor(vec3 d, float k) {
  vec3 top = mix(uTop0, uTop1, k), hor = mix(uHor0, uHor1, k);
  float h = d.y;
  vec3 c = mix(hor, top, pow(clamp(h * 1.25 + .02, 0., 1.), .55));
  c = mix(c, mix(hor, top, .55) * .62, smoothstep(.02, -.42, h));
  float s = max(dot(normalize(d * vec3(1., .6, 1.)), normalize(vec3(0., .12, -1.))), 0.);
  return c * (.82 + .4 * pow(s, 3.)) + mix(uA0, uA1, k) * (.1 * pow(s, 10.));
}
`;

export const FULL = `${HEAD}
out vec2 uv;
void main() { uv = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 1., 1.); }`;

export const SKY_F = `${HEAD}${THEME}${NOISE}${SKY}
in vec2 uv; out vec4 o;
uniform mat4 uInv; uniform vec3 uEye; uniform float uPower;
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 stars(vec3 d) {
  vec3 sum = vec3(0.);
  for (int l = 0; l < 2; l++) {
    vec3 p = d * (l == 0 ? 95. : 190.), i = floor(p), f = fract(p) - .5;
    float r = h31(i + float(l) * 17.);
    if (r > .9) {
      vec3 off = (vec3(h31(i + 3.), h31(i + 7.), h31(i + 11.)) - .5) * .6;
      float b = smoothstep(.16, 0., length(f - off)) * (.35 + .65 * h31(i + 5.)) * (.65 + .35 * sin(uTime * (1. + 2. * h31(i + 13.)) + r * 99.));
      sum += b * mix(vec3(1., .93, .85), vec3(.75, .86, 1.), h31(i + 2.)) * (l == 0 ? 1.8 : .8);
    }
  }
  return sum;
}
void main() {
  vec4 far = uInv * vec4(uv * 2. - 1., 1., 1.);
  vec3 d = normalize(far.xyz / far.w - uEye);
  // the wave runs over the sky as an angle, seen from the star
  float ang = acos(clamp(dot(d, normalize(STAR - uEye)), -1., 1.)) / 3.14159, reach = (uWave - 12.) / 46., k = 1. - smoothstep(reach - .14, reach, ang);
  vec3 c = skyColor(d, k), A = mix(uA0, uA1, k), B = mix(uB0, uB1, k), hor = mix(uHor0, uHor1, k), top = mix(uTop0, uTop1, k);
  float up = smoothstep(.0, .28, d.y);
  if (d.y > 0.) {
    if (uSky.z > .01) {
      vec2 q = d.xz / (d.y + .45) * 2.1;
      float n = fbm(q * 2.2 + fbm(q * 3.1) * 1.7), m = fbm(q * 4.1 + 9.);
      c += uSky.z * up * (B * smoothstep(.42, .85, n) * .75 + A * smoothstep(.5, .9, n * m * 1.9) * .9);
    }
    c += stars(d) * uSky.x * up;
    if (uSky.y > .01 && d.y > .04 && d.y < 1.) {
      vec3 au = vec3(0.);
      float dither = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
      for (int i = 0; i < 9; i++) {
        float s = (float(i) + dither) / 9.;
        vec2 q = d.xz / (d.y + .12) * (1. + s * .55);
        float bend = vnoise(q * .55 + uTime * .02) * 5. + q.x * .5 + uTime * .05;
        float line = pow(1. - abs(sin(q.y * .9 + bend)), 5.) * (.45 + .55 * vnoise(vec2(q.x * 5. + uTime * .25, bend)));
        au += mix(A, B, s) * line * exp(-s * 2.6);
      }
      c += au * uSky.y * .53 * smoothstep(.04, .3, d.y) * smoothstep(1.1, .5, d.y);
    }
    // high, thin clouds
    vec2 q = d.xz / (d.y + .16);
    float cl = smoothstep(.46, .86, fbm(q * vec2(.9, 2.3) + vec2(uTime * .008, 0.)));
    c = mix(c, mix(hor, vec3(1.), .12 * uSky.w) * (1.05 + .3 * uSky.w), cl * smoothstep(.03, .25, d.y) * .42);
  }
  // a sea of clouds far below
  if (d.y < -.01) {
    float t = (-26. - uEye.y) / d.y;
    vec2 p = uEye.xz + d.xz * t;
    float n = fbm(p * .035 + uTime * vec2(.02, .006)), m = fbm(p * .035 + vec2(.35, .6) + uTime * vec2(.02, .006));
    float lit = clamp((n - m) * 3.2 + .5, 0., 1.), dens = smoothstep(.22, .62, n);
    vec3 sea = mix(top * .34, hor * (.62 + .75 * lit), dens);
    c = mix(sea, c, smoothstep(70., 420., t));
  }
  float wave = exp(-pow((ang - reach) * 13., 2.)) * smoothstep(70., 40., uWave);
  c += A * wave * .9;
  o = vec4(c * uPower, 1.);
}`;

export const MESH_V = `${HEAD}
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aCol; layout(location = 2) in vec4 aInf;
uniform mat4 uVP, uBones[16]; uniform float uTime, uBuild;
out vec3 vPos, vCol, vNor; out vec3 vInf;
void main() {
  int n = int(aInf.x + .5);
  vec3 nor = n == 0 ? vec3(1, 0, 0) : n == 1 ? vec3(-1, 0, 0) : n == 2 ? vec3(0, 1, 0) : n == 3 ? vec3(0, -1, 0) : n == 4 ? vec3(0, 0, 1) : vec3(0, 0, -1);
  mat4 bone = uBones[int(aInf.z + .5)];
  vec4 p = bone * vec4(aPos, 1.);
  float r = aInf.w / 255.;
  if (aInf.y > 3.5 && aInf.y < 4.5 || aInf.y > .5 && aInf.y < 1.5) {
    // wind: grass tips a lot, leaves a little
    float amt = aInf.y > 2. ? .13 : .035, gust = sin(p.x * .35 + p.z * .25 - uTime * 1.3);
    p.x += amt * (sin(uTime * 1.9 + p.x * .9 + p.z * .6) + gust);
    p.z += amt * .6 * cos(uTime * 1.6 + p.z * .8 + p.x * .4);
  }
  if (uBuild < 1.) {
    // the island flies together, cube by cube
    float t = clamp(uBuild * 1.9 - length(p.xz) * .028 - r * .38, 0., 1.), e = pow(1. - t, 3.);
    p.xyz += e * vec3(sin(r * 43.) * 16., -10. - 16. * r, cos(r * 71.) * 16.);
  }
  vPos = p.xyz; vCol = aCol.rgb * aCol.rgb * (.62 + .38 * aCol.rgb); vNor = mat3(bone) * nor; vInf = vec3(aInf.y, aCol.a, r);
  gl_Position = uVP * p;
}`;

export const MESH_F = `${HEAD}${THEME}${NOISE}${SKY}
in vec3 vPos, vCol, vNor, vInf; out vec4 o;
uniform vec3 uEye, uHit; uniform vec4 uCursor; uniform mat4 uShadowVP; uniform highp sampler2DShadow uShadow;
uniform float uPower, uFull, uFlash, uPulse, uFill;
float shade(vec3 p, vec3 n) {
  vec4 s = uShadowVP * vec4(p + n * .06, 1.);
  vec3 q = s.xyz * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.;
  float a = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), sum = 0.;
  mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 P[5] = vec2[5](vec2(0.), vec2(.9, .1), vec2(-.2, .85), vec2(-.8, -.35), vec2(.3, -.9));
  for (int i = 0; i < 5; i++) sum += texture(uShadow, vec3(q.xy + rot * P[i] * .0011, q.z - .0012));
  return sum * .2;
}
float sparkle(vec2 p, float r) { p = abs(p) / r; return 1. - pow(p.x + 1e-4, .56) - pow(p.y + 1e-4, .56); }
void main() {
  int mat = int(vInf.x + .5);
  float ao = vInf.y, r = vInf.z, k = passed(vPos);
  vec3 N = normalize(vNor), V = normalize(uEye - vPos), alb = vCol, glow = vec3(0.);
  vec3 A = theme(vPos, 0.), B = theme(vPos, 1.), top = mix(uTop0, uTop1, k), hor = mix(uHor0, uHor1, k);
  if (mat == 1) { alb = mix(mix(A, B, r), vec3(1.), .16) * (.5 + .55 * r); }
  else if (mat == 2) { glow = pow(mix(A, B, r * .5), vec3(1.25)) * (1.9 + .8 * sin(uTime * 1.3 + vPos.x * .5 + vPos.y * .7)); alb = A; }
  else if (mat == 3 || mat == 4) { alb = mix(alb, alb * .4 + A * .34 * (.6 + .5 * r), .62); if (mat == 4) alb *= 1.2; }
  else if (mat == 5) {
    // lines of light in the stone floor
    vec2 p = vPos.xz; float d = length(p);
    if (N.y > .5) {
      vec2 c = abs(fract(p * 2.) - .5);
      alb *= 1. - .35 * smoothstep(.44, .5, max(c.x, c.y));
      float s = sparkle(p, 4.4), w = fwidth(s) + 1e-4, ring = smoothstep(.06, .03, abs(d - 4.85)) + .7 * smoothstep(.045, .02, abs(d - 2.05)) * step(0., -s);
      float line = smoothstep(.03 + w, .03, abs(s)) * step(.35, d) + ring;
      float run = .35 + .65 * pow(.5 + .5 * sin(atan(p.y, p.x) * 2. - uTime * .9), 3.) + 2.2 * exp(-pow(d - uPulse, 2.) * 3.);
      glow = mix(A, B, .4) * (line * run * 1.25 + .07 * step(0., s) + .45 * exp(-pow(d - uPulse, 2.) * 2.) * smoothstep(6., 3., uPulse));
    }
  }
  else if (mat == 8) { float h = clamp((vPos.y - 2.) / 6., 0., 1.), run = exp(-pow(mod(vPos.x * .06 - vPos.y * .03 - uTime * .22, 2.4) - 1.2, 2.) * 60.); glow = mix(mix(A, B, .4), vec3(1.), .12 + .5 * h) * (.42 + .4 * h + 1.1 * run); alb = mix(vec3(.6), A, .3); }
  else if (mat == 6) { alb = A; glow = pow(mix(A, B, .3), vec3(1.3)) * 1.5; }
  float nl = max(dot(N, SUN), 0.), sh = nl > 0. ? shade(vPos, N) : 0.;
  vec3 sun = mix(hor, vec3(1., .95, .88), .35 + .3 * uSky.w) * (.5 + 1.9 * uSky.w);
  vec3 sky = mix(mix(hor, top, .35) * .5 + vec3(.02), mix(top, hor, .45) + vec3(.03), N.y * .5 + .5) * (.5 + .7 * uSky.w);
  vec3 L = sun * nl * sh + sky * ao * ao;
  if (mat == 1 || mat == 4) L += sun * .42 * (.4 + .6 * sh) * ao; // light shines through leaves
  vec3 to = STAR + vec3(0., 0., sign(vPos.z - STAR.z) * .6) - vPos; float d2 = dot(to, to);
  L += A * (max(dot(N, to) / sqrt(d2), 0.) * .8 + .2) * 13. / (d2 + 5.) * mix(.5, 1., ao);
  to = uCursor.xyz - vPos; d2 = dot(to, to);
  L += B * uCursor.w * (max(dot(N, to) / sqrt(d2), 0.) * .8 + .2) * 3.4 / (d2 + .7);
  L += uFill * max(dot(N, V), 0.) * mix(vec3(1.), A, .35);
  L = mix(L, vec3(1.15), uFull * .75);
  float rim = pow(1. - max(dot(N, V), 0.), 4.);
  vec3 c = alb * L + rim * hor * .12 * ao;
  if (mat == 7) c = mix(c, uHit * 1.4, uFlash * .62);
  c += glow + A * front(vPos) * (1.6 + 2. * ao);
  // haze: thick below the island, thin far away
  float dist = distance(uEye, vPos), fog = 1. - exp(-max(dist - 17., 0.) * .0085 - max(-vPos.y - 5., 0.) * .035);
  c = mix(c, skyColor(-V, k) * uPower, clamp(fog, 0., 1.));
  o = vec4(c * mix(uPower, 1., .25), 1.);
}`;

export const DEPTH_F = `${HEAD} void main() {}`;

export const WATER_V = `${HEAD}
layout(location = 0) in vec4 aPos; uniform mat4 uVP; uniform float uBuild; out vec4 vP;
void main() { vP = aPos; gl_Position = uVP * vec4(aPos.xyz - vec3(0., 12. * pow(1. - clamp(uBuild * 2. - 1., 0., 1.), 3.), 0.), 1.); }`;
export const WATER_F = `${HEAD}${THEME}${NOISE}${SKY}
in vec4 vP; out vec4 o; uniform vec3 uEye; uniform float uPower, uBuild;
void main() {
  vec3 p = vP.xyz, V = normalize(uEye - p), A = theme(p, .3); float k = passed(p); vec3 c; float a;
  if (vP.w < .5) {
    vec2 q = p.xz * 1.6; float t = uTime * .5;
    vec2 g = vec2(vnoise(q + t) - vnoise(q + t + vec2(.4, 0.)), vnoise(q - t) - vnoise(q - t + vec2(0., .4)));
    vec3 N = normalize(vec3(g.x * .5, 1., g.y * .5)), R = reflect(-V, N); R.y = abs(R.y);
    float f = .12 + .88 * pow(1. - max(dot(N, V), 0.), 4.);
    vec3 deep = mix(mix(uTop0, uTop1, k), A, .25) * .35;
    vec3 sd = normalize(STAR - p);
    c = mix(deep, skyColor(R, k), f) + A * pow(max(dot(R, sd), 0.), 40.) * 2.4;
    c += A * smoothstep(.72, .8, vnoise(q * 2.2 + vec2(t * 1.4, 0.))) * .35;
    a = .9;
  } else {
    float s = vP.w - 1.;
    float n = vnoise(vec2(p.z * 5., s * 9. - uTime * 2.3)) * .6 + vnoise(vec2(p.z * 13., s * 22. - uTime * 4.)) * .4;
    c = mix(skyColor(vec3(0., .3, -.95), k), vec3(1.), .25) * (.5 + .9 * n) + A * .35 * n;
    a = smoothstep(.18 + s * .5, .75 + s * .25, n + .25) * (1. - s) * .95;
  }
  a *= smoothstep(.6, 1., uBuild);
  o = vec4((c + A * front(p)) * uPower * a, a);
}`;

/** Wings, light rings, sparks: shapes that are built again for every frame. */
export const SHAPE_V = `${HEAD}
layout(location = 0) in vec3 aPos; layout(location = 1) in vec4 aCol; layout(location = 2) in vec3 aUv;
uniform mat4 uVP; out vec4 vCol; out vec3 vUv;
void main() { vCol = aCol; vUv = aUv; gl_Position = uVP * vec4(aPos, 1.); }`;
export const SHAPE_F = `${HEAD}
in vec4 vCol; in vec3 vUv; out vec4 o;
void main() {
  int kind = int(vUv.z + .5); float m = 1.; vec2 p = vUv.xy;
  if (kind == 1) { m = max(1. - dot(p, p), 0.); m = m * m * m; }
  else if (kind == 2) m = smoothstep(1., .8, length(p));
  else if (kind == 3) { vec2 q = abs(p); float f = pow(q.x + 1e-4, .56) + pow(q.y + 1e-4, .56) - 1.; m = clamp(.5 - f / max(fwidth(f), 1e-4), 0., 1.); }
  else if (kind == 4) { vec2 q = p * 1.22 + vec2(0., .12); float f = dot(q, q) - 1.; m = smoothstep(.12, -.02, f * f * f - q.x * q.x * q.y * q.y * q.y); }
  if (m <= .002) discard;
  o = vCol * m;
}`;

/** What floats in the air. Every place is calculated from a number, so nothing has to be stored. */
export const AIR_V = `${HEAD}
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uHigh, uKind, uSize, uAmount;
out vec3 vS; out float vA;
float h(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float i = float(gl_VertexID); int kind = int(uKind + .5);
  vec3 s = vec3(h(i * 1.17 + .3), h(i * 2.31 + 1.7), h(i * 3.73 + 5.1)), box = vec3(34., 17., 34.), v;
  if (kind == 0) v = vec3(.05, .02, .03); else if (kind == 1) v = vec3(.6, -.75, .35); else if (kind == 2) v = vec3(.25, -1., .2); else if (kind == 3) v = vec3(.04, .05, 0.); else if (kind == 4) v = vec3(.25, 1.05, .1); else v = vec3(.4, -17., 0.);
  float own = .6 + .8 * h(i * 5.9);
  vec3 p = fract(s + v * uTime * own / box);
  vec3 f = smoothstep(vec3(0.), vec3(.12), p) * smoothstep(vec3(1.), vec3(.88), p);
  p = (p - .5) * box + vec3(0., 5., 0.);
  float w = kind == 5 ? 0. : kind == 1 || kind == 4 ? .8 : .45, t = uTime * own;
  p += w * vec3(sin(t * .9 + i), .5 * sin(t * .7 + i * 1.7), cos(t * .8 + i * .6));
  vec4 q = uVP * vec4(p, 1.); gl_Position = q;
  float size = (kind == 1 ? .17 : kind == 2 ? .085 : kind == 5 ? .5 : kind == 3 ? .1 : .13) * uSize * (.6 + .8 * h(i * 7.7));
  float px = size * uHigh / q.w; gl_PointSize = clamp(px, 1.5, 190.);
  float blink = kind == 0 ? pow(.5 + .5 * sin(t * 1.4 + i * 2.), 2.) : kind == 3 || kind == 4 ? .55 + .45 * sin(t * 3. + i) : 1.;
  vA = f.x * f.y * f.z * blink * uAmount * min(px / 1.5, 1.) * smoothstep(.8, 2.6, q.w);
  vS = vec3(h(i * 9.1), t * (1. + h(i * 4.3)) + i, h(i * 11.3));
}`;
export const AIR_F = `${HEAD}${THEME}
in vec3 vS; in float vA; out vec4 o; uniform float uKind, uPower;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.; int kind = int(uKind + .5); vec3 A = mix(uA0, uA1, step(20., uWave)), B = mix(uB0, uB1, step(20., uWave)), c; float a, add = 0.;
  if (kind == 1) {
    float s = sin(vS.y * .7), k = cos(vS.y * .7); p = mat2(k, s, -s, k) * p; p.y /= .3 + .5 * abs(sin(vS.y * 1.3));
    a = smoothstep(1., .75, length(p * vec2(1., 1.35) + vec2(0., .25 * p.x * p.x))); c = mix(mix(A, B, vS.x), vec3(1.), .35) * (.55 + .45 * p.x * .5 + .3) * uPower;
  } else if (kind == 2) { a = smoothstep(1., .35, length(p)); c = mix(vec3(.95), A, .12) * uPower; }
  else if (kind == 5) { a = smoothstep(.06, .0, abs(p.x)) * smoothstep(1., .2, abs(p.y)) * .4; c = mix(vec3(.8), A, .25) * uPower; }
  else if (kind == 3) { vec2 q = abs(p); float f = pow(q.x, .5) + pow(q.y, .5); a = smoothstep(1., .75, f) + .3 * pow(max(1. - length(p), 0.), 3.); c = mix(vec3(1.), mix(A, B, vS.x), .55) * 2.2; add = 1.; }
  else { float d = length(p); a = smoothstep(.32, .2, d) * 1.6 + .35 * pow(max(1. - d, 0.), 3.); c = mix(A, B, vS.x) * 2.; add = 1.; }
  a *= vA; if (a < .004) discard;
  o = vec4(c * a, a * (1. - add));
}`;

export const DOWN_F = `${HEAD}
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform float uFirst;
vec3 s(vec2 d) { vec3 c = textureLod(uTex, uv + d / vec2(textureSize(uTex, 0)), 0.).rgb; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c = min(c, vec3(24.)) * smoothstep(1., 3., l) / (1. + l * .06); } return c; }
void main() { o = vec4(s(vec2(0.)) * .25 + (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * .125 + (s(vec2(2, 0)) + s(vec2(-2, 0)) + s(vec2(0, 2)) + s(vec2(0, -2))) * .0625, 1.); }`;
export const UP_F = `${HEAD}
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform float uGain;
void main() { vec2 p = 1. / vec2(textureSize(uTex, 0)); vec3 c = vec3(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uTex, uv + vec2(x, y) * p, 0.).rgb * float((2 - abs(x)) * (2 - abs(y)));
  o = vec4(c / 16. * uGain, 1.); }`;
export const RAYS_F = `${HEAD}
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec3 uSunAt;
void main() { vec2 d = (uSunAt.xy - uv) / 30.; vec2 p = uv + d * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec3 c = vec3(0.); float w = 1.;
  for (int i = 0; i < 28; i++) { c += textureLod(uTex, p, 0.).rgb * w; w *= .945; p += d; }
  o = vec4(c / 15. * uSunAt.z, 1.); }`;

/** Tone curve, then the client's own color filter, exactly as it works in the game. */
export const FINAL_F = `${HEAD}
in vec2 uv; out vec4 o;
uniform sampler2D uTex, uBloom, uRays, uLast;
uniform vec4 uGrade, uShadows, uLights, uEdge; uniform vec2 uHeat; uniform float uTime, uExposure, uKick, uFade;
vec3 curve(vec3 x) { x *= .72; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 c2 = uv - uHeat, dir = c2 * uKick; vec3 c;
  c.r = texture(uTex, uv - dir * .012).r; c.g = texture(uTex, uv).g; c.b = texture(uTex, uv + dir * .012).b;
  vec3 bl = textureLod(uBloom, uv, 0.).rgb;
  c += bl * .085 + textureLod(uRays, uv, 0.).rgb;
  c = pow(curve(c * uExposure), vec3(1. / 2.2));
  if (uGrade.w > .001) { vec3 s = pow(curve(bl * .16 + textureLod(uTex, uv, 0.).rgb * .5), vec3(1. / 2.2)); c = mix(c, 1. - (1. - c) * (1. - s * s), uGrade.w); }
  c = (c - .5) * uGrade.y + .5; c = max(c * uGrade.z, 0.);
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uGrade.x);
  c += uShadows.rgb * (1. - clamp(l, 0., 1.)) + uLights.rgb * clamp(l, 0., 1.);
  float d = length((uv - .5) * vec2(1.25, 1.35));
  c *= 1. - (.3 + uShadows.w * .7) * smoothstep(.35, 1.05, d);
  c = mix(c, uEdge.rgb, uEdge.a * smoothstep(.42, .95, d));
  c = clamp(c, 0., 1.) * uFade;
  if (uLights.w > .001) { vec3 last = texture(uLast, uv).rgb, gap = c - last; c = last + sign(gap) * max(abs(gap) * (1. - uLights.w), min(abs(gap), vec3(1. / 255.))); }
  c += (fract(52.98 * fract(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(.0671, .00584)))) - .5) / 160.;
  o = vec4(c, 1.);
}`;
