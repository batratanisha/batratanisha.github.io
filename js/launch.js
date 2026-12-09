/* LAUNCH · the Experience timeline: a playhead moves over two tracks of clips (work and study); the monitor above shows
   the clip under it, cutting in with the studio's word-by-word blur. Click a clip to jump, or drag along the timeline.
   On first sight the playhead runs from 2022 to now, once. With less motion asked for, it simply shows today. */
(() => {
  const tl = document.querySelector('.xp-tl');
  if (!tl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grid = tl.querySelector('.xp-grid');
  const lane = tl.querySelector('.xp-lane--ruler');
  const tc = tl.querySelector('.xp-tc');
  const items = [...document.querySelectorAll('.xp-item')];
  const clips = [...tl.querySelectorAll('.xp-clip')].map(el => ({
    el, id: el.dataset.for,
    a: parseFloat(el.style.getPropertyValue('--a')), b: parseFloat(el.style.getPropertyValue('--b')),
    work: !!el.closest('.xp-lane') && el.closest('.xp-lane') === tl.querySelectorAll('.xp-lane')[1]
  }));
  const START = 2022, SPAN = 5.2;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let p = -1, shown = '', anim = 0, touched = false;

  const pick = q => {
    const under = clips.filter(c => q >= c.a && q <= c.b);
    return (under.find(c => c.work) || under[0] || clips.reduce((n, c) => (Math.abs(c.a - q) < Math.abs(n.a - q) ? c : n))).id;
  };
  const show = id => {
    if (id === shown) return;
    shown = id;
    items.forEach(it => {
      const on = it.id === id;
      it.hidden = !on;
      if (on && !reduce) { it.classList.remove('cut'); void it.offsetWidth; it.classList.add('cut'); }
    });
    clips.forEach(c => { c.el.classList.toggle('on', c.id === id); c.el.setAttribute('aria-pressed', c.id === id); });
  };
  const set = q => {
    p = Math.min(100, Math.max(0, q));
    grid.style.setProperty('--p', `${p}%`);
    const y = START + (p / 100) * SPAN;
    if (tc) tc.textContent = p > 95.6 ? 'Next' : `${months[Math.min(11, Math.floor((y % 1) * 12))]} ${Math.floor(y)}`;
    show(pick(p));
  };
  const ease = x => 1 - Math.pow(1 - x, 3);
  const glide = (to, ms = 650) => {
    cancelAnimationFrame(anim);
    if (reduce) { set(to); return; }
    const from = p < 0 ? 0 : p, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); set(from + (to - from) * ease(k)); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };

  clips.forEach(c => c.el.addEventListener('click', () => { touched = true; glide(c.a + Math.min(4, (c.b - c.a) / 2)); }));

  // drag anywhere on the timeline (not on a clip) to scrub
  const at = e => { const r = lane.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
  let drag = false;
  grid.addEventListener('pointerdown', e => {
    if (e.target.closest('.xp-clip')) return;
    touched = true; drag = true; cancelAnimationFrame(anim);
    grid.setPointerCapture(e.pointerId); set(at(e));
  });
  grid.addEventListener('pointermove', e => { if (drag) set(at(e)); });
  ['pointerup', 'pointercancel'].forEach(t => grid.addEventListener(t, () => { drag = false; }));

  // start on today
  const now = clips.find(c => c.id === 'xp-egg');
  set(now ? now.a + 3 : 90);

  // the first time it comes into view, run the years from the start, once
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (touched) return;
      set(0);
      const to = now ? now.a + 3 : 90, t0 = performance.now(), ms = 5200;
      const run = t => {
        if (touched) return;
        const k = Math.min(1, (t - t0) / ms);
        set(to * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2));
        if (k < 1) anim = requestAnimationFrame(run);
      };
      setTimeout(() => { if (!touched) anim = requestAnimationFrame(run); }, 350);
    }, { threshold: .45 });
    io.observe(tl);
  }
})();
