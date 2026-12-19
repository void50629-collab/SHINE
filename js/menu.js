// The SHINE menu, rebuilt for the browser: same pages, tiles, tuning panel, dock and animated backgrounds as in the game.
import { CATEGORIES, MODS, THEMES } from './client.js?v=5';
import { sfx } from './sound.js?v=5';

const ICONS = {
  Visuals: '<path d="M1.5 8 4.5 4.8 8 3.6l3.5 1.2L14.5 8l-3 3.2L8 12.4l-3.5-1.2Z"/><circle class="f" cx="8" cy="8" r="2"/>',
  HUD: '<rect x="1.5" y="2.5" width="13" height="9" rx="1.8"/><path d="M5.5 14h5M4.5 5.5h3M4.5 8H10"/>',
  Cosmetics: '<path d="M5.5 2.6 1.8 5l1.4 2.6 1.4-.8v6.6h6.8V6.8l1.4.8L14.2 5l-3.7-2.4L8 4.4Z"/>',
  Spearmace: '<path d="m2.4 13.6 5.8-5.8M10.2 1.8l4 4-3.6 3.6-4-4Z"/><circle class="f" cx="10.4" cy="5.6" r="1.1"/>',
  Utility: '<circle cx="4.5" cy="4.5" r="2.1"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><circle cx="11.5" cy="11.5" r="2.1"/>',
  Misc: '<circle cx="8" cy="8" r="5.9"/><circle class="f" cx="4.9" cy="8" r="1"/><circle class="f" cx="8" cy="8" r="1"/><circle class="f" cx="11.1" cy="8" r="1"/>',
  Style: '<circle cx="8" cy="8" r="2.7"/><path d="M13.2 8h1.5M1.3 8h1.5M8 1.3v1.5M8 13.2v1.5M11.7 4.3l1-1M3.3 12.7l1-1M4.3 4.3l-1-1M12.7 12.7l-1-1"/>',
  Search: '<circle cx="7" cy="7" r="4.3"/><path d="m10.4 10.4 3.1 3.1"/>', Close: '<path d="m4 4 8 8M12 4l-8 8"/>',
  Reset: '<path d="M5.8 2.8 3 5.5l2.8 2.7M3 5.5h8l2 2V10l-2 2H5"/>', Tune: '<path d="M2 4.5h6.2M12 4.5h2M2 11.5h2M8 11.5h6"/><circle cx="10" cy="4.5" r="1.8"/><circle cx="6" cy="11.5" r="1.8"/>',
};
export const icon = name => `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`;
const SCENES = ['Sunrise', 'Aurora', 'Drift', 'Stars', 'Sparks', 'None'];
const PAGES = [...Object.keys(CATEGORIES), 'Style'];

export class Menu {
  page = 'Visuals'; filter = 'All'; selected = null; query = ''; scene = 'Sunrise'; open = false;
  /** {@code on}: toggle(mod), set(mod), theme(index), hue(value or null), close(), state() → {theme, hue} */
  constructor(root, on) {
    this.root = root; this.on = on;
    root.innerHTML = `<div class="gbox">
      <div class="gtop glass"><span class="glogo"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><b>SHINE</b></span>
        <label class="gsearch">${icon('Search')}<input type="search" placeholder="Search all modules" aria-label="Search all modules" autocomplete="off" spellcheck="false"></label>
        <span class="gclock"></span><button type="button" class="gx" aria-label="Close the menu">${icon('Close')}</button></div>
      <div class="gmain glass"><canvas aria-hidden="true"></canvas><div class="gpage"></div></div>
      <div class="gdock glass" role="tablist" aria-label="Pages">${PAGES.map(p => `${p === 'Style' ? '<i></i>' : ''}<button type="button" role="tab" data-page="${p}" aria-label="${p}">${icon(p)}<span>${p}</span></button>`).join('')}</div></div>`;
    this.box = root.querySelector(".gbox"); this.body = root.querySelector('.gpage'); this.field = root.querySelector('input'); this.light = new Light(root.querySelector('canvas'));
    this.field.addEventListener('input', () => { this.query = this.field.value.trim().toLowerCase(); this.selected = null; this.render(); });
    root.querySelector('.gx').onclick = () => on.close();
    root.querySelectorAll('[data-page]').forEach(b => b.onclick = () => { this.query = this.field.value = ''; this.page = b.dataset.page; this.selected = null; this.filter = 'All'; sfx('tick'); this.render(); });
    root.addEventListener('contextmenu', e => { const t = e.target.closest('.tile'); if (t) { e.preventDefault(); this.tune(t.dataset.mod); } });
    this.body.addEventListener('pointermove', e => { const t = e.target.closest('.tile'); if (t) { const r = t.getBoundingClientRect(), k = r.width / t.offsetWidth; t.style.setProperty('--mx', (e.clientX - r.left) / k + 'px'); t.style.setProperty('--my', (e.clientY - r.top) / k + 'px'); } });
    const fit = () => this.box.style.setProperty('--fit', Math.min(1.25, (innerWidth - 48) / 1120, (innerHeight - 36) / 724));
    addEventListener('resize', fit); fit();
    this.render();
  }
  show(open) { if (this.open === open) return; this.open = open; this.root.classList.toggle('open', open); this.root.inert = !open; if (open) this.render(); }
  tune(name) { this.selected = this.selected === name ? null : name; sfx('tick'); this.render(false); }

