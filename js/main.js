// Ties everything together: scrolling, camera, controls, HUD, menu and themes.
import { World } from './world.js?v=5';
import { Player } from './player.js?v=5';
import { THEMES, SKIES, FILTERS, MODS } from './client.js?v=5';
import { Menu } from './menu.js?v=5';
import { STAR, floorAt } from './island.js?v=5';
import { toggleSound, sfx } from './sound.js?v=5';
import { clamp, mix, inOut, outCubic, ease, add, scale } from './math.js?v=5';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
let world, player, menu;

// ------------------------------------------------------------------ themes

/** The theme you picked, or null while the page picks one for you. */
let picked = null, theme = -1, hue = null, sceneKey = '';
const toHex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
const hsv = (h, s, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return toHex([f(5), f(3), f(1)]); };
const dim = (hex, k) => toHex([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255 * k));
const current = () => hue === null ? THEMES[Math.max(0, theme)] : { a: hsv(hue, .72, 1), b: hsv((hue + .09) % 1, .75, .95), base: hsv(hue, .55, .065), top: hsv((hue + .04) % 1, .75, .28), hor: hsv(hue, .55, .72), sky: [.5, .2, 0, .3], air: 'Stardust' };

/** Sends the colors to the page and the world. Does nothing when they are already there. */
function paint(now = false) {
  const t = current(), sky = MODS['Sky Colors'], time = MODS['Time Changer'], s = { ...t };
  if (!sky.on) Object.assign(s, { top: '#5b8fe0', hor: '#b4d0ee', sky: [0, 0, 0, .85] });
  else if (sky.set.Sky !== 'Theme') { const [top, hor, rest] = SKIES[sky.set.Sky]; Object.assign(s, { top, hor, sky: rest }); }
  s.sky = [...s.sky];
  if (sky.on && sky.touched) s.sky[0] = Math.max(s.sky[0], sky.set.Stars / 100);
  if (time.on) {
    const w = time.set.Time;
    if (w === 'Noon') s.sky[3] = Math.max(.95, s.sky[3]);
    if (w === 'Midnight') { s.sky[3] = .04; s.sky[0] = 1; s.top = dim(s.top, .45); s.hor = dim(s.hor, .55); }
    if (w === 'Sunrise') { s.hor = '#ffc08a'; s.sky[3] = .5; }
    if (w === 'Sunset') { s.hor = '#ff7a45'; s.sky[3] = .34; }
  }
  const key = JSON.stringify([s.a, s.b, s.top, s.hor, s.sky]);
  if (key === sceneKey) return;
  sceneKey = key; world?.setTheme(s, now || calm);
  const css = document.documentElement.style; css.setProperty('--a', t.a); css.setProperty('--b', t.b); css.setProperty('--base', t.base);
  $('meta[name=theme-color]').content = t.base;
}
function setTheme(i, loud = true) {
  if (i === theme && hue === null) return;
  theme = i; hue = null; paint();
  $$('#rail button').forEach((b, k) => b.setAttribute('aria-checked', k === i));
  if (loud) sfx('theme', i);
  if (scene === 'themes' || !$('#themeText').textContent) { letters($('#themeName'), THEMES[i].name); $('#themeText').textContent = THEMES[i].text + '.'; }
}
function pickTheme(i) {
  picked = i; if (hue !== null) { hue = null; theme = -1; }
  if (scene === 'themes' && !play) { const s = $('#themes'); scrollTo({ top: s.offsetTop + (i + .5) / 12 * (s.offsetHeight - innerHeight), behavior: calm ? 'auto' : 'smooth' }); }
  else setTheme(i);
}
/** Writes a word as letters that rise one after the other. */
function letters(el, text) {
  if (el.dataset.t === text) return;
  el.dataset.t = text; el.innerHTML = [...text].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
}

// ------------------------------------------------------------------ modules

