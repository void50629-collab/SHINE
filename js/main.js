// One star travels down the page. Every section tells it where to be, and what it shines through.
import { Sky } from './light.js?v=10';
import { Fx } from './fx.js?v=10';
import { Wings } from './wings.js?v=10';
import { THEMES, FILTERS, MODS, CATEGORIES, MORE } from './client.js?v=10';
import { Menu } from './menu.js?v=10';
import { icon } from './icons.js?v=10';
import { toggleSound, sfx } from './sound.js?v=10';
import { openShop, locked } from './shop.js?v=10';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const out = t => 1 - (1 - clamp(t)) ** 4, ease = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt), still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
const split = (el, text) => { el.innerHTML = [...text].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join(''); el.setAttribute('aria-label', text); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); };
const say = (el, text) => { el.textContent = text; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); };

openShop();
let W = innerWidth, H = innerHeight, sky = null;
const fx = new Fx($('#fx'), $('#air')), wings = new Wings($('#wings'));
try { sky = new Sky($('#sky')); } catch (e) { console.warn(e); document.body.classList.add('flat'); }

/* ---------------------------------------------------------------- themes */
// which of the client's moving backgrounds goes with which light
const BACK = ['Sunrise', 'Aurora', 'Drift', 'Stars', 'Aurora', 'Sunrise', 'Drift', 'Sparks', 'Drift', 'Stars', 'Sunrise', 'Stars'];
let theme = -1, hue = null, colors, mine = [0, null];  // mine: what the visitor picked, the page goes back to it after the tour of the themes
const linear = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const hsl = (h, s, l) => { const f = n => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
function dress(t, kind, from, air) {
  colors = t; for (const [k, v] of [['--a', t.a], ['--b', t.b], ['--base', t.base]]) root.style.setProperty(k, v);
  $('meta[name=theme-color]').content = t.base; fx.tint(t.a, t.b); sky?.paint(t, kind, from); if (air && !MODS.Ambience.touched) fx.setAir(air);
}
function setTheme(i, from) {
  if (i === theme && hue === null) return; const first = theme < 0; theme = i; hue = null; menu.scene = BACK[i]; dress(THEMES[i], BACK[i], from, THEMES[i].air); if (!first) sfx('theme', i);
  $$('#arc button').forEach((b, n) => b.setAttribute('aria-checked', n === i));
}
const setHue = v => { hue = v; dress({ a: hsl(v, 1, .62), b: hsl((v + .07) % 1, 1, .68), base: hsl(v, .35, .035) }, menu.scene); if (sky) sky.wave = 9; };

/* ---------------------------------------------------------------- menu */
const toast = (name, text, on) => {
  if (!MODS.Notifications.on) return; const d = document.createElement('div'); d.className = on ? 'lit' : ''; d.innerHTML = `${icon(name)}<span><b></b></span>`; d.querySelector('b').textContent = name; d.querySelector('span').append(text);
  const box = $('#toasts'); box.append(d); if (box.children.length > 3) box.firstChild.remove(); setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 350); }, 2200);
};
MODS.Wings.on = false; MODS.Notifications.on = true;
for (const n of ['Motion Blur', 'Sky Colors', 'Jump Rings', 'FPS', 'Coordinates', 'Compass', 'Keystrokes', 'Cape']) MODS[n].here = false;
function apply() {
  const f = MODS['Color Filter'], [sat, con, bri] = FILTERS[f.set.Style], k = f.set.Strength / 100;
  $('#sky').style.filter = $('#wings').style.filter = f.on ? `saturate(${mix(1, sat, k) * f.set.Saturation / 100}) contrast(${mix(1, con, k) * f.set.Contrast / 100}) brightness(${mix(1, bri, k) * f.set.Brightness / 100})${f.set.Style === 'Golden' ? ' sepia(.35)' : f.set.Style === 'Retro' ? ' sepia(.5)' : f.set.Style === 'Frost' ? ' hue-rotate(-14deg)' : ''}` : '';
  const air = MODS.Ambience; fx.airOn = air.on; if (air.touched) fx.setAir(air.set.Style); const amount = air.set.Amount / 300; if (fx.amount !== amount) { fx.amount = amount; fx.fill(); }
  fx.trailOn = MODS.Trail.on && !touch && !still; fx.trail = MODS.Trail.set.Style; wings.size = MODS.Wings.set.Size / 100; wings.beat = MODS.Wings.set.Beat / 100;
  $$('#hits button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === MODS['Hit Effects'].set.Style));
  const c = MODS.Crosshair, el = $('#crosshair'), s = c.set.Size * 1.6 + c.set.Gap, w = c.set.Thickness, g = c.set.Gap, r = s + 8; el.hidden = !c.on || touch; document.body.classList.toggle('aim', c.on && !touch);
  const shape = { Cross: `<path d="M${-w / 2} ${-s}h${w}v${s - g}h${-w}zM${-w / 2} ${g}h${w}v${s - g}h${-w}zM${-s} ${-w / 2}h${s - g}v${w}h${g - s}zM${g} ${-w / 2}h${s - g}v${w}h${g - s}z"/>`, Ring: `<circle r="${s * .75}" fill="none" stroke="currentColor" stroke-width="${w}"/>`, Sparkle: `<use href="#star" transform="scale(${s / 40})"/>`, Dot: `<circle r="${w * 1.6}"/>` }[c.set.Shape];
  el.innerHTML = `<svg width="${r * 2}" height="${r * 2}" viewBox="${-r} ${-r} ${r * 2} ${r * 2}" style="margin:${-r}px">${shape}${c.set['Center dot'] ? `<circle r="${w * .8}"/>` : ''}</svg>`;
}
const menu = new Menu($('#gui'), {
  toggle(m) { m.on = !m.on; sfx(m.on ? 'on' : 'off'); menu.sync(m); apply(); toast(m.name, m.on ? 'On' : 'Off', m.on); },
  set() { apply(); }, theme(i) { mine = [i, null]; setTheme(i, where); }, hue(v) { mine = [theme, v]; setHue(v); }, close() {}, state: () => ({ theme, hue }),
  scene(s) { sky?.paint(colors, s, where); },
});
let touched = false; const gui = $('#gui'), where = [.5, .5];
gui.addEventListener('pointerdown', () => { if (!playing) { touched = true; gui.classList.add('live'); $('#ghost').style.opacity = 0; } }, true);

/* A small hand shows what the menu can do, until you take over. */
let playing = false, ghost = [0, 0];
const wait = ms => new Promise(r => setTimeout(r, ms)), DEMO = ['.tile[data-mod="Color Filter"] .hit', '.tile[data-mod="Color Filter"] .hit', '[data-page=Cosmetics]', '.tile[data-mod=Wings] .hit', '.tile[data-mod=Wings] .tuner', '[data-v=Dragon]', '[data-page=Style]', '[data-theme="3"]', '[data-theme="6"]', '[data-theme="2"]', '[data-scene=Aurora]', '[data-theme="0"]', '[data-page=Visuals]'];
async function demo() {
  if (playing || touched || still) return; playing = true; const g = $('#ghost'), stage = $('#menu .stage');
  const stop = () => touched || section !== 'menu' || at.menu < .3 || at.menu > .97;
  for (const s of DEMO) {
    if (stop()) break; const t = gui.querySelector(s); if (!t) continue; const r = t.getBoundingClientRect(), o = stage.getBoundingClientRect(), to = [r.left - o.left + r.width * .5, r.top - o.top + Math.min(r.height * .6, 70)];
    if (!g.style.opacity || g.style.opacity === '0') { ghost = [W * .72, H * .9]; g.style.opacity = 1; }
    await new Promise(done => g.animate([{ transform: `translate(${ghost[0]}px,${ghost[1]}px)` }, { transform: `translate(${to[0]}px,${to[1]}px)` }], { duration: 650, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).onfinish = done); ghost = to;
    await wait(120); if (stop()) break; g.classList.add('press'); where[0] = (to[0] + o.left) / W; where[1] = (to[1] + o.top) / H; t.click(); await wait(130); g.classList.remove('press'); await wait(s.includes('Wings] .hit') || s.includes('Dragon') || s.includes('theme') ? 1150 : 620);
  }
  g.style.opacity = 0; playing = false; if (!stop()) await wait(2500); demoAt = performance.now();
}
let demoAt = 0;

/* ---------------------------------------------------------------- what stands in the sections */
$$('h1 span').forEach((s, i) => { s.style.setProperty('--i', [1, 0, 0, 1][i]); s.style.setProperty('--d', [1.9, .95, -.95, -1.9][i]); });
const spot = i => { const f = i / 11; return W > H ? [.1 + .8 * f, .6 - .42 * Math.sin(Math.PI * (.07 + .86 * f))] : [.08 + .84 * f, .46 - .24 * Math.sin(Math.PI * (.07 + .86 * f))]; };
$('#arc').innerHTML = THEMES.map((t, i) => `<button type="button" role="radio" aria-checked="false" aria-label="${t.name}" style="--oa:${t.a};--ob:${t.b}"><i></i><span>${t.name}</span></button>`).join('');
$$('#arc button').forEach((b, i) => b.onclick = () => { mine = [i, null]; const s = box.themes; scrollTo({ top: s.top + (i + .5) / 12 * (s.height - H), behavior: still ? 'auto' : 'smooth' }); });
const WEAR = [['Feather', 'Feather wings', 'They flap faster when you run.'], ['Fairy', 'Fairy wings', 'See-through, with bright edges.'], ['Dragon', 'Dragon wings', 'Size and flapping speed can be changed, like on the other two.'], ['Halo', 'Halo and Orbit', 'A ring over your head and ribbons around you. They are two modules, so you can use just one.']];
$('#hits').innerHTML = ['Stars', 'Sparks', 'Hearts', 'Nova'].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('');
$$('#hits button').forEach(b => b.onclick = () => { MODS['Hit Effects'].set.Style = b.dataset.v; MODS['Hit Effects'].on = true; apply(); sfx('tick'); });
$('#list').innerHTML = Object.entries(CATEGORIES).map(([name, list]) => `<section class="c-${name.toLowerCase()}"><h3>${name}</h3><ul>${list.map(m => `<li><button type="button" data-mod="${m.name}">${icon(m.name)}<span><b>${m.name}</b>${m.text}</span></button></li>`).join('')}${!list.length || MORE[name] ? `<li class="shut">${icon('Lock')}<span><b>${list.length ? MORE[name] + ' more' : 'Locked'}</b>${locked(list.length ? 'them' : 'it')}</span></li>` : ''}</ul></section>`).join('');
$('#list').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; touched = true; gui.classList.add('live'); menu.find(MODS[b.dataset.mod]); sfx('tick'); scrollTo({ top: box.menu.top + .3 * (box.menu.height - H), behavior: 'auto' }); });
// pictures and lists come up once when you reach them
const seen = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -4% 0px' });
$$('.shots figure, #list section, .info > *').forEach(e => seen.observe(e));

