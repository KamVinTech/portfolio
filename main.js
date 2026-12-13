(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const animate = !calm && !!(window.gsap && window.ScrollTrigger && window.SplitText);
  const endless = animate && !!window.Lenis && store.get('endless') !== 'off';
  let lenis;

  /* theme */
  root.dataset.theme = store.get('theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  function toggleTheme() {
    const apply = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      store.set('theme', root.dataset.theme);
    };
    document.startViewTransition && !calm ? document.startViewTransition(apply) : apply();
  }
  $('#theme').onclick = toggleTheme;

  /* seamless marquees: each half must be wider than the screen */
  $$('.marquee div').forEach(d => {
    const half = d.textContent.repeat(3);
    d.textContent = half;
    d.dataset.copy = half;
  });

  /* loop: a copy of the hero sits after the last section, so end === start */
  if (endless) {
    const copy = $('#home').cloneNode(true);
    copy.removeAttribute('id');
    copy.removeAttribute('data-stage');
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    $('#loop').append(copy);
  }

  /* navigation + command palette */
  function jump(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const box = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
    const y = box.getBoundingClientRect().top + scrollY;
    lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
  }
  $$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); jump(a.dataset.jump); }));

  const palette = $('#palette');
  const openPalette = () => { if (!palette.open) { palette.returnValue = ''; lenis?.stop(); palette.showModal(); } };
  $('#openPalette').onclick = openPalette;
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  });
  $('#endlessBtn').textContent = `Turn infinite scroll ${store.get('endless') === 'off' ? 'on' : 'off'}`;
  palette.addEventListener('close', () => {
    lenis?.start();
    const v = palette.returnValue;
    if (v === 'theme') toggleTheme();
    else if (v === 'endless') { store.set('endless', store.get('endless') === 'off' ? 'on' : 'off'); location.reload(); }
    else if (v) jump(v);
  });

  /* dot field that bends around the pointer */
  const canvas = $('#field');
  const ctx = canvas.getContext('2d');
  const mouse = { x: -999, y: -999 };
  let w, h;
  function size() {
    const dpr = Math.min(devicePixelRatio, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (calm) draw(0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(root).getPropertyValue('--accent');
    const gap = w < 700 ? 34 : 42;
    for (let x = gap / 2; x < w; x += gap) {
      for (let y = gap / 2; y < h; y += gap) {
        const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 1 - d / 160);
        const wave = Math.sin(x * .011 + y * .014 + t * .0009);
        ctx.globalAlpha = .12 + push * .7 + wave * .06;
        ctx.fillRect(x + (dx / d) * push * 26, y + (dy / d) * push * 26 + wave * 4, 1.6 + push * 2, 1.6 + push * 2);
      }
    }
    if (!calm) requestAnimationFrame(draw);
  }
  addEventListener('resize', size);
  size();
  if (!calm) requestAnimationFrame(draw);

  const cursor = $('.cursor');
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (!fine || calm) return;
    cursor.style.opacity = 1;
    cursor.style.translate = `${e.clientX}px ${e.clientY}px`;
    cursor.classList.toggle('big', !!e.target.closest('a, button'));
  });

  /* card spotlight */
  $$('.card').forEach(card => card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--x', `${e.clientX - r.left}px`);
    card.style.setProperty('--y', `${e.clientY - r.top}px`);
  }));

  /* HUD */
  let run = 1, last = 0;
  function progress() {
    const max = root.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    if (endless && last > .85 && p < .15) $('#runNo').textContent = String(++run).padStart(3, '0');
    last = p;
    $('#bar').style.transform = `scaleX(${p})`;
    const current = $$('[data-stage]').filter(s => s.getBoundingClientRect().top < innerHeight / 2).pop();
    $('#stage').textContent = current?.dataset.stage || 'setup';
  }
  addEventListener('scroll', progress, { passive: true });
  progress();

  if (!animate) return;

  /* motion */
  gsap.registerPlugin(ScrollTrigger, SplitText);

  if (window.Lenis) {
    lenis = new Lenis({ infinite: endless, syncTouch: endless, lerp: .1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.addEventListener('refresh', () => lenis.resize());
  }

  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    root.classList.add('horizontal');
    const track = $('.track');
    const distance = () => Math.max(0, track.scrollWidth - track.parentElement.clientWidth + 2 * parseFloat(getComputedStyle($('.work')).paddingLeft));
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: { trigger: '.work', start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: true, invalidateOnRefresh: true, refreshPriority: 1 },
    });
    /* keyboard users: bring a focused card into view */
    const onFocus = e => {
      const card = e.target.closest('.project');
      if (!card || !card.matches(':focus-visible')) return;
      const st = tween.scrollTrigger;
      const y = st.start + Math.min(distance(), card.offsetLeft - track.offsetLeft);
      lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
    };
    track.addEventListener('focusin', onFocus);
    return () => { root.classList.remove('horizontal'); track.removeEventListener('focusin', onFocus); };
  });

  const replay = trigger => ({ trigger, start: 'top 85%', toggleActions: 'play none none reverse' });

  /* hero intro runs once, on the real hero only, and ends identical to the copy */
  gsap.from('#home .line', { yPercent: 40, opacity: 0, rotate: 2, duration: 1.1, stagger: .12, ease: 'power4.out' });

  const words = ['test frameworks', 'CI pipelines', 'NLP tooling', 'developer tools'];
  let i = 0;
  setInterval(() => {
    i = (i + 1) % words.length;
    gsap.to('.swap', { opacity: 0, y: -8, duration: .25, onComplete: () => {
      $$('.swap').forEach(s => { s.textContent = words[i]; });
      gsap.fromTo('.swap', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .25 });
    } });
  }, 2600);

  document.fonts.ready.then(() => {
    const split = new SplitText('.statement', { type: 'words' });
    gsap.from(split.words, { opacity: .12, stagger: .1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top 80%', end: 'bottom 45%', scrub: true } });
    $$('h2').forEach(el => gsap.from(el, { y: 70, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: replay(el) }));
    $$('.card').forEach((el, n) => gsap.from(el, { y: 60, opacity: 0, scale: .96, duration: .7, delay: (n % 2) * .1, scrollTrigger: replay(el) }));
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });

  if (fine) $$('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * .25, y: (e.clientY - r.top - r.height / 2) * .4, duration: .3 });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1, .4)' }));
  });
})();