function toggle(m, value = !m.on, quiet = false) {
  if (m.on === value) return;
  m.on = value; m.touched = true; menu.sync(m);
  if (!quiet) { sfx(value ? 'on' : 'off'); toast(m.name, value ? 'Switched on' : 'Switched off', value); }
  changed(m);
}
function changed(m) { if (['Sky Colors', 'Time Changer'].includes(m.name)) paint(); picks(); hudState(); }
function set(m, values) { Object.assign(m.set, values); m.touched = true; if (!m.on) toggle(m, true); else changed(m); if (menu.open) menu.render(false); }

const AIR = { Fireflies: 0, Petals: 1, Snow: 2, Stardust: 3, Embers: 4, Rain: 5 };
/** Every frame: moves the picture towards what the modules ask for. */
function effects(dt) {
  const L = world.look, go = (k, v, s = 6) => { L[k] = ease(L[k], v, s, dt); };
  const f = MODS['Color Filter'], F = FILTERS[f.on ? f.set.Style : 'None'], t = f.on ? f.set.Strength / 100 : 0, own = n => f.on ? f.set[n] / 100 : 1;
  go('saturation', mix(1, F[0], t) * own('Saturation')); go('contrast', mix(1, F[1], t) * own('Contrast')); go('brightness', mix(1, F[2], t) * own('Brightness')); go('soft', F[3] * t);
  go('corners', Math.min(1, F[4] * t + (f.on ? f.set['Dark corners'] / 100 : 0)));
  L.shadows = L.shadows.map((v, i) => ease(v, F[5][i] * t, 6, dt)); L.lights = L.lights.map((v, i) => ease(v, F[6][i] * t, 6, dt));
  go('power', MODS['Time Changer'].on ? { Noon: 1.2, Midnight: .5 }[MODS['Time Changer'].set.Time] || 1 : 1, 3); go('full', +MODS.Fullbright.on);
  L.blur = MODS['Motion Blur'].on && !calm ? Math.pow(MODS['Motion Blur'].set.Strength / 100 * .95, dt * 60) : 0;
  const beat = Math.pow(.5 + .5 * Math.sin(world.time * 5.5), 3), low = MODS['Low Health Glow'];
  go('edge', low.on ? low.set.Strength / 100 * (.35 + .65 * beat) : 0, 12);
  const air = MODS.Ambience, w = MODS['Weather Changer'], want = w.on ? w.set.Weather === 'Clear' ? null : w.set.Weather : air.on ? air.touched ? air.set.Style : current().air : null;
  const same = want !== null && AIR[want] === L.airKind;
  go('air', same ? 1 : 0, same ? 2 : 7); if (want && !same && L.air < .04) L.airKind = AIR[want];
  L.airCount = want === 'Rain' ? 900 : Math.round(air.set.Amount * (touch ? 2.2 : 4)); L.airSize = air.set.Size / 100;
  const S = player.show;
  for (const [k, m] of [['wings', 'Wings'], ['halo', 'Halo'], ['orbit', 'Orbit'], ['cape', 'Cape']]) S[k] = ease(S[k], +MODS[m].on, 7, dt);
  S.sword = ease(S.sword, scene === 'wear' && !play ? 0 : 1, 8, dt); S.dummy = ease(S.dummy, scene === 'hit' || play ? 1 : 0, 5, dt);
  L.hit = MODS['Hit Color'].on ? world.A : [1, .06, .04];
}

// ------------------------------------------------------------------ chapters