/* ---------------------------------------------------------------- layout and scroll */
const ids = ['top', 'menu', 'shots', 'themes', 'wear', 'hud', 'all', 'info', 'price'], box = {}, at = {}; let section = 'top', sy = scrollY, lastY = scrollY, speed = 0;
function layout() {
  W = innerWidth; H = innerHeight; for (const id of ids) { const e = document.getElementById(id); box[id] = { top: e.offsetTop, height: e.offsetHeight }; }
  sky?.size(W, H); fx.size(W, H); wings.resize(W, H); $$('#arc button').forEach((b, i) => { const [x, y] = spot(i); b.style.left = x * 100 + '%'; b.style.top = y * 100 + '%'; });
  $('.gbox').style.setProperty('--fit', W > 900 ? Math.min(1.25, (W - 60) / 1120, (H - 148) / 724) : 1);
  const gap = $('.gap').getBoundingClientRect(); heroX = (gap.left + gap.width / 2) / W; heroS = gap.width / H * .66;
}
let heroX = .5, heroS = .28, wearing = -1;

/** Where the star belongs in the section you look at: x, y, size, strength. */
function aim(time) {
  const p = at[section], tall = H > W;
  switch (section) {
    case 'top': { const g = smooth(.1, .75, p); return [mix(heroX, .5, g), mix(tall ? .46 : .46, .2, g), mix(heroS, tall ? .16 : .34, Math.sin(Math.PI * g) * .4 + g * .6) * (1 + Math.sin(Math.PI * g) * .5), 1.05]; }
    case 'menu': return [.5, .44, tall ? .3 : .42, MODS.Wings.on ? 2 : 1.9];
    case 'themes': { const k = clamp(p * 12 - .5, 0, 11), n = Math.floor(k), f = n + smooth(.22, .78, k - n), [x, y] = spot(f); return [x, y, tall ? .08 : .15, 1.1]; }
    case 'wear': return tall ? [.5, .36, .1, 1.1] : [.6, .5, .17, 1.15];
    case 'hud': return tall ? [.5, .22, .14, .9] : [.74, .46, .3, .85];
    case 'shots': case 'all': case 'info': return [tall ? .8 : .88, -.16, .1, .7];
    default: return [.5, mix(.5, tall ? .31 : .345, out(p * 1.6)), mix(.1, tall ? .2 : .285, out(p * 1.6)), 1.15];
  }
}
const now = { x: .5, y: .46, s: 0, p: 0, turn: 0 }, mouse = { x: .5, y: .5, px: 0, py: 0, sx: 0, sy: 0 }; let born = 0, kick = 0;