  render(fresh = true) {
    const searching = !!this.query, page = searching ? 'Search' : this.page;
    this.root.querySelectorAll('[data-page]').forEach(b => b.setAttribute('aria-selected', !searching && b.dataset.page === this.page));
    this.body.classList.toggle('fresh', fresh);
    if (page === 'Style') return this.style();
    const base = searching ? Object.values(MODS).filter(m => (m.name + ' ' + m.text + ' ' + m.category).toLowerCase().includes(this.query)) : CATEGORIES[page];
    const on = base.filter(m => m.on).length, list = this.filter === 'On' ? base.filter(m => m.on) : base;
    const old = this.body.querySelector('.tiles')?.scrollTop;
    this.body.innerHTML = `<div class="gleft"><div class="ghead"><h3>${page}</h3><span class="chips">${[['All', base.length], ['On', on]].map(([n, c]) => `<button type="button" data-filter="${n}" aria-pressed="${this.filter === n}">${n} <em>${c}</em></button>`).join('')}</span></div>
      <div class="tiles" tabindex="-1">${list.map((m, i) => `<div class="tile" data-mod="${m.name}" data-on="${+m.on}" data-sel="${+(m.name === this.selected)}" style="--i:${i}"><button type="button" class="hit" aria-pressed="${m.on}"><i class="lamp"></i><b>${m.name}</b><span>${m.text}</span></button><button type="button" class="tuner" aria-label="Tune ${m.name}">${icon('Tune')}</button></div>`).join('') || `<p class="none">${searching ? 'No module matches that.' : 'Nothing is switched on here.'}</p>`}</div></div>
      <div class="gside" data-open="${+!!this.selected}">${this.selected ? this.panel(MODS[this.selected]) : this.overview(base, on, page)}</div>`;
    if (!fresh && old) this.body.querySelector('.tiles').scrollTop = old;
    this.body.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { this.filter = b.dataset.filter; sfx('tick'); this.render(); });
    this.body.querySelectorAll('.tile').forEach(t => { const m = MODS[t.dataset.mod]; t.querySelector('.hit').onclick = () => this.on.toggle(m); t.querySelector('.tuner').onclick = () => this.tune(m.name); });
    if (this.selected) this.wire(MODS[this.selected]);
  }
  /** A module was switched from somewhere. Only the parts that change are touched, so the light can fade in. */
  sync(m) {
    if (!this.open || this.page === 'Style' && !this.query) return;
    const t = this.body.querySelector(`.tile[data-mod="${m.name}"]`); if (!t) return;
    t.dataset.on = +m.on; t.querySelector('.hit').setAttribute('aria-pressed', m.on);
    const base = [...this.body.querySelectorAll('.tile')].map(e => MODS[e.dataset.mod]), all = this.query ? base : CATEGORIES[this.page], n = all.filter(x => x.on).length;
    const c = this.body.querySelector('[data-filter="On"] em'); if (c) c.textContent = n;
    const side = this.body.querySelector('.gside'); if (this.selected) { if (this.selected === m.name) { const b = side.querySelector('.power'); b.textContent = m.on ? 'On' : 'Off'; b.setAttribute('aria-pressed', m.on); } } else side.innerHTML = this.overview(all, n, this.query ? 'Search' : this.page);
  }
  overview(list, on, page) {
    const n = list.length;
    return `<div class="ring" style="--part:${n ? on / n : 0}">${list.slice(0, 47).map((m, i) => `<i data-on="${+m.on}" style="--t:${i / n}turn"></i>`).join('')}${icon(page)}</div><p class="big">${on} of ${n} on</p><p class="tip mouse">Left click switches a module.<br>Right click tunes it.</p><p class="tip touch">Tap switches a module.<br>The sliders icon tunes it.</p>`;
  }
  panel(m) {
    return `<div class="phead"><i class="lamp" data-on="${+m.on}"></i><div><b>${m.name}</b><span>${m.category}</span></div><button type="button" class="back" aria-label="Close">${icon('Close')}</button></div><p class="ptext">${m.text}</p>
      <div class="prow"><button type="button" class="power" aria-pressed="${m.on}">${m.on ? 'On' : 'Off'}</button><button type="button" class="reset" aria-label="Reset settings" title="Reset settings">${icon('Reset')}</button></div>
      <div class="sets">${m.settings.map((s, i) => s.options ? `<div class="set choice"><span>${s.name}</span><div>${s.options.map(o => `<button type="button" data-i="${i}" data-v="${o}" aria-pressed="${m.set[s.name] === o}">${o}</button>`).join('')}</div></div>`
        : 'min' in s ? `<label class="set slide"><span>${s.name}</span><output>${m.set[s.name]}${s.unit}</output><input type="range" data-i="${i}" min="${s.min}" max="${s.max}" step="${s.step}" value="${m.set[s.name]}" style="--v:${(m.set[s.name] - s.min) / (s.max - s.min)}"></label>`
        : `<label class="set flip"><span>${s.name}</span><input type="checkbox" data-i="${i}" ${m.set[s.name] ? 'checked' : ''}></label>`).join('')}</div>
      ${m.here ? '' : '<p class="tip">This one only does something inside the game, so nothing changes on this page.</p>'}`;
  }
  wire(m) {
    const p = this.body.querySelector('.gside'), done = () => { m.touched = true; this.on.set(m); };
    p.querySelector('.back').onclick = () => this.tune(m.name); p.querySelector('.power').onclick = () => this.on.toggle(m);
    p.querySelector('.reset').onclick = () => { Object.assign(m.set, m.start.set); sfx('off'); done(); this.render(false); };
    p.querySelectorAll('.choice button').forEach(b => b.onclick = () => { m.set[m.settings[b.dataset.i].name] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); sfx('tick'); done(); if (!m.on) this.on.toggle(m); });
    p.querySelectorAll('input').forEach(f => f.oninput = () => { const s = m.settings[f.dataset.i]; if (f.type === 'checkbox') m.set[s.name] = f.checked; else { m.set[s.name] = +f.value; f.style.setProperty('--v', (f.value - s.min) / (s.max - s.min)); f.previousElementSibling.textContent = f.value + s.unit; } done(); });
  }
  style() {
    const { theme, hue } = this.on.state();
    this.body.innerHTML = `<div class="gleft"><div class="ghead"><h3>Style</h3></div><div class="tiles plain"><h4>Light</h4><div class="orbs">${THEMES.map((t, i) => `<button type="button" data-theme="${i}" aria-pressed="${hue === null && theme === i}" style="--oa:${t.a};--ob:${t.b};--i:${i}"><i></i><span>${t.name}</span></button>`).join('')}</div>
      <label class="own"><span>Your own color</span><input type="range" min="0" max="1" step=".002" value="${hue ?? .5}" aria-label="Your own color"></label>
      <h4>Sky</h4><div class="scenes">${SCENES.map((s, i) => `<button type="button" data-scene="${s}" aria-pressed="${this.scene === s}" style="--i:${i}"><canvas></canvas><span>${s}</span></button>`).join('')}</div></div></div>
      <div class="gside"><p class="big">${hue === null ? THEMES[theme].name : 'Your color'}</p><p class="tip">${hue === null ? THEMES[theme].text : 'Mixed by you.'}</p><div class="bigorb"></div><p class="tip">12 themes, or any color from the slider. The menu, the HUD, the wings and every effect follow it.</p></div>`;
    this.body.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { this.on.theme(+b.dataset.theme); this.render(false); });
    this.body.querySelector('.own input').oninput = e => this.on.hue(+e.target.value);
    this.body.querySelector('.own input').onchange = () => this.render(false);
    this.body.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { this.scene = b.dataset.scene; sfx('tick'); this.body.querySelectorAll('[data-scene]').forEach(o => o.setAttribute('aria-pressed', o === b)); });
    this.small = [...this.body.querySelectorAll('[data-scene] canvas')].map((c, i) => { c.width = 168; c.height = 84; return [c.getContext('2d'), SCENES[i]]; });
  }
  frame(time, a, b) {
    if (!this.open) return;
    if (this.page === 'Style' && !this.query && this.small) { const [c, kind] = this.small[this.tick = ((this.tick || 0) + 1) % 6]; this.light.draw(kind, time, a, b, 168, 84, 1); c.clearRect(0, 0, 168, 84); c.drawImage(this.light.canvas, 0, 0); }
    this.light.draw(this.scene, time, a, b, 1120, 576, 1);
    const now = new Date().toTimeString().slice(0, 5), el = this.root.querySelector('.gclock'); if (el.textContent !== now) el.textContent = now;
  }
}