const LOOKS = [
  ['Feather', 'Feathers that beat faster while you run.', 0, { Wings: { Style: 'Feather' } }],
  ['Fairy', 'Thin, see-through and bright at the edges.', 2, { Wings: { Style: 'Fairy' } }],
  ['Dragon', 'Bone, skin and a claw on every wrist.', 5, { Wings: { Style: 'Dragon' } }],
  ['Cape', 'Three designs, with a halo to match.', 9, { Cape: { Design: 'Sunrise' }, Halo: {} }],
  ['Rings', 'Thin rings of light that turn around you.', 1, { Orbit: { Style: 'Rings' } }],
  ['Spiral', 'Ribbons that climb from your feet to above your head.', 3, { Orbit: { Style: 'Spiral' } }],
];
const WORN = ['Wings', 'Cape', 'Halo', 'Orbit'], HOME = { hero: [0, 4.4], themes: [0, 1.5], wear: [0, 1], hit: [0, .1], sky: [0, 4.2], menu: [0, 4.2], end: [0, 2.6] };
let scene = 'hero', local = 0, look = -1, wearing = null;

/** The cosmetics chapter dresses the character, and puts your own choice back afterwards. */
function dress(i) {
  if (i === look) return;
  look = i; const [name, text, t, mods] = LOOKS[i];
  letters($('#wearName'), name); $('#wearText').textContent = text;
  wearing ??= WORN.map(n => [n, MODS[n].on, { ...MODS[n].set }]);
  for (const n of WORN) { MODS[n].on = n in mods; Object.assign(MODS[n].set, mods[n]); }
  if (picked === null) setTheme(t); hudState();
}
function undress() {
  look = -1; if (!wearing) return;
  for (const [n, on, s] of wearing) { MODS[n].on = on; Object.assign(MODS[n].set, s); }
  wearing = null; hudState();
}

function scroll() {
  const y = scrollY, h = innerHeight, list = $$('main > section'), now = list.filter(s => s.offsetTop <= y + h * .5).pop() || list[0], last = document.body.dataset.scene;
  scene = now.dataset.scene; local = clamp((y - now.offsetTop) / Math.max(1, now.offsetHeight - h));
  if (last !== scene) {
    document.body.dataset.scene = scene; list.forEach(s => s.classList.toggle('here', s === now));
    if (scene !== 'wear') undress();
    if (scene !== 'themes' && scene !== 'wear' && hue === null) setTheme(picked ?? { hit: 6, sky: 2 }[scene] ?? 0, false);
  }
  if (scene === 'themes') setTheme(Math.min(11, Math.floor(local * 12)));
  if (scene === 'wear' && !play) dress(Math.min(LOOKS.length - 1, Math.floor(local * LOOKS.length)));
  const open = menuOpen || scene === 'menu' && !play;
  if (menu.open !== open) { menu.show(open); hudState(); }
}

// ------------------------------------------------------------------ camera

const cam = { at: [0, 4.5, -6], az: 0, el: 0, dist: 5, fov: .72, sx: 0, sy: 0, heading: 0 }, drag = { az: 0, el: 0, vaz: 0 }, mouse = { x: .5, y: .5, sx: .5, sy: .5 };
let told = false, play = false, yaw = 0, pitch = .24, introT = calm ? 99 : 0, zoomKey = false;