function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - (frame.last ?? ms)) / 1000), time = (frame.t = (frame.t || 0) + dt * (still ? .15 : 1)); frame.last = ms; count(dt);
  if (!document.body.classList.contains('loading')) born = Math.min(1, born + dt / 1.7);
  sy = still || Math.abs(scrollY - sy) > H * 3 ? scrollY : ease(sy, scrollY, 11, dt); const moved = sy - lastY; lastY = sy; speed = ease(speed, dt ? moved / dt : 0, 8, dt);
  for (const id of ids) { const b = box[id]; at[id] = clamp((sy - b.top) / Math.max(1, b.height - H)); if (sy + H * .5 >= b.top) section = id; }
  if (frame.at !== section) { if (frame.at === 'themes') { if (mine[1] !== null) { theme = mine[0]; setHue(mine[1]); } else setTheme(mine[0], [now.x, now.y]); } frame.at = section; document.body.classList.toggle('reading', ['shots', 'all', 'info'].includes(section)); $$('nav a').forEach(a => a.classList.toggle('now', a.hash === '#' + section)); }

  // hero: the letters part and let you through
  if (sy < box.menu.top) { const p = smooth(.08, .85, at.top); $$('h1 span').forEach((s, i) => s.style.transform = `translateX(${[-1, -.62, .62, 1][i] * p * 62}vw) scale(${1 + p * .5})`); const foot = $('.foot').style, seen = 1 - smooth(.04, .3, at.top); foot.opacity = born < 1 ? '' : seen; foot.transition = born < 1 ? '' : 'none'; foot.visibility = seen ? '' : 'hidden'; }
  // the menu rises out of the dark
  const near = sy > box.menu.top - H && sy < box.menu.top + box.menu.height; menu.show(near);
  if (near) { const e = out((sy - box.menu.top + H * .75) / (H * 1.15)); gui.style.transform = e > .998 ? 'none' : `translateY(${(1 - e) * 46}vh) rotateX(${(1 - e) * 52}deg) scale(${mix(.72, 1, e)})`; gui.style.opacity = clamp(e * 1.6); menu.frame(time, linear(colors.a), linear(colors.b)); if (section === 'menu' && at.menu > .32 && ms - demoAt > 2500) demo(); }
  if (section === 'themes') { const i = clamp(Math.floor(at.themes * 12), 0, 11); if (i !== shown) { shown = i; split($('#themeName'), THEMES[i].name); say($('#themeText'), THEMES[i].text); setTheme(i, spot(i)); } } else if (shown >= 0 && !near) shown = section === 'wear' || section === 'top' ? -1 : shown;
  if (section === 'wear') { const i = clamp(Math.floor(at.wear * 4), 0, 3); if (i !== wearing) { wearing = i; split($('#wearName'), WEAR[i][1]); say($('#wearText'), WEAR[i][2]); } } else wearing = -1;

  // the star follows, and leans a little towards your cursor
  const [x, y, s, p] = aim(time), rate = section === 'themes' || section === 'top' ? 9 : 4.5; mouse.sx = ease(mouse.sx, touch ? 0 : mouse.x - .5, 3, dt); mouse.sy = ease(mouse.sy, touch ? 0 : mouse.y - .5, 3, dt);
  const lean = section === 'top' ? .035 : .02; now.x = ease(now.x, x + mouse.sx * lean, rate, dt); now.y = ease(now.y, y + mouse.sy * lean, rate, dt); now.s = ease(now.s, s, rate, dt); now.p = ease(now.p, p, 5, dt); kick = ease(kick, 0, 5, dt);
  now.turn = ease(now.turn, Math.round(sy / H * .7), 3.2, dt); const b = out(born), pulse = 1 + .025 * Math.sin(time * 1.7) + kick * .25;
  const star = [now.x, now.y, now.s * b * pulse + (1 - b) * .004]; const sx = now.x * W, sY = now.y * H;

  // wings
  const want = section === 'wear' ? WEAR[clamp(wearing, 0, 3)][0] : section !== 'menu' ? null : MODS.Wings.on ? MODS.Wings.set.Style : MODS.Halo.on || MODS.Orbit.on ? 'Halo' : null;
  if (want && want !== wings.kind && wings.open > .03) wings.open = ease(wings.open, 0, 11, dt); else { if (want) wings.kind = want; wings.open = ease(wings.open, want ? 1 : 0, want ? 3.6 : 8, dt); }
  const span = section === 'menu' ? Math.max(W * .5, gui.offsetWidth * .72) * wings.size * (wings.kind === 'Halo' ? 1.35 : 1) : Math.min(W * (H > W ? .46 : .33), H * .6); frame.span = ease(frame.span ?? span, span, 6, dt); wings.draw([sx, sY], frame.span, time, colors.a, colors.b);

  if (sky) {
    sky.star = star; sky.power = now.p * mix(2.6, 1, smooth(0, 1, born)) * Math.min(1, born * 6) * (1 + kick * .7); sky.turn = now.turn * 1.5708 + (1 - b) * 2.4; sky.wave = Math.min(9, sky.wave + dt * (still ? 99 : 1.5 + sky.wave * 1.2));
    const ink = sky.begin(); if (born > .1) shadows(ink, sx, sY); if (!wings.empty) { ink.globalAlpha = .26; ink.drawImage(wings.canvas, 0, 0, W, H); ink.globalAlpha = 1; } sky.draw(time);
  }
  fx.frame(dt, time, moved);
  if (section === 'price') { const size = star[2] * H; $('#tag').style.transform = `translate(${sx}px,${sY}px) translate(-50%,-50%) scale(${size * .0027})`; $('#tag').style.opacity = smooth(.2, .5, at.price); }
}
let shown = -1;