/** The animated backgrounds. Same formulas as in the client's own shader. */
const LIGHT_V = `#version 300 es
out vec2 uv;
void main() { uv = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2. - 1., 0., 1.); uv.y = 1. - uv.y; }`;
const LIGHT_F = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float t, kind, aspect; uniform vec3 A, B;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float aurora(vec2 u, float t) { float sum = 0.; for (int i = 0; i < 3; i++) { float l = float(i), w = .5 * sin(u.x * 7. + 7. * t + l * 2.) + .5 * sin(u.x * 13. - 4. * t + l), low = .36 + .14 * w + l * .08, r = .62 + .24 * sin(u.x * 29. + 13. * t + l * 4. + w * 2.) + .14 * sin(u.x * 61. - 9. * t + l * 7.); sum += r * pow(clamp(u.y / low, 0., 1.), 1.5) * (1. - smoothstep(low * .85, low + .26, u.y)); } return sum * .5; }
float sunrise(vec2 u, float t) { vec2 p = vec2((u.x - .5) * aspect, 1.12 - u.y); float d = length(p), a = atan(p.x, p.y), r = .5 + .28 * sin(a * 17. + 5. * t) + .22 * sin(a * 29. - 8. * t); return exp(-d * 2.3) * (.45 + .95 * r * smoothstep(.12, .6, d)) + .75 * exp(-d * d * 8.); }
float drift(vec2 u, float t, float s) { float sum = 0.; for (int i = 0; i < 3; i++) { float l = float(i) + s * 3.; vec2 c = .5 + .46 * vec2(sin(t * (1. + float(i)) + l * 1.9), sin(t * (3. - float(i)) + l * 2.7 + 1.)), d = (u - c) * vec2(aspect, 1.); sum += exp(-dot(d, d) * 3.2); } return sum * .8; }
void main() {
  vec3 c = vec3(0.); float T = t * .06;
  if (kind < .5) c = A * sunrise(uv, T) * .62 + B * pow(sunrise(uv, T + 2.), 2.) * .5;
  else if (kind < 1.5) c = A * aurora(uv, T) * .7 + B * aurora(uv * vec2(1., 1.1) + vec2(.23, 0.), T + 1.) * .55;
  else if (kind < 2.5) c = A * drift(uv, T * 2., 0.) * .4 + B * drift(uv, T * 2., 1.) * .34;
  else if (kind < 3.5) { vec2 p = uv * vec2(aspect, 1.) * 13. + vec2(t * .03, 0.), i = floor(p), f = fract(p) - .5; float r = h(i); c = mix(vec3(1.), A, h(i + 7.) * .6) * step(.35, r) * smoothstep(.07, .02, length(f - (vec2(h(i + 1.), h(i + 2.)) - .5) * .7)) * (.35 + .65 * abs(sin(t * (.4 + r) + r * 40.))); c += A * .1 * uv.y; }
  else if (kind < 4.5) { for (int l = 0; l < 2; l++) { vec2 p = uv * vec2(aspect, 1.) * (8. + 5. * float(l)); p.y += t * (.35 + .2 * float(l)); vec2 i = floor(p), f = fract(p) - .5; float r = h(i + float(l) * 9.); vec2 q = f - (vec2(r, h(i + 3.)) - .5) * .6 - vec2(.1 * sin(t + r * 20.), 0.); float d = length(q); c += mix(A, B, h(i + 5.)) * step(.5, r) * (smoothstep(.07, .03, d) + .3 * exp(-d * 9.)) * smoothstep(.05, .5, uv.y); } }
  float al = clamp(max(c.r, max(c.g, c.b)), 0., 1.); al += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 200. * step(.002, al); o = vec4(min(c, vec3(1.)), al);
}`;
class Light {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, LIGHT_V], [gl.FRAGMENT_SHADER, LIGHT_F]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    this.u = Object.fromEntries(['t', 'kind', 'aspect', 'A', 'B'].map(n => [n, gl.getUniformLocation(p, n)]));
  }
  draw(kind, time, a, b, w, h) {
    const { gl, u, canvas } = this; if (!gl) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform1f(u.t, time); gl.uniform1f(u.kind, SCENES.indexOf(kind)); gl.uniform1f(u.aspect, w / h); gl.uniform3fv(u.A, a); gl.uniform3fv(u.B, b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