/** Where the camera wants to be: a point to look at, two angles and a distance. sx and sy move the picture aside for the text. */
function shot() {
  const tall = innerHeight > innerWidth * 1.05, wide = innerWidth / innerHeight, P = player.pos, t = local, side = tall ? 0 : 1;
  const fit = d => d * Math.max(1, 1.75 / wide * (tall ? .62 : 1));
  if (play) return { at: [P[0], P[1] + 1.35, P[2]], az: yaw, el: pitch, dist: 6.2, fov: .95, sx: 0, sy: 0 };
  switch (scene) {
    case 'hero': return { at: [0, 4.1 - t, 0], az: t * .25, el: (tall ? .13 : -.085) + t * .25, dist: fit(tall ? 21 : 19.2), fov: .75, sx: 0, sy: tall ? .05 : .02 };
    case 'themes': return { at: [0, 2.6, -1.5], az: .25 + t * TAU, el: .17 + .24 * (.5 - .5 * Math.cos(t * TAU + .25)), dist: fit(23.5 + 9 * (.5 - .5 * Math.cos(t * TAU + .25))), fov: .78, sx: .12 * side, sy: tall ? .12 : .06 };
    case 'wear': {
      const k = t * LOOKS.length, s = Math.min(LOOKS.length - 1, Math.floor(k)), f = k - s;
      return { at: [P[0], P[1] + (s > 2 ? 1.25 : 1.15), P[2]], az: TAU + .55 - f * .9 + (s % 2 ? .2 : 0), el: .1 + (s === 3 ? .12 : 0), dist: tall ? 5.4 : 4.4, fov: .72, sx: .3 * side, sy: tall ? .22 : .04 };
    }
    case 'hit': return { at: [0, 1.4, -1], az: TAU + 1.05 - t * .35, el: .12, dist: tall ? 9.4 : 7.6, fov: .75, sx: .36 * side, sy: tall ? .25 : -.04 };
    case 'sky': return { at: [0, 4.6, -2], az: TAU - .32 + t * .5, el: tall ? .16 : -.03, dist: fit(22), fov: .8, sx: .06 * side, sy: tall ? .16 : .2 };
    case 'menu': return { at: [0, 4, -3], az: TAU + .15 + .05 * Math.sin(world.time * .2), el: .1, dist: fit(22), fov: .8, sx: 0, sy: 0 };
    default: return { at: STAR, az: TAU, el: 0, dist: mix(17, tall ? 25 : 11.5, inOut(t)), fov: .75, sx: .36 * side, sy: tall ? .4 : 0 };
  }
}
function fly(dt) {
  const g = shot(), k = calm ? 99 : play ? 11 : introT < 5 ? 1.5 : 3.2;
  cam.at = cam.at.map((v, i) => ease(v, g.at[i], play ? 14 : k, dt));
  for (const n of ['az', 'el', 'dist', 'fov', 'sx', 'sy']) cam[n] = ease(cam[n], g[n], k, dt);
  mouse.sx = ease(mouse.sx, mouse.x, 4, dt); mouse.sy = ease(mouse.sy, mouse.y, 4, dt);
  if (!holding) { drag.az += drag.vaz * dt; drag.vaz = ease(drag.vaz, 0, 3, dt); drag.az = ease(drag.az, 0, .9, dt); drag.el = ease(drag.el, 0, 1.2, dt); }
  const free = play ? 0 : 1, sway = calm ? 0 : free;
  const az = cam.az + drag.az * free - (mouse.sx - .5) * .12 * sway, el = clamp(cam.el + drag.el * free + (mouse.sy - .5) * .06 * sway, -.2, 1.3);
  let dist = cam.dist * (MODS['Third Person'].on ? MODS['Third Person'].set.Distance / 6 : 1);
  const eye = d => add(cam.at, [Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d]);
  if (play) for (let d = 1; d < dist; d += .4) { const p = eye(d); if (floorAt(p[0], p[2]) > p[1] - .25) { dist = Math.max(1.2, d - .4); break; } }
  cam.real = ease(cam.real ?? dist, dist, dist < (cam.real ?? dist) ? 20 : 5, dt);
  const p = eye(cam.real), f = floorAt(p[0], p[2]); if (p[1] < f + .35) p[1] = f + .35;
  cam.zoom = ease(cam.zoom ?? 1, MODS.Zoom.on || zoomKey ? MODS.Zoom.set.Zoom : 1, 9, dt);
  cam.wide = ease(cam.wide ?? 1, MODS['Stretched Screen'].on ? MODS['Stretched Screen'].set.Stretch / 100 : 1, 8, dt);
  world.camera({ eye: p, at: cam.at, fov: 2 * Math.atan(Math.tan(cam.fov / 2) / cam.zoom), shift: [cam.sx, cam.sy], wide: cam.wide });
  cam.heading = -az;
  // the letters step aside where they'd block the view: on a phone, and from behind
  world.show = ease(world.show, innerHeight > innerWidth * 1.05 ? 0 : play || scene !== 'themes' ? 1 : clamp(.5 + Math.cos(az) * 2.5, 0, 1), 6, dt);
}