/** Everything that blocks light, and how each letter is lit. */
function shadows(ink, x, y) {
  const word = box2 => box2.forEach(s => {
    const r = s.getBoundingClientRect(); if (r.bottom < -200 || r.top > H + 200 || !r.width) return; s.style.setProperty('--lx', (x - r.left) * s.offsetWidth / r.width + 'px'); s.style.setProperty('--ly', (y - r.top) * s.offsetHeight / r.height + 'px');
    const st = s.metric ??= {}; if (st.w !== W) { const c = getComputedStyle(s); st.w = W; st.size = parseFloat(c.fontSize); st.pad = parseFloat(c.paddingLeft); }
    const k = r.width / s.offsetWidth; ink.font = `${st.size * k}px Michroma`; ink.textBaseline = 'alphabetic'; ink.fillText(s.textContent, r.left + st.pad * k, r.top + r.height / 2 + st.size * k * .362);
  });
  if (section === 'top' || sy < box.menu.top) { ink.globalAlpha = 1 - smooth(.12, .4, at.top); word($$('h1 span')); ink.globalAlpha = 1; }
  if (section === 'themes') word($$('#themeName span'));
  if (menu.open) { ink.globalAlpha = clamp(+gui.style.opacity || 0) * .13; for (const e of $$('.gbox > .glass')) { const r = e.getBoundingClientRect(); if (r.top < H) { ink.beginPath(); ink.roundRect(r.left, r.top, r.width, r.height, 16); ink.fill(); } } ink.globalAlpha = 1; }
  if (section === 'hud') for (const k of $$('.k')) { const r = k.getBoundingClientRect(); ink.globalAlpha = k.classList.contains('down') ? .05 : .4; ink.beginPath(); ink.roundRect(r.left, r.top, r.width, r.height, 12); ink.fill(); ink.globalAlpha = 1; }
}

