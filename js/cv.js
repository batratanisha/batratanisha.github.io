/* CV page: things arrive as you reach them, the numbers count up, the tools slide by,
   and a thread runs down the notebook as you read. All of it stays still for anyone who asks for less motion. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // the tools slide by in a loop: a second copy follows the first, hidden from screen readers
  const tools = document.querySelector('.cvx-tools');
  if (tools && !reduce) {
    [...tools.children].forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tools.appendChild(c); });
    tools.classList.add('is-moving');
  }

  if (reduce || !hasIO) { document.documentElement.classList.remove('cvx-motion'); return; }
  document.documentElement.classList.add('cvx-motion');

  // things arrive as you reach them; side-by-side siblings take turns
  const items = $$('[data-in]');
  items.forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-in'));
    const i = sibs.indexOf(el);
    if (i > 0 && !el.classList.contains('cvx-chap')) el.style.setProperty('--d', `${Math.min(i * .08, .48)}s`);
  });
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add('is-in');
  }), { rootMargin: '0px 0px -6% 0px', threshold: .06 });
  items.forEach(el => seen.observe(el));
  // never leave anything hidden: after a while, show whatever the observer has not reached
  setTimeout(() => items.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('is-in'); }), 1600);

  // the numbers count up the first time you see them
  const fmt = n => n.toLocaleString('en-GB');
  const counted = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    counted.unobserve(e.target);
    const el = e.target, to = +el.dataset.to, t0 = performance.now(), dur = 1300;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(to * eased));
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-to]').forEach(el => counted.observe(el));

  // the thread down the notebook fills as you read
  const page = document.querySelector('.cvx-page');
  if (page) {
    let ticking = false;
    const draw = () => {
      ticking = false;
      const r = page.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * .6 - r.top) / r.height));
      page.style.setProperty('--p', p.toFixed(3));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    addEventListener('resize', draw);
    draw();
  }
})();