// ------------------------------------------------------------------ controls

const keys = new Set(), clicks = [], MOVE = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
let holding = null, menuOpen = false;

function setPlay(on) {
  if (play === on) return;
  play = on; document.body.classList.toggle('play', on);
  if (on) { yaw = cam.az; pitch = .24; undress(); menuOpen = false; if (!told) { told = true; toast('Your turn', 'Scroll or press Esc to go back', true); } } else cam.az = yaw + Math.round((shot().az - yaw) / TAU) * TAU;
  scroll();
}
function openMenu(on = !menu.open) {
  const was = menu.open; menuOpen = on; scroll(); $('#open').setAttribute('aria-expanded', menu.open);
  if (was !== on) sfx(on ? 'on' : 'off');
  if (!on && scene === 'menu' && !play) scrollBy({ top: innerHeight, behavior: calm ? 'auto' : 'smooth' });
}
function strike() { if (player.strike(MODS)) setTimeout(() => sfx('hit'), 110); else if (player.swing === 0) sfx('swing'); }
function jump() { if (player.jump(MODS)) sfx('jump'); }
const hurry = () => { if (introT < 3.4) introT = 3.4; };
const typing = e => e.target.closest?.('input:not([type=range]):not([type=checkbox])');

addEventListener('keydown', e => {
  hurry();
  if (e.code === 'ControlRight') { e.preventDefault(); if (!e.repeat) openMenu(); return; }
  if (e.code === 'Escape') { if (menuOpen) openMenu(false); else setPlay(false); return; }
  if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  press(e.code, true); if (e.code === 'KeyC') zoomKey = true;
  if (MOVE[e.code] && !menuOpen) { keys.add(e.code); setPlay(true); }
  if (e.code === 'Space' && !e.target.closest('button, a, input, #gui')) { e.preventDefault(); if (!e.repeat) jump(); }
});
addEventListener('keyup', e => { keys.delete(e.code); press(e.code, false); if (e.code === 'KeyC') zoomKey = false; });
addEventListener('blur', () => { keys.clear(); zoomKey = false; $$('#hud .key').forEach(k => k.classList.remove('down')); });
addEventListener('wheel', e => { hurry(); if (!e.target.closest('#gui')) setPlay(false); }, { passive: true });
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; $('#crosshair').style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }
  if (!holding) return;
  const dx = e.clientX - holding.x, dy = e.clientY - holding.y; holding.x = e.clientX; holding.y = e.clientY; holding.moved += Math.abs(dx) + Math.abs(dy);
  if (play) { yaw -= dx * .006; pitch = clamp(pitch + dy * .004, -.15, 1.2); } else { drag.az -= dx * .005; drag.vaz = -dx * .12; drag.el = clamp(drag.el + dy * .003, -.3, .9); }
});
addEventListener('pointerdown', e => {
  hurry(); if (e.button === 0) { clicks.push(performance.now()); press('0', true); } if (e.button === 2) press('2', true);
  if (e.button || e.target.closest('button, a, input, label, #gui, .h')) return;
  holding = { x: e.clientX, y: e.clientY, moved: 0 }; document.body.classList.add('drag');
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { press('0', false); press('2', false); if (holding && n === 'pointerup' && holding.moved < 8) strike(); holding = null; document.body.classList.remove('drag'); });

/** Which way the character goes: your keys, or back to its place in this chapter. */
function walk() {
  if (play) {
    let x = 0, z = 0; for (const k of keys) { x += MOVE[k][0]; z += MOVE[k][1]; }
    const l = Math.hypot(x, z), c = Math.cos(yaw), s = Math.sin(yaw); if (!l || menu.open) return [0, 0];
    return [(x * c + z * s) / l, (z * c - x * s) / l];
  }
  const [hx, hz] = HOME[scene], dx = hx - player.pos[0], dz = hz - player.pos[2], d = Math.hypot(dx, dz);
  if (d > 9 || player.pos[1] < -1.5) { player.pos = [hx, 7, hz]; player.vel = [0, 0, 0]; player.ground = false; return [0, 0]; }
  if (d > .12) { const k = Math.min(1, d * 1.4) / d; return [dx * k, dz * k]; }
  player.yaw = ease(Math.atan2(Math.sin(player.yaw), Math.cos(player.yaw)), 0, 6, .016); return [0, 0];
}

// ------------------------------------------------------------------ HUD

const hud = $('#hud'), ruler = document.createElement('canvas').getContext('2d');
hud.innerHTML = `<div class="h mark" data-m="Watermark"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><b>SHINE</b></div>
  <div class="row"><div class="h p" data-m="FPS"><b id="fps">60</b> fps</div><div class="h p" data-m="CPS"><b id="cps">0</b> cps</div><div class="h p" data-m="Speed"><b id="spd">0.0</b> b/s</div><div class="h p" data-m="Clock"><b id="clk"></b></div></div>
  <div class="h p xyz" data-m="Coordinates"><span>X</span><b id="cx"></b><span>Y</span><b id="cy"></b><span>Z</span><b id="cz"></b></div>
  <div class="h compass" data-m="Compass"><div id="strip">${['N', '', 'NE', '', 'E', '', 'SE', '', 'S', '', 'SW', '', 'W', '', 'NW', ''].map(d => `<i class="${d.length === 1 ? 'main' : d ? '' : 'tick'}">${d}</i>`).join('').repeat(3)}</div></div>
  <ul class="h list" data-m="Module List"></ul>
  <div class="h strokes" data-m="Keystrokes"><i class="key" data-k="KeyW">W</i><i class="key" data-k="KeyA">A</i><i class="key" data-k="KeyS">S</i><i class="key" data-k="KeyD">D</i><i class="key" data-k="0">LMB</i><i class="key" data-k="2">RMB</i><i class="key" data-k="Space"><u></u></i></div>
  <div id="toasts"></div>`;
const press = (code, down) => hud.querySelector(`[data-k="${code}"]`)?.classList.toggle('down', down);
// every piece can be dragged to another place, like in the game
hud.querySelectorAll('.h').forEach(h => {
  let s = null, x = 0, y = 0;
  h.addEventListener('pointerdown', e => { s = [e.clientX - x, e.clientY - y]; h.setPointerCapture(e.pointerId); h.classList.add('held'); });
  h.addEventListener('pointermove', e => { if (s) { x = e.clientX - s[0]; y = e.clientY - s[1]; h.style.translate = `${x}px ${y}px`; } });
  for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => { s = null; h.classList.remove('held'); });
});

