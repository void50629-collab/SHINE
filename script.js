const $ = id => document.getElementById(id);
const root = document.documentElement;

// the menu opens and closes with Right Ctrl, like in the game
const hero = $('hero'), open = $('open');
function menu(on) {
  hero.classList.add('played');
  hero.classList.toggle('shut', !on);
  open.setAttribute('aria-pressed', on);
  $('openText').textContent = on ? 'closes the menu' : 'opens the menu';
  light.menu(on);
}
open.addEventListener('click', () => menu(hero.classList.contains('shut')));
addEventListener('keydown', e => {
  if (e.code === 'ControlRight' && !e.repeat && scrollY < hero.offsetHeight * 0.7) menu(hero.classList.contains('shut'));
});

const bar = document.querySelector('.top');
const onScroll = () => bar.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/** Buttons where exactly one is chosen; arrow keys move between them. */
function choose(selector, attribute, pick) {
  const all = [...document.querySelectorAll(selector)];
  const select = b => {
    for (const o of all) {
      o.setAttribute(attribute, o === b);
      o.tabIndex = o === b ? 0 : -1;
    }
    pick(b);
  };
  all.forEach((b, i) => {
    b.tabIndex = b.getAttribute(attribute) === 'true' ? 0 : -1;
    b.addEventListener('click', () => select(b));
    b.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = all[(i + step + all.length) % all.length];
      next.focus();
      select(next);
    });
  });
}

/** Waits until a picture can be shown; a newer click wins over a slower, older one. */
const latest = {};
async function load(slot, src) {
  latest[slot] = src;
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { /* show it anyway */ }
  return latest[slot] === src;
}

choose('.dots button', 'aria-checked', async b => {
  const name = b.dataset.sky, src = `img/sky-${name}.webp`;
  root.dataset.sky = name;
  light.recolor();
  if (!await load('sky', src)) return;
  const front = $('skyB').classList.contains('show') ? $('skyB') : $('skyA');
  const back = front === $('skyA') ? $('skyB') : $('skyA');
  back.src = src;
  $('skyB').classList.toggle('show', back === $('skyB'));
  $('skyA').alt = `The ${b.textContent.trim()} sky in Minecraft`;
});

choose('.looks button', 'aria-checked', async b => {
  const src = `img/filter-${b.dataset.look}.webp`;
  if (!await load('look', src)) return;
  $('after').src = src;
  $('after').alt = `The same view with the ${b.textContent} filter`;
});
$('slide').addEventListener('input', e => $('compare').style.setProperty('--at', e.target.value + '%'));

choose('.tabs button', 'aria-selected', async b => {
  const src = `img/ui-${b.dataset.page}.webp`, page = $('page');
  $('panel').setAttribute('aria-labelledby', b.id);
  page.classList.add('swap');
  if (!await load('page', src)) return;
  page.src = src;
  page.alt = `The ${b.textContent} page of the SHINE menu`;
  page.classList.remove('swap');
});

// the HUD pieces can be dragged around, but never out of the screen
const screen_ = $('screen');
for (const piece of screen_.querySelectorAll('.p')) {
  piece.draggable = false;
  piece.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    const x = e.clientX - piece.offsetLeft, y = e.clientY - piece.offsetTop;
    piece.setPointerCapture(e.pointerId);
    piece.classList.add('held');
    screen_.classList.add('touched');
    const move = m => {
      const left = Math.max(6, Math.min(m.clientX - x, screen_.clientWidth - piece.offsetWidth - 6));
      const top = Math.max(6, Math.min(m.clientY - y, screen_.clientHeight - piece.offsetHeight - 6));
      piece.style.cssText = `left:${left / screen_.clientWidth * 100}%;top:${top / screen_.clientHeight * 100}%`;
    };
    const drop = () => {
      piece.classList.remove('held');
      piece.removeEventListener('pointermove', move);
      piece.removeEventListener('lostpointercapture', drop);
    };
    piece.addEventListener('pointermove', move);
    piece.addEventListener('lostpointercapture', drop);
  });
}

// and the keystrokes are live
const keys = Object.fromEntries([...$('keys').children].map(k => [k.dataset.k, k]));
const press = (code, down) => keys[code]?.classList.toggle('down', down);
addEventListener('keydown', e => press(e.code, true));
addEventListener('keyup', e => press(e.code, false));
addEventListener('pointerdown', e => press(String(e.button), true));
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { press('0', false); press('2', false); });
addEventListener('blur', () => Object.keys(keys).forEach(k => press(k, false)));
