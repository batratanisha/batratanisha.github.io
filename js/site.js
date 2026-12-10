/* Tanisha Batra · a small, dependency-free layer of movement and sound.
   Everything on the page is readable without this file. */
{
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- the nav turns light once the dark opening is behind you ---------- */
  const nav = $('#nav');
  const hello = $('.hello');
  if (nav && hello && hasIO) {
    new IntersectionObserver(([e]) => nav.classList.toggle('is-light', !e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' }).observe(hello);
  }

  /* ---------- videos play only while you can see them, and never leave you stuck ----------
     A video plays by itself (muted) while it is on screen. When it can't, because less motion is asked for or the browser
     refuses autoplay (battery or data saver, in-app browsers such as WhatsApp, LinkedIn or Instagram), a Play button sits
     over it and a tap plays it. While it plays, a small Pause button holds it. v2.js and story.js use this too. */
  const playable = (video, { host = null, name = 'the film', onTap = null } = {}) => {
    if (!host) {
      host = document.createElement('div');
      host.className = 'vhost';
      video.before(host); host.appendChild(video);
    }
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'vplay';
    btn.innerHTML = '<i aria-hidden="true"></i><span></span>';
    host.appendChild(btn);
    // held: waiting for a tap (less motion asked for, autoplay refused, paused by the visitor, or played to the end)
    let held = reduce || !hasIO;
    const render = () => {
      const stopped = video.paused && held;
      host.classList.toggle('is-stopped', stopped);
      btn.hidden = video.paused && !stopped; // about to play by itself: nothing to press
      btn.classList.toggle('vplay--corner', !stopped);
      btn.classList.toggle('is-pause', !stopped);
      $('span', btn).textContent = stopped ? 'Play' : 'Pause';
      btn.setAttribute('aria-label', `${stopped ? 'Play' : 'Pause'} ${name}`);
    };
    const start = () => {
      if (video.preload === 'none') video.preload = 'auto';
      const p = video.play();
      // refused (or broken): show the Play button. An AbortError only means a pause came first.
      if (p && p.catch) p.catch(err => { if (!err || err.name !== 'AbortError') { held = true; render(); } });
    };
    const play = () => { held = false; if (onTap) onTap(); start(); render(); };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (video.paused) play(); else { held = true; video.pause(); }
    });
    video.addEventListener('ended', () => { held = true; render(); });
    ['play', 'pause'].forEach(t => video.addEventListener(t, render));
    if (hasIO) new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!held) start(); }
      else if (!video.paused) { if (reduce) held = true; video.pause(); }
    }, { threshold: .35 }).observe(video);
    render();
    return { play, pause: () => { held = true; video.pause(); }, get stopped() { return video.paused && held; } };
  };
  window.tbPlayable = playable;

  // the hello reel (the Trocadéro, graduation day, a few snapshots): loops, and pauses when it's off screen.
  // Anyone who prefers less motion sees one still frame (the peace sign), with the reel a tap away.
  const helloVideo = $('#hello-video');
  if (helloVideo) {
    if (reduce) {
      helloVideo.removeAttribute('autoplay'); helloVideo.pause();
      if (helloVideo.dataset.end) helloVideo.poster = helloVideo.dataset.end;
      helloVideo.preload = 'none';
    }
    playable(helloVideo, { host: helloVideo.parentElement, name: 'the film' });
    if (!reduce) {
      // the handwritten caption follows the reel: the Trocadéro, graduation day, a few snapshots
      const cap = $('.postcard .cap-t');
      const chapters = cap && helloVideo.dataset.chapters ? JSON.parse(helloVideo.dataset.chapters) : null;
      if (chapters) {
        let shown = cap.textContent, timer = 0;
        helloVideo.addEventListener('timeupdate', () => {
          let label = chapters[0][1];
          for (const [start, text] of chapters) if (helloVideo.currentTime >= start) label = text;
          if (label === shown) return;
          shown = label; cap.classList.add('swap'); clearTimeout(timer);
          timer = setTimeout(() => { cap.textContent = label; cap.classList.remove('swap'); }, 250);
        });
      }
    }
  }
  // the graduation film in the scrapbook: plays muted while you can see it; a tap plays or pauses it.
  // Anyone who prefers less motion gets the still, with the film a tap away.
  const gradVideo = $('#grad-video');
  if (gradVideo) {
    const film = playable(gradVideo, { host: gradVideo.parentElement, name: 'the film' });
    gradVideo.addEventListener('click', () => { if (gradVideo.paused) film.play(); else film.pause(); });
  }

  /* ---------- things arrive as you reach them; siblings follow one another ----------
     With less motion asked for they only fade in, quickly: no movement, no scale, no blur (css: .reveal-soft). */
  if (hasIO) {
    const picks = '.sec-head, .rooms > .room, .letter, .xp-edit, .xp-cv, .web-head, .browser, .web-points > li, .bento > .card, .collage, .about-text > :not(.ways), .ways > li, .writing-grid > *, .faq details, .contact-title, .contact .mail, .cs-head, .cs-hero, .metrics > li, .chapter, .edit, .reel, .cs-cta, .cs-next, .scrap-head, .sp';
    const items = $$(picks).filter(el => !el.closest('.hello, .hero'));
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      e.target.classList.add('in');
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    items.forEach(el => {
      if (reduce) el.classList.add('reveal-soft');
      else {
        const sibs = [...el.parentElement.children].filter(c => items.includes(c));
        const i = sibs.indexOf(el);
        // only side-by-side siblings take turns; sections stacked one above the other arrive at once
        if (i > 0 && !el.matches('.chapter, .cs-cta, .cs-next')) el.style.setProperty('--d', `${Math.min(i * .08, .4)}s`);
        el.classList.add('reveal');
      }
      seen.observe(el);
    });
  }

  /* ---------- motion: a few calm moments, all skipped for anyone who prefers less ---------- */
  if (!reduce && hasIO) {
    // numbers count up the first time you see them
    const counters = $$('[data-count], .metrics b');
    const countIO = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      countIO.unobserve(e.target);
      const el = e.target, final = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null;
      if (!final) return;
      const m = final.nodeValue.match(/^(\D*)([\d,]+)(.*)$/s);
      if (!m) return;
      const [, pre, num, post] = m, target = parseInt(num.replace(/,/g, ''), 10), commas = num.includes(',');
      if (!(target > 1)) return;
      const dur = 1500, done = final.nodeValue;
      let t0 = 0, over = false;
      final.nodeValue = pre + '0' + post;
      const step = now => {
        if (over) return;
        if (!t0) t0 = now;
        const t = clamp((now - t0) / dur, 0, 1), v = Math.round(target * (1 - Math.pow(1 - t, 3)));
        final.nodeValue = pre + (commas ? v.toLocaleString('en-US') : String(v)) + post;
        if (t < 1) requestAnimationFrame(step);
      };
      // the hello's sticky notes land about 1.9s after the page opens, so count once they're down
      const wait = el.closest('.hero') ? Math.max(0, 1900 - performance.now()) : 0;
      setTimeout(() => requestAnimationFrame(step), wait);
      // if the browser holds back animation frames, the real number still shows
      setTimeout(() => { over = true; final.nodeValue = done; }, wait + dur + 400);
    }), { threshold: .6 });
    counters.forEach(el => countIO.observe(el));

    // the lessons drift past in one slow line
    $$('.marquee').forEach(mq => {
      const list = $('.mq', mq);
      if (!list) return;
      const copy = list.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      mq.appendChild(copy);
      mq.classList.add('is-moving');
    });

    // cards catch the light and tilt a touch under the pointer
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.card').forEach(card => {
        card.addEventListener('pointermove', e => {
          const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
          card.style.setProperty('--rx', `${((.5 - y) * 4).toFixed(2)}deg`);
          card.style.setProperty('--ry', `${((x - .5) * 5).toFixed(2)}deg`);
        });
        card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
      });
    }

    // the scrapbook's prints drift at slightly different speeds as you scroll past
    const board = $('.scrap-board');
    if (board) {
      let near = false, ticking = false;
      const drift = () => {
        ticking = false;
        const r = board.getBoundingClientRect();
        board.style.setProperty('--sy', ((r.top + r.height / 2 - innerHeight / 2) * -0.12).toFixed(1));
      };
      new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) drift(); }, { rootMargin: '200px 0px' }).observe(board);
      addEventListener('scroll', () => { if (near && !ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
    }

    // the postcard, stamp and notes sit at different depths and follow the pointer a little
    const hero = $('.hero');
    if (hero && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let raf = 0;
      hero.addEventListener('pointermove', e => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = hero.getBoundingClientRect();
          hero.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
          hero.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
        });
      });
      hero.addEventListener('pointerleave', () => { hero.style.setProperty('--px', '0'); hero.style.setProperty('--py', '0'); });
    }
  }

  /* ---------- reels: play muted in view, tap for sound ----------
     A reel that can't play by itself shows Play in place of "Tap for sound" (one button, never two), and plays with sound. */
  const frames = $$('.reel-frame');
  const setLabel = (frame, on) => {
    const b = $('.sound', frame);
    if (!b) return;
    b.textContent = on ? 'Sound on' : 'Tap for sound';
    b.setAttribute('aria-pressed', String(on));
  };
  const soundOn = (frame, video) => {
    frames.forEach(f => { const v = $('video', f); if (v && v !== video) { v.muted = true; setLabel(f, false); } });
    video.muted = false;
    setLabel(frame, true);
  };
  frames.forEach(frame => {
    const video = $('video', frame);
    if (!video) return;
    const reel = playable(video, { host: frame, name: 'the reel', onTap: () => soundOn(frame, video) });
    frame.addEventListener('click', () => {
      if (reel.stopped) { reel.play(); return; }
      const turnOn = video.muted;
      frames.forEach(f => { const v = $('video', f); if (v && v !== video) { v.muted = true; setLabel(f, false); } });
      video.muted = !turnOn;
      if (turnOn) video.play().catch(() => {});
      setLabel(frame, turnOn);
    });
  });

  /* ---------- compare the old site with the new one ---------- */
  $$('.wipe').forEach(wipe => {
    const input = $('input[type="range"]', wipe);
    if (!input) return;
    let touched = false;
    const set = v => wipe.style.setProperty('--cut', `${v}%`);
    input.addEventListener('input', () => { touched = true; set(input.value); });
    if (reduce || !hasIO) return;
    // version 2: the first time it is on screen, a cursor drags it all the way to "after", back to "before", and lets go
    const cursor = document.createElement('span');
    cursor.className = 'cursor'; cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2 L4 19 L8.6 14.8 L11.6 21.4 L14.4 20.2 L11.5 13.7 L17.6 13.4 Z" fill="#fff" stroke="#1B1815" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    wipe.appendChild(cursor);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const keys = [[0, 50], [.32, 88], [.68, 12], [1, 50]], dur = 3000;
      const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const at = t => { for (let k = 1; k < keys.length; k++) if (t <= keys[k][0]) { const [t0, v0] = keys[k - 1], [t1, v1] = keys[k]; return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0)); } return 50; };
      let t0 = 0;
      const frame = now => {
        if (touched) { wipe.classList.remove('demo'); return; }
        if (!t0) t0 = now;
        const t = clamp((now - t0) / dur, 0, 1), v = at(t);
        set(v.toFixed(1)); input.value = v;
        if (t < 1) requestAnimationFrame(frame); else setTimeout(() => wipe.classList.remove('demo'), 500);
      };
      setTimeout(() => { wipe.classList.add('demo'); requestAnimationFrame(frame); }, 400);
      // if animation frames are held back, end on the middle anyway
      setTimeout(() => { if (!touched) { set(50); input.value = 50; wipe.classList.remove('demo'); } }, dur + 1400);
    }, { threshold: .6 });
    io.observe(wipe);
  });

  /* ---------- Homepage / Reggenerate tabs ---------- */
  $$('[role="tablist"]').forEach(list => {
    const tabs = $$('[role="tab"]', list);
    const select = tab => tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        select(next);
        next.focus();
      });
    });
  });

  /* ---------- hand-drawn strokes draw themselves ---------- */
  if (!reduce && hasIO) {
    const strokes = $$('.draw');
    strokes.forEach(p => p.classList.add('wait'));
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      requestAnimationFrame(() => $$('.draw', e.target).forEach(p => p.classList.add('go')));
    }), { threshold: .4 });
    new Set(strokes.map(p => p.closest('svg'))).forEach(svg => svg && io.observe(svg));
  }

  /* ---------- copy the email address (works even with no email app set up) ---------- */
  $$('.copy[data-copy]').forEach(btn => {
    const label = btn.textContent;
    btn.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(btn.dataset.copy); ok = true; } catch (_) { ok = false; }
      btn.textContent = ok ? 'Copied' : 'Select it to copy';
      setTimeout(() => { btn.textContent = label; }, 2200);
    });
  });

  /* ---------- CV: print or save as PDF ---------- */
  const printBtn = $('#print-cv');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  /* ---------- newsletter sign-up ---------- */
  const form = $('#signup-form');
  if (form) {
    const status = $('.form-msg', form);
    const say = msg => { if (status) status.textContent = msg; };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      if (!name) { say('What should I call you?'); form.elements.name.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('That email doesn’t look right. Could you check it?'); form.elements.email.focus(); return; }
      // When the sign-up webhook is live, put its URL in data-endpoint on the form.
      const endpoint = form.dataset.endpoint;
      if (endpoint) {
        say('Signing you up…');
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, source: 'tanishabatra.com' }) });
          if (!r.ok) throw new Error(String(r.status));
          form.reset();
          say(`Thank you, ${name.split(' ')[0]}. The first issue arrives in January.`);
          return;
        } catch (_) { /* fall through to email */ }
      }
      const body = `Hi Tanisha,\n\nPlease add me to your Friday newsletter.\n\nName: ${name}\nEmail: ${email}\n`;
      location.href = `mailto:tanishaabatra@gmail.com?subject=${encodeURIComponent('Newsletter sign-up')}&body=${encodeURIComponent(body)}`;
      say('Almost done: send the email that just opened. No email app? Write to tanishaabatra@gmail.com.');
    });
  }
}
