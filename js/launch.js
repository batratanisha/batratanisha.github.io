/* LAUNCH · the Experience timeline: a playhead moves over two tracks of clips (work and study); the monitor above shows
   the clip under it, cutting in with the studio's word-by-word blur. Click a clip to jump, or drag along the timeline.
   It plays on a loop while it is on screen, like an editor's loop playback: a few seconds on each clip, then back to
   2022 and round again. Click or drag and it waits for you, then carries on. With less motion asked for, it shows today. */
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

  // loop playback: each stretch of the years gets its own time on screen, so the newest clip is not a blink
  // (Circul'Egg ends at 95.5 and "Next" starts at 96.3: the playhead jumps the gap, so EDHEC doesn't blink in between)
  const segs = [[0, 32.1, 3400], [32.1, 68.9, 4200], [68.9, 86.5, 3600], [86.5, 95.5, 4200], [96.3, 100, 2600]];
  const total = segs.reduce((n, s) => n + s[2], 0);
  const posAt = ms => {
    let t = ms % total;
    for (const [a, b, d] of segs) { if (t < d) return a + (b - a) * (t / d); t -= d; }
    return 100;
  };
  const msAt = q => { // where in the loop a position sits, so playback resumes from the playhead
    let t = 0;
    for (const [a, b, d] of segs) { if (q <= b) return t + d * Math.max(0, (q - a) / (b - a)); t += d; }
    return 0;
  };
  const btn = tl.querySelector('.xp-play');
  let playing = !reduce, visible = false, clock = 0, last = 0, idle = 0, raf = 0;
  // while it plays by itself, screen readers aren't told about every clip; once you take over, they are
  const monitor = document.querySelector('.xp-monitor');
  const speak = on => { if (monitor) monitor.setAttribute('aria-live', on ? 'polite' : 'off'); };
  speak(!playing);
  ['pointerdown', 'keydown'].forEach(t => grid.addEventListener(t, () => speak(true)));
  clips.forEach(c => c.el.addEventListener('click', () => speak(true)));
  // paused, nothing in the timeline moves by itself (the live clip's glow holds too: css .xp-tl.is-held)
  const label = () => { tl.classList.toggle('is-held', !playing); if (btn) { btn.setAttribute('aria-pressed', String(!playing)); btn.querySelector('span').textContent = playing ? 'Pause' : 'Play'; } };
  const tick = t => {
    raf = 0;
    if (!playing || !visible) return;
    if (last) clock += Math.min(64, t - last);
    last = t;
    if (performance.now() > idle) set(posAt(clock)); else clock = msAt(p);
    raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf && playing && visible) { last = 0; raf = requestAnimationFrame(tick); } };
  // a click or a drag takes over for a few seconds, then playback picks up from wherever the playhead was left
  const hold = () => { idle = performance.now() + 5000; clock = msAt(p); };
  grid.addEventListener('pointerdown', hold);
  grid.addEventListener('pointermove', () => { if (drag) hold(); });
  clips.forEach(c => c.el.addEventListener('click', () => { idle = performance.now() + 5000; setTimeout(() => { clock = msAt(p); }, 700); }));
  if (btn) btn.addEventListener('click', () => { playing = !playing; label(); speak(!playing); if (playing) { clock = msAt(p); idle = 0; go(); } });
  label();

  if (!reduce && 'IntersectionObserver' in window) {
    let first = true;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && first) { first = false; if (!touched) { clock = 0; set(0); } }
      go();
    }, { threshold: .3 }).observe(tl);
  }
})();
