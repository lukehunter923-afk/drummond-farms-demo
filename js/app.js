const one = (s, r = document) => r.querySelector(s), all = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const motion = root.classList.contains('motion'); let gl = root.classList.contains('gl');

let lenis = null;
if (motion && window.Lenis) lenis = new window.Lenis({ lerp: .115, anchors: false });
window.Site = { lenis };
const go = y => lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y, behavior: motion ? 'smooth' : 'auto' });

/* crate label lettering: the same words stacked to give the old printed depth */
function letter() { for (const g of all('[data-letters]')) {
  const { letters, text } = g.dataset, pen = document.createElement('canvas').getContext('2d'); pen.font = "200px Shrikhand";
  const size = +(200 * document.getElementById(letters).getTotalLength() * .955 / pen.measureText(text).width).toFixed(1), k = size / 200, W = (dx, dy, fill, stroke, sw) => `<text transform="translate(${dx * k} ${dy * k})" font-size="${size}" text-anchor="middle" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw * k}" stroke-linejoin="round"` : ''}><textPath href="#${letters}" startOffset="50%">${text}</textPath></text>`;
  let h = ''; for (let i = 13; i >= 1; i--) h += W(-i, i * 1.25, '#A3152A', '#A3152A', 10);
  g.innerHTML = W(-14, 18, '#0B2660', '#0B2660', 22) + h + W(0, 0, '#FFC72F', '#FFF6DC', 9) + W(0, 0, '#FFC72F');
} }
letter(); document.fonts.load('200px Shrikhand', 'Drummond Farms').then(letter, () => { });

/* menu */
const bar = one('.bar'), burger = one('.burger'), menu = on => { bar.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Close the menu' : 'Open the menu'); };
burger.addEventListener('click', () => menu(!bar.classList.contains('open')));
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
document.addEventListener('pointerdown', e => { if (!bar.contains(e.target)) menu(false); });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); menu(false); const el = document.getElementById(a.getAttribute('href').slice(1)); go(el.id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY); });

/* the bins, with the names the farm uses in its own videos */
const FRUIT = [['Cortland', '#B8323F'], ['McIntosh', '#9E1F3C'], ['Honeycrisp', '#D8443C'], ['Mutsu', '#A9B536'], ['Ambrosia', '#D23B3F'], ['Northern Spy', '#B4434A'], ['Empire', '#7E1631'], ['Royal Gala', '#D65A48'], ['Golden Delicious', '#E6CE72'], ['Crimson Crisp', '#B3121F'], ['Ginger Gold', '#C3CC4A'], ['Jonagold', '#D9574A'], ['Spartan', '#7C1B38'], ['Aurora Golden Gala', '#EAD488'], ['Bosc pears', '#A9824A']];
const bins = one('[data-bins]'), bag = one('[data-bag]'), inbag = one('[data-inbag]'), list = one('[data-list]'), tip = one('[data-tip]'), picked = new Map();
FRUIT.forEach(([n, c]) => {
  const li = document.createElement('li'), id = n.toLowerCase().replace(/ /g, '-'), b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Add ${n} to your bag`);
  b.innerHTML = `<span class="crate"><img src="img/bin-${id}.webp" width="640" height="400" loading="lazy" decoding="async" alt=""></span><span class="count" aria-hidden="true"></span><b>${n}</b>`;
  b.addEventListener('click', e => { picked.set(n, (picked.get(n) || 0) + 1); toss(b, c, e); fill(); }); li.append(b); bins.append(li);
});
function toss(b, c) {
  if (!motion || !b.animate) return; const f = document.createElement('i'), r = one('.crate', b).getBoundingClientRect(), t = one('svg', bag).getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, x1 = t.left + t.width / 2, y1 = Math.min(innerHeight + 40, t.top + 24); f.className = 'fly'; f.style.background = c; f.style.left = f.style.top = 0; document.body.append(f);
  const lift = Math.min(y0, y1) - 130, K = Array.from({ length: 13 }, (_, i) => { const q = i / 12, x = x0 + (x1 - x0) * q, y = (1 - q) ** 2 * y0 + 2 * q * (1 - q) * lift + q * q * y1; return { transform: `translate(${x}px,${y}px) rotate(${q * 420}deg) scale(${1.25 - q * .55})` }; });
  f.animate(K, { duration: 620, easing: 'cubic-bezier(.4,.1,.7,.9)' }).onfinish = () => f.remove();
}
function fill() {
  const total = [...picked.values()].reduce((a, b) => a + b, 0); all('button', bins).forEach((b, i) => { const n = picked.get(FRUIT[i][0]), c = one('.count', b); c.classList.toggle('on', !!n); if (n) c.textContent = n; });
  list.textContent = total ? 'In your bag: ' + [...picked].map(([n, k]) => `${k} ${n}`).join(', ') : 'Your bag is empty.'; tip.hidden = !total;
  const balls = [...picked].flatMap(([n, k]) => Array(Math.min(k, 5)).fill(FRUIT.find(f => f[0] === n)[1])).slice(-11); inbag.innerHTML = balls.map((c, i) => { const row = Math.floor(i / 4), x = 26 + (i % 4) * 22 + (row % 2) * 9, y = 46 - row * 13; return `<circle cx="${x}" cy="${y}" r="13" fill="${c}"/><circle cx="${x - 4}" cy="${y - 5}" r="3.500" fill="#fff" opacity=".5"/>`; }).join('');
}
tip.addEventListener('click', () => { picked.clear(); fill(); });