/** Shows and hides the pieces, and sorts the list of modules by length. */
function hudState() {
  hud.querySelectorAll('[data-m]').forEach(h => h.classList.toggle('off', !MODS[h.dataset.m].on));
  const aim = MODS.Crosshair.on && !touch; $('#crosshair').hidden = !aim; document.body.classList.toggle('aim', aim); document.body.classList.toggle('gui', menu.open);
  ruler.font = '600 13px Inter, sans-serif'; const size = m => ruler.measureText(m.name).width;
  const ul = hud.querySelector('.list'), want = Object.values(MODS).filter(m => m.on && m.category !== 'HUD').sort((a, b) => size(b) - size(a));
  for (const li of ul.querySelectorAll('li:not(.out)')) if (!want.some(m => m.name === li.textContent)) { li.classList.add('out'); setTimeout(() => li.remove(), 260); }
  want.forEach((m, i) => {
    let li = [...ul.children].find(l => l.textContent === m.name && !l.classList.contains('out'));
    if (!li) { li = document.createElement('li'); li.textContent = m.name; }
    li.style.setProperty('--i', i); if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
  });
  const { Shape, Size: n, Gap: g, Thickness: w, 'Center dot': dot } = MODS.Crosshair.set, bar = (a, b, d, e) => `<rect x="${a}" y="${b}" width="${d}" height="${e}"/>`;
  const shape = { Cross: bar(-w / 2, -g - n, w, n) + bar(-w / 2, g, w, n) + bar(-g - n, -w / 2, n, w) + bar(g, -w / 2, n, w), Ring: `<circle r="${n + g / 2}" fill="none" stroke="currentColor" stroke-width="${w}"/>`, Sparkle: `<use href="#star" transform="scale(${n / 30})"/>`, Dot: `<circle r="${w + 1}"/>` }[Shape];
  $('#crosshair').innerHTML = `<svg viewBox="-40 -40 80 80" width="80" height="80">${shape}${dot ? `<circle r="${w / 2 + .5}"/>` : ''}</svg>`;
}
function toast(title, text, on) {
  if (!MODS.Notifications.on) return;
  const box = $('#toasts'), t = document.createElement('div'); t.className = on ? 'lit' : '';
  t.innerHTML = `<svg viewBox="-50 -50 100 100"><use href="#star"/></svg><span><b>${title}</b>${text}</span>`; box.append(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2600);
}
let frames = 0, since = 0;
function hudFrame(dt) {
  frames++; since += dt; const now = performance.now(), put = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  while (clicks.length && now - clicks[0] > 1000) clicks.shift();
  $('#strip').style.transform = `translateX(${-(1 + (cam.heading / TAU % 1 + 1) % 1) * 640 - 20}px)`;
  if (since < .25) return;
  put('#fps', String(Math.round(frames / since))); frames = since = 0;
  put('#cps', String(clicks.length)); put('#spd', player.speed.toFixed(1)); put('#clk', new Date().toTimeString().slice(0, 5));
  ['#cx', '#cy', '#cz'].forEach((c, i) => put(c, player.pos[i].toFixed(1)));
}

