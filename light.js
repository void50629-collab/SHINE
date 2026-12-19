// The light behind the menu. The menu covers it like an eclipse; without the menu it is the SHINE star.
const light = (() => {
  const canvas = document.getElementById('light'), hero = document.getElementById('hero'), client = document.getElementById('client');
  const state = { menu: 0, menuTo: 1, power: 0, x: 0, xTo: 0 };
  const api = { menu: on => { state.menuTo = on ? 1 : 0; wake(); }, recolor: () => { target = colors(); wake(); } };
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) { hero.classList.add('flat'); return api; }

  const frag = `
precision highp float;
uniform vec2 size; uniform float px, time, menu, power, shift;
uniform vec4 box; uniform vec3 lit, glow;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(vec2(i, 7.)), hash(vec2(i + 1., 7.)), f); }
float round_box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

void main() {
  vec2 p = gl_FragCoord.xy / px; p.y = size.y - p.y;
  vec2 mid = (box.xy + box.zw) * .5, half_ = (box.zw - box.xy) * .5;
  float wide = min(1., half_.x / 420.);
  float d = round_box(p - mid, half_, 18.);
  vec2 sun = vec2(min(mid.x, size.x * .5) + shift * 70., box.y + mix(170., 34., menu));
  vec2 v = p - sun;
  float far = length(v * vec2(mix(1., .6, menu), 1.));

  // shafts of light, drifting slowly
  float a = atan(v.x, -v.y);
  float beams = noise(a * 5. + 40. + time * .05) * noise(a * 13. + 90. - time * .07) + .35 * noise(a * 31. + 20. + time * .04) * noise(a * 7. + 60.);
  float shaft = beams * exp(-length(v) / (330. * wide)) * smoothstep(1.75, .35, abs(a) * menu);

  // with the menu: a bright rim along its top edge
  float along = exp(-pow(abs(v.x) / (half_.x * .72 + 1.), 2.));
  float rim = (exp(-max(d, 0.) / 7.) * .95 + exp(-max(d, 0.) / 46.) * .5) * along * smoothstep(260., -20., p.y - box.y);
  float halo = exp(-far / (150. * wide)) * .8;
  float seams = .12 + 1.5 * along * exp(-max(p.y - box.y, 0.) / 210.);
  float with_menu = mix(rim + halo + shaft * .52, seams, smoothstep(.5, -.5, d));

  // without it: a four pointed star
  vec2 q = abs(v) / 250. / wide;
  float s = sqrt(q.x) + sqrt(q.y);
  float star = exp(-s * s * 3.2) * 2.6 + exp(-length(v) / 60.) * .6;
  float without = star + halo * .55 + shaft * .55;

  float i = mix(without, with_menu, menu) * power;
  vec3 night = vec3(.043, .047, .067);
  vec3 sky = vec3(.035, .05, .15) * exp(-length(v * vec2(.5, .8)) / 460.) * power * .8;
  vec3 c = mix(glow, lit, .3) * i * .8 + lit * i * i * .8 + vec3(1., .93, .8) * pow(i, 4.) * .35;
  c = night + (sky + 1. - exp(-c * 1.25)) * (1. - night);
  c = mix(c, night, smoothstep(size.y * .62, size.y * .97, p.y));
  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 110.;
  gl_FragColor = vec4(c, 1.);
}`;
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { hero.classList.add('flat'); return api; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(prog, name);
  const U = Object.fromEntries(['size', 'px', 'time', 'menu', 'power', 'shift', 'box', 'lit', 'glow'].map(n => [n, u(n)]));

  function colors() {
    const css = getComputedStyle(document.documentElement);
    return ['--lit', '--glow'].flatMap(n => {
      const h = css.getPropertyValue(n).trim();
      return [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.6);
    });
  }
  let target = colors(), now = target.slice(), W = 0, H = 0, px = 1, rect = [0, 0, 1, 1];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function measure() {
    W = hero.clientWidth; H = hero.clientHeight;
    px = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.2e6 / (W * H)));
    canvas.width = Math.round(W * px); canvas.height = Math.round(H * px);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const x = client.offsetLeft, y = client.offsetTop;
    rect = [x, y, x + client.offsetWidth, y + client.offsetHeight];
    wake();
  }

  let frame = 0, last = 0, seen = true;
  function wake() { if (!frame) { last = 0; frame = requestAnimationFrame(draw); } }
  function draw(t) {
    frame = 0;
    const dt = last ? Math.min((t - last) / 1000, .05) : .016;
    last = t;
    const go = (from, to, speed) => still ? to : from + (to - from) * (1 - Math.exp(-dt * speed));
    state.power = go(state.power, 1, 2.2);
    if (state.power > .55 || still) state.menu = go(state.menu, state.menuTo, 4.5);
    state.x = go(state.x, state.xTo, 3);
    now = now.map((c, i) => go(c, target[i], 3));
    gl.uniform2f(U.size, W, H); gl.uniform1f(U.px, px); gl.uniform1f(U.time, still ? 12 : t / 1000 % 4000);
    gl.uniform1f(U.menu, state.menu); gl.uniform1f(U.power, state.power); gl.uniform1f(U.shift, state.x);
    gl.uniform4f(U.box, ...rect); gl.uniform3f(U.lit, ...now.slice(0, 3)); gl.uniform3f(U.glow, ...now.slice(3));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (seen && !still) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(measure).observe(hero);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }).observe(hero);
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') state.xTo = e.clientX / innerWidth * 2 - 1; });
  canvas.addEventListener('webglcontextlost', () => hero.classList.add('flat'));
  measure();
  return api;
})();