/* the farm's own clips play only while they are on screen */
const eye = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => { if (window.strolling) return; if (on) { if (!v.src) v.src = v.dataset.src; if (motion) v.play().catch(() => { }); else v.controls = true; } else if (!v.paused) v.pause(); }), { rootMargin: '10% 30%' });
all('video').forEach(v => eye.observe(v));

/* the apple */
const stage = one('[data-stage]'), pin = one('.pin'), canvas = one('[data-apple]'), labels = all('[data-label]'), beats = all('[data-beat]'); let apple = null, top = 0, len = 1, vh = innerHeight, beat = 0, mx = 0, my = 0, px = 0, py = 0, yearTop = 0, run = 0, last = '';
const year = one('[data-year]'), row = one('[data-row]');
function measure() {
  vh = innerHeight; if (motion) { run = Math.max(0, row.scrollWidth - innerWidth); year.style.setProperty('--run', run + 'px'); } top = stage.getBoundingClientRect().top + scrollY; len = Math.max(1, stage.offsetHeight - vh); yearTop = year.getBoundingClientRect().top + scrollY; if (apple) { apple.size(); last = ''; }
}
// one quick run through the page behind the cover, so every section has been drawn before anyone scrolls to it
const pics = Promise.race([Promise.all(all('main img').map(im => { im.loading = 'eager'; return im.decode().catch(() => { }); })), new Promise(r => setTimeout(r, 2200))]);
async function stroll() {
  if (!lenis || document.hidden || !innerHeight) return; const back = scrollY, end = document.documentElement.scrollHeight, two = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); }), stop = performance.now() + 1600;
  await pics; window.strolling = true; for (let y = 0; y < end && performance.now() < stop; y += innerHeight * .8) { lenis.scrollTo(y, { immediate: true, force: true }); await two(); } lenis.scrollTo(back, { immediate: true, force: true }); await two(); window.strolling = false;
}
function plain() { gl = false; apple = null; root.classList.remove('gl', 'ripe'); measure(); }
async function grow() {
  try {
    const { makeApple } = await import('./apple.js?v=5'); apple = makeApple(canvas, { near: .80 }); apple.size();
    for (const [p, o] of [[0, 0], [.4, 0], [.9, 0], [1, .3], [1, 1]]) { apple.render(p, o, 0, 0, 0); await new Promise(r => requestAnimationFrame(r)); }      // every part drawn once before it is shown
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); plain(); }); measure(); await stroll(); all('video').forEach(v => { eye.unobserve(v); eye.observe(v); }); root.classList.add('ripe');
  } catch (e) { console.warn(e); plain(); }
}
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
function draw(t) {
  if (!apple) return; const y = scrollY - top; if (y > len + vh) return;
  const q = clamp(y / len), p = sm(.02, .10, q) * .06 + clamp((q - .06) / .54) * .94, open = clamp((q - .64) / .22); px += (mx - px) * .05; py += (my - py) * .05; apple.render(clamp(p), open, t / 1000, px, py);
  const b = q < .10 ? 0 : q < .60 ? (q > .235 ? 1 : -1) : q > .74 && q < .955 ? 2 : -1; if (b !== beat) { beat = b; beats.forEach(e => e.classList.toggle('on', +e.dataset.beat === b)); }
  const up = sm(.01, .15, q), k = up.toFixed(4) + '|' + sm(.95, 1, q).toFixed(3); if (k === last) return; last = k; for (const l of labels) { l.style.transform = `translate3d(0,${(-up * 62).toFixed(2)}vh,0)`; l.style.visibility = up >= 1 ? 'hidden' : ''; }
}
function walk() { if (!motion) return; const x = clamp(scrollY - yearTop, 0, run); if (scrollY > yearTop - vh && scrollY < yearTop + run + vh) row.style.transform = `translate3d(${-x.toFixed(1)}px,0,0)`; }

/* open or closed, on the farm's clock */
(function () {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])), names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const d = names.findIndex(n => n.startsWith(p.weekday.slice(0, 3))), t = +p.hour + p.minute / 60, md = +p.month * 100 + +p.day, say = one('[data-now]'), summer = md >= 601 && md < 816;
  if (md >= 1225 || md <= 103) return void (say.textContent = 'Closed for the holidays. Open again January 4.');
  const hours = k => k === 0 ? null : k === 6 ? [10, 16] : summer && k < 4 ? null : [8, 16.5], show = h => `${(Math.floor(h) + 11) % 12 + 1}${h % 1 ? ':30' : ''} ${h < 12 ? 'AM' : 'PM'}`; let h = hours(d); if (md === 1224) h = [8, 12];
  if (h && t >= h[0] && t < h[1]) return void (say.textContent = `Open now, until ${show(h[1])}`); if (h && t < h[0]) return void (say.textContent = `Opens today at ${show(h[0])}`); if (md === 1224) return void (say.textContent = 'Closed for the holidays. Open again January 4.');
  for (let k = 1; k < 8; k++) { const n = hours((d + k) % 7); if (n) return void (say.textContent = `Opens ${k === 1 ? 'tomorrow' : names[(d + k) % 7]} at ${show(n[0])}`); }
})();

let rt; const again = () => { clearTimeout(rt); rt = setTimeout(measure, 160); }; addEventListener('resize', again); addEventListener('load', measure); new ResizeObserver(again).observe(document.body); measure();
const later = window.requestIdleCallback || (f => setTimeout(f, 700)); addEventListener('load', () => later(async () => { for (const im of all('main img')) { im.loading = 'eager'; try { await im.decode(); } catch (e) { /* it will simply appear when it is ready */ } } }));
if (gl) grow(); else plain();
(function tick(t) { if (lenis) lenis.raf(t); draw(t); walk(); requestAnimationFrame(tick); })(performance.now());
