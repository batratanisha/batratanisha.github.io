/* Tanisha Batra · version 3 motion (built on version 2), modelled on the looks in Tanisha's own reels.
   Plain JavaScript, no libraries. Numbers match the list in css/site.css (VERSION 2 block).
   Anyone who prefers less motion gets the still version of each piece. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 1 · the hello stage (version 3): Tanisha's year, one moment at a time ----------
     The moments live in index.html (one <img> or <video class="scene"> each), so adding a photo means adding one line there:
     data-cap is the caption, data-fx the cut into it, data-dur how long a photo stays, data-crop how much of each side the stage
     may trim before it shows the whole picture over a blur instead, and data-focus the point to keep. */
  const stage = $('.stage');
  if (stage) {
    const screen = $('.stage-screen', stage);
    const scenes = $$('.scene', stage);
    const capEl = $('.scene-cap', stage);
    const fill = $('.stage-fill', stage);
    const ctx = fill && fill.getContext ? fill.getContext('2d') : null;
    const story = $('.story', stage);
    const leak = $('.leak', stage);
    const isVid = el => el.tagName === 'VIDEO';
    const load = el => {
      if (!el) return;
      if (el.dataset.src && !el.getAttribute('src')) el.src = el.dataset.src;
      if (isVid(el) && el.preload === 'none') el.preload = 'auto';
    };
    let cur = 0, visible = true, busy = false, timer = 0, left = 0, started = 0, primed = false, stall = 0, lastT = -1;
    // held: the visitor paused the stage. blocked: the browser refused to play the clip that's showing, so it waits for a tap.
    let held = false, blocked = false;
    const rate = v => { if (v.dataset.rate) { v.defaultPlaybackRate = +v.dataset.rate; v.playbackRate = +v.dataset.rate; } };
    const words = el => { const d = document.createElement('div'); d.innerHTML = el.dataset.cap || ''; return d.textContent.trim(); };

    // one control for the stage: a small Pause (or Play) in the corner while the story runs,
    // or a big "Play the film" over a clip that can't play by itself (css: .vplay in site.css, .stage-ctl in story.css)
    const ctl = document.createElement('button');
    ctl.type = 'button'; ctl.className = 'vplay stage-ctl';
    ctl.innerHTML = '<i aria-hidden="true"></i><span></span>';
    ctl.hidden = true;
    stage.appendChild(ctl);
    const look = (big, pause, film = scenes[cur]) => {
      ctl.hidden = false;
      ctl.classList.toggle('vplay--corner', !big);
      ctl.classList.toggle('is-pause', !big && pause);
      $('span', ctl).textContent = big ? 'Play the film' : pause ? 'Pause' : 'Play';
      ctl.setAttribute('aria-label', big ? `Play the film${film && words(film) ? ` of ${words(film)}` : ''}` : pause ? `Pause the ${reduce ? 'film' : 'slideshow'}` : 'Play the slideshow');
    };

    scenes.forEach(el => {
      const [fx, fy] = (el.dataset.focus || '50% 50%').split(' ');
      el.style.setProperty('--fx', fx); el.style.setProperty('--fy', fy);
    });
    // cover the stage when the trim stays inside what the moment allows; otherwise show all of it over a blur of itself
    const fit = () => {
      const w = screen.clientWidth, h = screen.clientHeight;
      if (!w || !h) return;
      const sar = w / h;
      scenes.forEach(el => {
        const mar = +el.getAttribute('width') / +el.getAttribute('height');
        const [cx, cy] = (el.dataset.crop || '.12 .12').split(' ').map(Number);
        el.classList.toggle('is-fit', mar > sar ? 1 - sar / mar > cx : 1 - mar / sar > cy);
      });
      if (fill) { const fh = Math.max(16, Math.round(40 * h / w)); if (fill.height !== fh) { fill.width = 40; fill.height = fh; primed = false; } }
    };
    fit();
    addEventListener('resize', fit);

    // the soft fill behind: a tiny copy of what's showing, blurred by CSS, easing from one moment to the next
    const paint = () => {
      if (!ctx || !visible || document.hidden) return;
      const el = scenes[cur];
      const mw = isVid(el) ? el.videoWidth : el.naturalWidth, mh = isVid(el) ? el.videoHeight : el.naturalHeight;
      if (!mw || !mh || (isVid(el) && el.readyState < 2)) return;
      const W = fill.width, H = fill.height, k = Math.max(W / mw, H / mh);
      ctx.globalAlpha = primed ? .2 : 1;
      try { ctx.drawImage(el, (W - mw * k) / 2, (H - mh * k) / 2, mw * k, mh * k); primed = true; } catch (_) {}
    };

    // captions: the words rise in one by one (they come from the moments' own data-cap)
    const writeCap = html => {
      capEl.innerHTML = html;
      let i = 0;
      [...capEl.childNodes].forEach(node => {
        if (node.nodeType === 3) {
          const frag = document.createDocumentFragment();
          node.nodeValue.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++); w.textContent = part; frag.appendChild(w);
          });
          node.replaceWith(frag);
        } else {
          const w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++);
          node.replaceWith(w); w.appendChild(node);
        }
      });
      capEl.classList.remove('out', 'in'); void capEl.offsetWidth; capEl.classList.add('in');
    };
    const setCap = html => {
      if (!capEl) return;
      capEl.classList.add('out');
      setTimeout(() => writeCap(html), 380);
    };

    // story bars: one per moment; photos fill on a timer, clips follow the clip
    if (story) story.innerHTML = scenes.map(() => '<i><b></b></i>').join('');
    const bars = story ? $$('i', story) : [];
    const runBar = (n, ms) => {
      bars.forEach((b, i) => { b.classList.toggle('done', i < n); b.classList.remove('now', 'vid'); $('b', b).style.transform = ''; });
      const b = bars[n];
      if (!b) return;
      if (ms) { b.style.setProperty('--d', `${ms}ms`); void b.offsetWidth; b.classList.add('now'); } else b.classList.add('vid');
    };

    // a timer for the photos that waits while the stage is off screen
    const arm = ms => { clearTimeout(timer); timer = 0; left = ms; started = performance.now(); if (visible && !document.hidden && !held) timer = setTimeout(next, ms); };
    const hold = () => { if (timer) { clearTimeout(timer); timer = 0; left = Math.max(0, left - (performance.now() - started)); } };
    const resume = () => { if (!timer && left > 0 && !isVid(scenes[cur])) { started = performance.now(); timer = setTimeout(next, left); } };

    // play the clip that's showing; if the browser refuses, stay on it with "Play the film" rather than skip past it
    const playScene = el => {
      if (!visible || document.hidden || held || blocked) return;
      const p = el.play();
      if (p && p.catch) p.catch(err => { if (err && err.name === 'NotAllowedError' && el === scenes[cur]) { blocked = true; sync(); } });
    };
    function sync() {
      stage.classList.toggle('paused', !visible || document.hidden || held || blocked);
      if (blocked) look(true); else look(false, !held);
    }

    const ready = (el, ms) => new Promise(res => {
      const ok = () => (isVid(el) ? el.readyState >= 2 : el.complete && el.naturalWidth > 0);
      if (ok()) { res(true); return; }
      const ev = isVid(el) ? 'loadeddata' : 'load';
      const done = v => { clearTimeout(t); el.removeEventListener(ev, yes); el.removeEventListener('error', no); res(v); };
      const yes = () => done(true), no = () => done(false);
      const t = setTimeout(() => done(true), ms);
      el.addEventListener(ev, yes); el.addEventListener('error', no);
    });

    // the cuts
    const tidy = el => { el.getAnimations().forEach(a => { try { a.cancel(); } catch (_) {} }); el.classList.remove('iris'); el.style.clipPath = ''; };
    const cut = (fx, a, b) => {
      const o = { fill: 'both' };
      if (fx === 'cut') return 0; // Minimal Pro: hard cuts only, the next moment is simply there
      if (fx === 'iris') { // Starter spotlight: a soft circle opens from where Tanisha stands
        const [x, y] = (b.dataset.at || '50% 55%').split(' ');
        b.style.setProperty('--ix', x); b.style.setProperty('--iy', y); b.classList.add('iris');
        b.animate([{ '--r': '0%' }, { '--r': '170%' }], { ...o, duration: 1500, easing: 'cubic-bezier(.6, 0, .2, 1)' });
        a.animate([{ filter: 'brightness(1)', opacity: 1 }, { filter: 'brightness(.6)', opacity: 1, offset: .55 }, { filter: 'brightness(.45)', opacity: 0 }], { ...o, duration: 1500, easing: 'ease-in' });
        return 1500;
      }
      if (fx === 'whip') { // Starter swipe: a fast pan with motion blur
        a.animate([{ transform: 'none', filter: 'blur(0)', opacity: 1 }, { transform: 'translateX(-30%)', filter: 'blur(20px)', opacity: 0 }], { ...o, duration: 520, easing: 'cubic-bezier(.55, 0, .85, .25)' });
        b.animate([{ transform: 'translateX(34%)', filter: 'blur(20px)', opacity: 0 }, { transform: 'none', filter: 'blur(0)', opacity: 1 }], { ...o, duration: 760, delay: 140, easing: 'cubic-bezier(.12, .85, .25, 1)' });
        return 900;
      }
      if (fx === 'slice') { // Slice: the next picture drops in as strips, alternate ones from below
        const w = b.clientWidth, h = b.clientHeight, N = 6, D = 1050, S = 75, t0 = performance.now();
        b.style.clipPath = "path('M0 0Z')";
        a.animate([{ transform: 'none', filter: 'brightness(1)', opacity: 1 }, { transform: 'translateY(-2%)', filter: 'brightness(.6)', opacity: 1, offset: .5 }, { transform: 'translateY(-3%)', filter: 'brightness(.5)', opacity: 0 }], { ...o, duration: D, easing: 'ease-in' });
        const step = now => {
          const t = now - t0;
          let d = '';
          for (let i = 0; i < N; i++) {
            const p = clamp((t - i * S) / (D - (N - 1) * S), 0, 1), e = 1 - Math.pow(1 - p, 3), hh = e * h;
            const x0 = Math.floor(i * w / N), x1 = Math.ceil((i + 1) * w / N) + 1, y0 = i % 2 ? h - hh : 0;
            d += `M${x0} ${y0.toFixed(1)}H${x1}V${(y0 + hh).toFixed(1)}H${x0}Z`;
          }
          b.style.clipPath = `path('${d}')`;
          if (t < D + 20) requestAnimationFrame(step); else b.style.clipPath = '';
        };
        requestAnimationFrame(step);
        return D + 40;
      }
      if (fx === 'flash') { // Starter reel frame: blur out, a white flash, blur in
        a.animate([{ filter: 'blur(0)', opacity: 1 }, { filter: 'blur(24px)', opacity: 0 }], { ...o, duration: 650, easing: 'ease-in' });
        b.animate([{ filter: 'blur(24px)', opacity: 0 }, { filter: 'blur(0)', opacity: 1 }], { ...o, duration: 900, delay: 160, easing: 'cubic-bezier(.16, 1, .3, 1)' });
        screen.classList.remove('flashing'); void screen.offsetWidth; screen.classList.add('flashing');
        return 1080;
      }
      if (fx === 'leak') { // a warm light leak washes across
        a.animate([{ opacity: 1 }, { opacity: 0 }], { ...o, duration: 1200, easing: 'ease-in-out' });
        b.animate([{ opacity: 0, filter: 'brightness(1.4) saturate(1.15)' }, { opacity: 1, filter: 'none' }], { ...o, duration: 1500, easing: 'ease-out' });
        if (leak) { leak.classList.remove('on'); void leak.offsetWidth; leak.classList.add('on'); }
        return 1500;
      }
      if (fx === 'dip') { // a slow dip through dark
        a.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'brightness(.25) blur(6px)' }], { ...o, duration: 800, easing: 'ease-in' });
        b.animate([{ opacity: 0, filter: 'blur(16px) brightness(.6)' }, { opacity: 1, filter: 'none' }], { ...o, duration: 1300, delay: 650, easing: 'cubic-bezier(.16, 1, .3, 1)' });
        return 1950;
      }
      // focus: one picture drifts out of focus as the next comes into it
      a.animate([{ filter: 'blur(0)', opacity: 1 }, { filter: 'blur(16px)', opacity: 0 }], { ...o, duration: 1200, easing: 'ease-in-out' });
      b.animate([{ filter: 'blur(16px)', opacity: 0 }, { filter: 'blur(0)', opacity: 1 }], { ...o, duration: 1450, easing: 'cubic-bezier(.3, 0, .2, 1)' });
      return 1450;
    };

    const go = n => {
      if (busy) return;
      let k = n % scenes.length, tries = 0;
      while (scenes[k].dataset.bad && tries++ < scenes.length) k = (k + 1) % scenes.length;
      const a = scenes[cur], b = scenes[k];
      if (a === b) return;
      busy = true;
      load(b);
      ready(b, 2500).then(okay => {
        if (!okay) { b.dataset.bad = '1'; busy = false; go(k + 1); return; }
        cur = k;
        blocked = false; sync();
        tidy(b);
        const dur = isVid(b) ? 0 : (+b.dataset.dur || 4000);
        if (!isVid(b)) b.style.setProperty('--dur', `${dur + 2400}ms`);
        a.classList.remove('is-on'); a.classList.add('is-out');
        b.classList.add('is-on');
        if (isVid(b)) { try { b.currentTime = 0; } catch (_) {} rate(b); playScene(b); }
        stall = 0; lastT = -1;
        const t = cut(b.dataset.fx, a, b);
        setTimeout(() => { a.classList.remove('is-out'); if (isVid(a)) a.pause(); tidy(a); busy = false; }, t + 40);
        setCap(b.dataset.cap || '');
        runBar(k, dur);
        if (!isVid(b)) arm(dur); else { clearTimeout(timer); timer = 0; left = 0; }
        load(scenes[(k + 1) % scenes.length]);
      });
    };
    function next() { timer = 0; left = 0; go(cur + 1); }

    if (reduce) {
      // one still moment, no cycling: Tanisha at EDHEC
      const pick = scenes.find(s => s.hasAttribute('data-still')) || scenes[0];
      scenes.forEach(s => {
        s.classList.toggle('is-on', s === pick);
        if (isVid(s)) { s.removeAttribute('autoplay'); s.removeAttribute('loop'); s.pause(); s.preload = 'none'; }
      });
      cur = scenes.indexOf(pick);
      load(pick);
      if (capEl) capEl.innerHTML = pick.dataset.cap || '';
      ready(pick, 4000).then(() => { primed = false; paint(); });
      // the graduation film stays a tap away: "Play the film" shows it in place of the still, and it plays once through
      const film = scenes.find(isVid);
      if (film) {
        const show = el => {
          scenes.forEach(s => s.classList.toggle('is-on', s === el));
          cur = scenes.indexOf(el);
          if (capEl) capEl.innerHTML = el.dataset.cap || '';
          primed = false; paint();
        };
        const render = () => { if (film.paused) look(true, false, film); else look(false, true); };
        ['play', 'pause'].forEach(t => film.addEventListener(t, render));
        film.addEventListener('ended', () => { show(pick); render(); });
        film.addEventListener('loadeddata', () => { if (scenes[cur] === film) { primed = false; paint(); } });
        ctl.addEventListener('click', () => {
          if (!film.paused) { film.pause(); return; }
          if (scenes[cur] !== film) { try { film.currentTime = 0; } catch (_) {} show(film); }
          film.preload = 'auto';
          const p = film.play();
          if (p && p.catch) p.catch(err => { if (err && err.name !== 'AbortError') { show(pick); render(); } });
        });
        if (hasIO) new IntersectionObserver(([e]) => { if (!e.isIntersecting && !film.paused) film.pause(); }, { threshold: .15 }).observe(stage);
        render();
      }
    } else if (scenes.length > 1) {
      const first = scenes[0];
      first.removeAttribute('loop');
      scenes.forEach((s, i) => {
        if (isVid(s)) s.addEventListener('ended', () => { if (i !== cur) return; if (!busy) go(i + 1); else setTimeout(() => { if (i === cur) go(i + 1); }, 700); });
        s.addEventListener('error', () => { s.dataset.bad = '1'; if (i === cur && !busy) go(i + 1); });
      });
      runBar(0, isVid(first) ? 0 : (+first.dataset.dur || 4000));
      if (!isVid(first)) arm(+first.dataset.dur || 4000);
      if (capEl) writeCap(first.dataset.cap || capEl.innerHTML);
      // warm up the second moment once the first is showing
      const warm = () => load(scenes[1]);
      if (isVid(first)) first.addEventListener('playing', warm, { once: true }); else warm();
      if (isVid(first)) { rate(first); if (first.paused) playScene(first); }

      const onShow = () => {
        sync();
        const el = scenes[cur];
        if (visible && !document.hidden && !held && !blocked) { if (isVid(el)) playScene(el); else resume(); }
        else { if (isVid(el)) el.pause(); else hold(); }
      };
      // the stage's own control: Pause and Play the story, or, on a clip the browser wouldn't start, play it from this tap
      ctl.addEventListener('click', () => {
        const el = scenes[cur];
        if (blocked) {
          blocked = false; held = false; stall = 0; lastT = -1;
          if (isVid(el)) {
            const p = el.play();
            if (p && p.catch) p.catch(err => { if (err && err.name === 'NotAllowedError' && el === scenes[cur]) { blocked = true; sync(); } });
          }
          sync();
          return;
        }
        held = !held;
        onShow();
      });
      sync();
      if (hasIO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; onShow(); }, { threshold: .15 }).observe(stage);
      document.addEventListener('visibilitychange', onShow);
      // the fill and the clip bars keep step with what's showing
      setInterval(() => {
        paint();
        const el = scenes[cur], b = bars[cur];
        if (b && isVid(el) && el.duration) $('b', b).style.transform = `scaleX(${clamp(el.currentTime / el.duration, 0, 1).toFixed(3)})`;
        // a clip that stalls mid-download shows its poster for a few seconds, then the story moves on;
        // one that never started (autoplay refused) waits on its poster with "Play the film" instead
        if (isVid(el) && visible && !document.hidden && !busy && !held && !blocked) {
          if (el.currentTime !== lastT) { lastT = el.currentTime; stall = 0; }
          else if ((stall += 120) >= 4200) { stall = 0; if (el.paused) { blocked = true; sync(); } else go(cur + 1); }
        } else stall = 0;
      }, 120);
    }
    if (!reduce) addEventListener('load', paint);

    // the print turns over to show another photo
    const prints = $$('.print[data-imgs]', stage);
    setTimeout(() => $$('.print', stage).forEach(p => p.classList.add('landed')), 2600);
    if (!reduce) {
      prints.forEach((p, k) => {
        const list = p.dataset.imgs.split('|');
        list.forEach(src => { const im = new Image(); im.src = src; });
        let n = 0;
        const img = $('img', p);
        setInterval(() => {
          if (document.hidden || !visible || held || blocked) return;
          n = (n + 1) % list.length;
          p.classList.remove('swap'); void p.offsetWidth; p.classList.add('swap');
          setTimeout(() => { img.src = list[n]; }, 400);
        }, 5200 + k * 900);
      });
    }

    // as you scroll on, the print drifts down a little
    if (!reduce) {
      const hero = $('.hero');
      let ticking = false;
      const onScroll = () => {
        ticking = false;
        hero.style.setProperty('--hs', clamp(scrollY / (innerHeight * .9), 0, 1).toFixed(3));
      };
      addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    }
  }

  if (reduce || !hasIO) return;

  /* ---------- 2 · chapter numbers on the section labels, and headings that arrive word by word ---------- */
  let chapter = 0;
  $$('main > section .label').forEach(label => {
    if (label.closest('.hero') || label.closest('.signup') || label.closest('.mini')) return;
    if (!label.closest('.sec-head, .web-head, .scrap-head, .contact-in, .insights, .about-text')) return;
    chapter += 1;
    const tag = document.createElement('span');
    tag.className = 'chap'; tag.setAttribute('aria-hidden', 'true');
    tag.textContent = String(chapter).padStart(2, '0');
    label.prepend(tag);
  });
  const splitWords = el => {
    let i = 0;
    [...el.childNodes].forEach(node => {
      if (node.nodeType === 3) {
        const parts = node.nodeValue.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++); w.textContent = part;
          frag.appendChild(w);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1) {
        const w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--i', i++);
        node.replaceWith(w); w.appendChild(node);
      }
    });
  };
  $$('main .h2, main .contact-title').forEach(h => { if (!h.closest('.hero')) splitWords(h); });

  /* ---------- 4 · a giant word slams in behind a few sections ---------- */
  $$('section[data-word]').forEach(sec => {
    const word = document.createElement('span');
    word.className = 'bigword'; word.setAttribute('aria-hidden', 'true');
    word.textContent = sec.dataset.word;
    sec.prepend(word);
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); word.classList.add('slam'); }, { threshold: .15 });
    io.observe(sec);
  });

  /* ---------- 7 · the lessons lean and speed up with your scroll ---------- */
  const mq = $('.marquee');
  if (mq) {
    let last = scrollY, vel = 0, raf = 0;
    const settle = () => {
      vel *= .9;
      mq.style.setProperty('--skew', `${clamp(-vel * .25, -8, 8).toFixed(2)}deg`);
      mq.getAnimations({ subtree: true }).forEach(a => { a.playbackRate = 1 + clamp(Math.abs(vel) * .12, 0, 5); });
      raf = Math.abs(vel) > .05 ? requestAnimationFrame(settle) : 0;
    };
    addEventListener('scroll', () => {
      vel = clamp(scrollY - last, -60, 60); last = scrollY;
      if (!raf) raf = requestAnimationFrame(settle);
    }, { passive: true });
  }

  /* ---------- 11 · the timeline under the nav ---------- */
  const bar = document.createElement('div');
  bar.className = 'playhead'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<i></i>';
  document.body.appendChild(bar);
  const ticks = () => {
    $$('b', bar).forEach(b => b.remove());
    const total = document.documentElement.scrollHeight - innerHeight;
    if (total <= 0) return;
    $$('main > section').forEach(sec => {
      const b = document.createElement('b');
      b.style.left = `${clamp(sec.offsetTop / total, 0, 1) * 100}%`;
      bar.appendChild(b);
    });
  };
  let pTick = false;
  const progress = () => {
    pTick = false;
    const total = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', total > 0 ? clamp(scrollY / total, 0, 1).toFixed(4) : 0);
  };
  addEventListener('scroll', () => { if (!pTick) { pTick = true; requestAnimationFrame(progress); } }, { passive: true });
  addEventListener('resize', () => { ticks(); progress(); });
  addEventListener('load', () => { ticks(); progress(); });
  ticks(); progress();

  /* ---------- 12 · a small label follows the pointer over things you can open or play ---------- */
  if (fine) {
    const chip = document.createElement('div');
    chip.className = 'cursor-chip'; chip.setAttribute('aria-hidden', 'true');
    document.body.appendChild(chip);
    const targets = [['.bento > .card', () => 'Open the story'], ['#grad-video', v => (v.paused ? 'Play' : 'Pause')], ['.reel-frame', el => (el.classList.contains('is-stopped') ? 'Play' : 'Tap for sound')], ['.browser .wipe', () => 'Drag']];
    let over = null;
    addEventListener('pointermove', e => {
      chip.style.translate = `${e.clientX + 16}px ${e.clientY + 18}px`;
      let hit = null, text = '';
      for (const [sel, label] of targets) {
        const el = e.target.closest && e.target.closest(sel);
        if (el) { hit = el; text = label(el); break; }
      }
      if (hit !== over || (hit && chip.textContent !== text)) { over = hit; chip.textContent = text; }
      chip.classList.toggle('on', !!hit);
    }, { passive: true });
    document.addEventListener('pointerleave', () => chip.classList.remove('on'));
    addEventListener('scroll', () => chip.classList.remove('on'), { passive: true });
  }
})();