/* ---------------------------------------------------------------- numbers, keys and clicks */
let frames = 0, clock = 0, clicks = [], slow = 0;
function count(dt) {
  frames++; clock += dt; const t = performance.now(), n = clicks.filter(c => t - c < 1000).length, el = $('#cps'); clicks = clicks.filter(c => t - c < 1000);
  if (el.textContent !== '' + n) { el.textContent = n; if (n) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
  if (clock < .5) return; const f = Math.round(frames / clock); $('#fps').textContent = f; $('#clock').textContent = new Date().toTimeString().slice(0, 5); frames = clock = 0;
  if (sky && document.visibilityState === 'visible' && born === 1) { slow = f < 48 ? slow + 1 : 0; if (slow > 3 && sky.scale > .45) { sky.scale *= .8; sky.size(W, H); slow = 0; } }
}
const key = (k, down) => { const e = $(`.k[data-k="${k}"]`); if (!e) return; if (down && !e.classList.contains('down') && section === 'hud') { const r = e.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, MODS['Hit Effects'].set.Style, .8, 8); kick = Math.min(1, kick + .5); sfx(k === 'Space' ? 'jump' : 'tick'); } e.classList.toggle('down', down); };
addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.code === 'Space' && section === 'hud' && !e.target.closest('button,a')) e.preventDefault(); key(e.code, true); });
addEventListener('keyup', e => key(e.code, false)); addEventListener('blur', () => $$('.k.down').forEach(k => k.classList.remove('down')));
addEventListener('pointerdown', e => {
  const k = e.target.closest?.('.k'), hits = MODS['Hit Effects']; clicks.push(performance.now()); where[0] = e.clientX / W; where[1] = e.clientY / H; if (k && e.pointerType !== 'mouse') return key(k.dataset.k, true);
  if (e.pointerType === 'mouse') key('' + e.button, true);
  if (hits.on && !e.target.closest('#gui, .top')) { fx.burst(e.clientX, e.clientY, hits.set.Style, hits.set.Size / 100, hits.set.Amount); kick = Math.min(1, kick + .35); if (!e.target.closest('button, a')) sfx('hit'); }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { key('0', false); key('2', false); if (e.pointerType !== 'mouse') $$('.k.down').forEach(k => k.classList.remove('down')); });
$('#hud').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mouse.x = e.clientX / W; mouse.y = e.clientY / H; fx.follow(e.clientX, e.clientY, Math.hypot(e.clientX - mouse.px, e.clientY - mouse.py)); mouse.px = e.clientX; mouse.py = e.clientY; $('#crosshair').style.transform = `translate(${e.clientX + 40}px,${e.clientY + 40}px)`; });
$('#sound').onclick = e => { const on = toggleSound(); e.target.textContent = on ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', on); sfx('on'); };
$$('nav a, .brand, .skip').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const b = box[a.hash.slice(1)], more = { menu: .3, hud: .3, price: 1 }[a.hash.slice(1)] || 0; scrollTo({ top: b.top + more * (b.height - H), behavior: still || Math.abs(b.top - scrollY) > H * 6 ? 'auto' : 'smooth' }); }));
addEventListener('resize', layout);

const go = () => { layout(); document.body.classList.remove('loading'); };
setTheme(0); apply(); layout(); requestAnimationFrame(frame);
Promise.race([document.fonts.load('100px Michroma', 'SHINE'), wait(1800)]).then(() => { if (still) born = 1; go(); document.fonts.ready.then(layout); });
window.shine = { sky, fx, wings, at, MODS, go: (id, p = 0) => scrollTo(0, box[id].top + p * (box[id].height - H)), skip() { born = 1; touched = true; } };