// ------------------------------------------------------------------ pickers

const ROWS = [['#hitPicks', 'Hit Effects', 'Style', ['Stars', 'Sparks', 'Hearts', 'Nova']], ['#skyPicks', 'Sky Colors', 'Sky', ['Theme', ...Object.keys(SKIES)]], ['#filterPicks', 'Color Filter', 'Style', ['None', ...Object.keys(FILTERS).filter(f => f !== 'None')]]];
function picks() {
  for (const [id, mod, name] of ROWS) { const m = MODS[mod]; $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === 'None' ? !m.on : m.on && m.set[name] === b.dataset.v)); }
}
function buildPicks() {
  for (const [id, mod, name, options] of ROWS) {
    $(id).innerHTML = options.map(o => `<button type="button" data-v="${o}">${{ None: 'No filter', Theme: 'Theme color' }[o] || o}</button>`).join('');
    $(id).querySelectorAll('button').forEach(b => { b.onclick = () => { sfx('tick'); if (b.dataset.v === 'None') toggle(MODS[mod], false, true); else set(MODS[mod], { [name]: b.dataset.v }); if (mod === 'Hit Effects') strike(); }; });
  }
  picks();
  $('#doHit').onclick = strike; $('#doJump').onclick = jump; $('#open').onclick = () => openMenu();
  $('#sound').onclick = e => { const on = toggleSound(); e.target.textContent = on ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', on); sfx('on'); };
  $('#rail').innerHTML = THEMES.map(t => `<button type="button" role="radio" aria-checked="false" aria-label="${t.name}" style="--oa:${t.a};--ob:${t.b}"><i></i><span>${t.name}</span></button>`).join('');
  $$('#rail button').forEach((b, i) => { b.onclick = () => pickTheme(i); });
}

// ------------------------------------------------------------------ every frame

let lastT = 0, slow = 0, light = [0, 2, 0];
function frame(t) {
  requestAnimationFrame(frame);
  const real = (t - lastT) / 1000, dt = Math.min(.05, real); lastT = t; if (real <= 0) return;
  // smaller pictures when the graphics card can't keep up
  if (introT > 5) { slow = real > .024 && real < .2 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && world.quality > .5) { world.quality *= .82; slow = 0; } }
  world.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, touch ? 1.4 : 1.6));
  introT += dt; const on = introT > 3.4;
  world.build = clamp((introT - .5) / 3.1); world.look.star = outCubic(introT / 1.3) * (1 + 1.1 * Math.exp(-(((introT - .75) * 3.2) ** 2))); world.look.fade = clamp(introT / .7);
  if (on) document.body.classList.remove('loading');
  world.update(dt); effects(dt);
  player.update(dt, walk(), MODS, scene === 'end' || play ? [0, 0] : [(.5 - mouse.sx) * 1.5, (.5 - mouse.sy) * .8]);
  if (introT > 1) fly(dt); else { cam.dist = 5; cam.at = [...STAR]; world.camera({ eye: add(STAR, [0, 0, 5]), at: STAR, fov: cam.fov, shift: [0, 0] }); }
  // the mouse carries a light over the island
  let hit = null; const ray = world.ray(mouse.sx, mouse.sy), eye = world.cam.eye;
  if (!touch && on) for (let d = 1.5; d < 34; d += .55) { const p = add(eye, scale(ray, d)); if (p[1] < floorAt(p[0], p[2]) + .2) { hit = p; break; } }
  if (hit) light = light.map((v, i) => ease(v, hit[i] + (i === 1 ? .7 : 0), 12, dt));
  world.look.cursor = [...light, ease(world.look.cursor[3], hit && !menu.open ? 1 : 0, 6, dt)];
  world.letters.forEach(l => {
    const p = world.project(l.at), near = !touch && on && p[2] > 0 && (scene === 'hero' || play) && Math.hypot((p[0] - mouse.sx) * innerWidth / innerHeight, p[1] - mouse.sy) < 3.3 / p[2];
    l.push = ease(l.push, near ? 1 : 0, 6, dt);
  });
  player.draw(dt, MODS); world.draw([player.mesh]); hudFrame(real); menu.frame(world.time, player.tint.a, player.tint.b);
  if (scene === 'end') { const p = world.project(STAR), px = world.cam.high / p[2] / world.H * innerHeight; $('#tag').style.cssText = `left:${p[0] * 100}%;top:${p[1] * 100}%;font-size:${px * 1.3}px`; }
}

