/* CV page: things arrive as you reach them, the numbers count up, a red thread
   follows you down the story, and on a desktop the tool stickers can be moved.
   Anyone who asks for less motion gets a still page. */
(() => {
  const root = document.documentElement;
  const moving = root.classList.contains('tb-motion');

  // Stickers you can move with a mouse or a pen (not on touch screens, so the page still scrolls).
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    root.classList.add('tb-drag');
    let top = 10;
    document.querySelectorAll('.tb-stickers li').forEach((el) => {
      let x = 0, y = 0, sx = 0, sy = 0;
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        el.setPointerCapture(e.pointerId);
        sx = e.clientX - x; sy = e.clientY - y;
        el.classList.add('is-lift'); el.style.zIndex = ++top;
      });
      el.addEventListener('pointermove', (e) => {
        if (!el.hasPointerCapture(e.pointerId)) return;
        x = e.clientX - sx; y = e.clientY - sy;
        el.style.translate = `${x}px ${y}px`;
      });
      const drop = () => el.classList.remove('is-lift');
      el.addEventListener('pointerup', drop);
      el.addEventListener('pointercancel', drop);
    });
  }

  if (!moving) return;

  // Numbers count up from zero, once.
  const fmt = new Intl.NumberFormat('en-GB');
  const count = (el) => {
    const to = +el.dataset.to, t0 = performance.now(), dur = 1300;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt.format(Math.round(to * e));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  };

  // Reveal on arrival, with a small stagger for things that sit side by side.
  const items = [...document.querySelectorAll('[data-in]')];
  items.forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-in'));
    const i = sibs.indexOf(el);
    if (sibs.length > 1 && !el.closest('.tb-ch')) el.style.setProperty('--d', `${Math.min(i, 5) * 0.09}s`);
  });
  const show = (el) => {
    if (el.classList.contains('is-in')) return;
    el.classList.add('is-in');
    el.querySelectorAll('[data-to]').forEach(count);
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { show(en.target); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  items.forEach((el) => io.observe(el));
  setTimeout(() => items.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) show(el); }), 1600);

  // The red thread down the middle of the story fills as you read.
  const list = document.querySelector('.tb-chapters');
  if (list) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = list.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height));
      list.style.setProperty('--p', p.toFixed(4));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();
  }
})();
