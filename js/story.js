/* story.js · the homepage's scroll story (see the STORY notes in css/story.css)
   1 the work reel slides sideways while the page holds still · 2 the systems screen changes with each step
   3 the line lights up word by word · 4 prints drift at different speeds · 5 a lightbox for anything you click
   Nothing here is needed to read the page. Anyone who prefers less motion gets the still version. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  // one scroll loop for everything below
  const onScroll = [], onResize = [];
  let ticking = false;
  const frame = () => { ticking = false; onScroll.forEach(f => f()); };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', ask, { passive: true });
  const relayout = () => { onResize.forEach(f => f()); ask(); };
  addEventListener('resize', relayout);
  addEventListener('load', relayout);

  /* ---------- 1 · the work reel ---------- */
  const rx = $('.rx');
  if (rx && !reduce) {
    const pin = $('.rx-pin', rx), rail = $('.rx-rail', rx), track = $('.rx-track', rx), bar = $('.rx-bar', rx);
    // the reel moves a little faster than you scroll, so the pieces don't take forever
    const SPEED = 1.6;
    let dist = 0, run = 0, top = 0, x = 0, lastX = 0, lean = 0, leanRaf = 0;
    rx.classList.add('is-pinned');
    const measure = () => {
      const cs = getComputedStyle(rail);
      const inner = rail.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      dist = Math.max(0, track.scrollWidth - inner);
      run = dist / SPEED;
      rx.style.height = `${Math.round(pin.offsetHeight + run)}px`;
      top = rx.getBoundingClientRect().top + scrollY;
    };
    // the posters lean a little with your speed, then settle
    const settle = () => {
      lean *= .86;
      track.style.setProperty('--tilt', lean.toFixed(2));
      leanRaf = Math.abs(lean) > .02 ? requestAnimationFrame(settle) : 0;
    };
    const move = () => {
      const p = run ? clamp((scrollY - top) / run, 0, 1) : 0;
      x = -p * dist;
      track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      if (bar) bar.style.setProperty('--p', p.toFixed(4));
      const v = x - lastX; lastX = x;
      if (Math.abs(v) > .5) { lean = clamp(lean + v * .02, -3, 3); if (!leanRaf) leanRaf = requestAnimationFrame(settle); }
    };
    onResize.push(measure);
    onScroll.push(move);
    $$('img', track).forEach(img => { if (!img.complete) img.addEventListener('load', relayout, { once: true }); });
    measure(); move();
    // tabbing through the reel scrolls the page to the poster in focus
    track.addEventListener('focusin', e => {
      const li = e.target.closest('.rx-item, .rx-end');
      if (!li || !dist) return;
      const want = clamp(li.offsetLeft - innerWidth * .3, 0, dist);
      scrollTo({ top: top + want / SPEED, behavior: 'instant' });
    });
  }

  /* ---------- 2 · systems: the screen follows the step you're reading ---------- */
  const sys = $('.sys');
  if (sys && hasIO) {
    const steps = $$('.sys-step', sys), shots = $$('.sys-shot', sys), url = $('.sys-url', sys);
    let now = 0;
    const show = i => {
      if (i === now || !shots[i]) return;
      shots.forEach((s, k) => { s.classList.toggle('was', k === now); s.classList.toggle('is-on', k === i); });
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
      if (url && shots[i].dataset.url) url.textContent = shots[i].dataset.url;
      now = i;
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) show(+e.target.dataset.i); }), { rootMargin: matchMedia('(max-width: 900px)').matches ? '-62% 0px -30% 0px' : '-45% 0px -45% 0px' });
    steps.forEach(s => { io.observe(s); s.addEventListener('click', () => show(+s.dataset.i)); });
  }

  /* ---------- 3 · the line lights up as you read it ---------- */
  const said = $('.said');
  if (said) {
    const clip = $('.said-clip video', said);
    // plays muted while you can see it; when it can't play by itself it waits under a Play button (see playable in site.js)
    if (clip && window.tbPlayable) window.tbPlayable(clip, { name: 'the lake clip' });
    else if (clip && hasIO && !reduce) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (clip.preload === 'none') clip.preload = 'auto'; clip.play().catch(() => {}); }
        else clip.pause();
      }, { threshold: .25 }).observe(clip);
    }
    if (!reduce) {
      const text = $('.said-text', said);
      const words = [];
      const split = el => [...el.childNodes].forEach(node => {
        if (node.nodeType === 1) { split(node); return; }
        if (node.nodeType !== 3) return;
        const frag = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement('span'); w.className = 'sw'; w.textContent = part;
          frag.appendChild(w); words.push(w);
        });
        node.replaceWith(frag);
      });
      split(text);
      said.classList.add('is-live');
      let top = 0, span = 1;
      const measure = () => { top = said.getBoundingClientRect().top + scrollY; span = Math.max(1, said.offsetHeight - innerHeight); };
      const light = () => {
        const p = clamp((scrollY - top + innerHeight * .35) / (span + innerHeight * .1), 0, 1);
        const n = Math.round(p * words.length);
        words.forEach((w, k) => w.classList.toggle('on', k < n));
      };
      onResize.push(measure); onScroll.push(light);
      measure(); light();
    }
  }

  /* ---------- 4 · the prints drift at slightly different speeds ---------- */
  const prints = $$('.ab[data-speed]');
  if (prints.length && !reduce && hasIO) {
    const board = $('.away-board');
    let near = false;
    new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) ask(); }, { rootMargin: '200px 0px' }).observe(board);
    onScroll.push(() => {
      if (!near) return;
      prints.forEach(f => {
        const r = f.getBoundingClientRect();
        const off = r.top + r.height / 2 - innerHeight / 2;
        f.style.setProperty('--dy', `${(off * -parseFloat(f.dataset.speed)).toFixed(1)}px`);
      });
    });
  }

  /* ---------- 4b · the reference board glides down and back up while you can see it ---------- */
  const refs = $('.refs');
  if (refs && !reduce && hasIO && $('.refs-view img', refs)) {
    const btn = $('.refs-play', refs);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) refs.classList.add('is-live');
      refs.classList.toggle('is-away', !e.isIntersecting);
    }, { threshold: .25 }).observe(refs);
    if (btn) btn.addEventListener('click', () => {
      const paused = refs.classList.toggle('is-paused');
      btn.setAttribute('aria-pressed', String(paused));
      $('span', btn).textContent = paused ? 'Play' : 'Pause';
    });
  }

  /* ---------- 5 · click any poster or certificate to see it large ---------- */
  const zooms = $$('a[data-zoom]');
  if (zooms.length && typeof HTMLDialogElement === 'function') {
    const dlg = document.createElement('dialog');
    dlg.className = 'lb';
    dlg.setAttribute('aria-label', 'Larger view');
    dlg.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button type="button" class="lb-x" aria-label="Close">×</button>';
    document.body.appendChild(dlg);
    const big = $('img', dlg), cap = $('figcaption', dlg);
    zooms.forEach(a => a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const img = $('img', a);
      big.src = a.getAttribute('href');
      big.alt = img ? img.alt : '';
      cap.textContent = img ? img.alt : '';
      dlg.showModal();
    }));
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.lb-x')) dlg.close(); });
  }

  // the chip that follows the pointer says what a click will do here too
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      const chip = $('.cursor-chip');
      if (!chip || !e.target.closest) return;
      const z = e.target.closest('a[data-zoom]');
      if (z) { chip.textContent = 'See it large'; chip.classList.add('on'); }
    }, { passive: true });
  }
})();