async function start() {
  menu = new Menu($('#gui'), {
    toggle, set: changed, theme: pickTheme, close: () => openMenu(false), state: () => ({ theme, hue }),
    hue: h => { hue = h; picked ??= theme; paint(); $$('#rail button').forEach(b => b.setAttribute('aria-checked', false)); },
  });
  buildPicks(); hudState();
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll);
  try {
    await Promise.race([document.fonts.load('34px Michroma'), new Promise(r => setTimeout(r, 2500))]);
    world = new World($('#world')); await new Promise(r => setTimeout(r, 60));
    world.sky = [0, 0, 0, 0]; world.load(); player = new Player(world);
  } catch (e) { // no 3D here: the page still works, with a picture behind it
    console.error(e); world = null; document.body.classList.add('flat'); document.body.classList.remove('loading'); scroll(); return;
  }
  player.pos = [0, 0, 4.4];
  player.onPortal = () => { pickTheme((theme + 1) % 12); toast(THEMES[picked].name, 'You walked through the star', true); };
  scroll(); sceneKey = ''; paint(true); if (scrollY > innerHeight * .4) introT = Math.max(introT, 5);
  $('#world').addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
  window.shine = { world, player, cam, MODS, skip: () => { introT = 99; } };
  document.body.classList.add('ready'); requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
}
start();
