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
    const y = el.getBoundingClientRect().top + scrollY;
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

  /* dot field: the pointer behaves like a mass, pulling space toward it */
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
        ctx.fillRect(x - (dx / d) * push * 22, y - (dy / d) * push * 22 + wave * 4, 1.6 + push * 2, 1.6 + push * 2);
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
  $$('.spot').forEach(card => card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--x', `${e.clientX - r.left}px`);
    card.style.setProperty('--y', `${e.clientY - r.top}px`);
  }));

  /* toolbox: filtering dims tiles so the page height, and the loop, never shift */
  const tiles = $$('.tile');
  $$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
    $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
    tiles.forEach(t => t.classList.toggle('dim', btn.dataset.filter !== 'all' && t.dataset.cat !== btn.dataset.filter));
  }));
  const inspect = tile => {
    tiles.forEach(t => t.setAttribute('aria-pressed', t === tile));
    $('.inspector span').textContent = `${tile.querySelector('span').textContent}: ${tile.dataset.note}`;
  };
  tiles.forEach(t => {
    t.addEventListener('click', () => inspect(t));
    t.addEventListener('focus', () => inspect(t));
    if (fine) t.addEventListener('pointerenter', () => inspect(t));
  });

  /* copy buttons, and the current version from PyPI */
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    navigator.clipboard?.writeText(document.getElementById(b.dataset.copy).textContent)
      .then(() => { b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); });
  }));
  fetch('https://pypi.org/pypi/contextgate-core/json')
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (d) $('#pypiVersion').textContent = `v${d.info.version}`; })
    .catch(() => {});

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

  const replay = trigger => ({ trigger, start: 'top 85%', toggleActions: 'play none none reverse' });

  /* hero intro runs once, on the real hero only, and ends identical to the copy */
  gsap.from('#home .line', { yPercent: 40, opacity: 0, rotate: 2, duration: 1.1, stagger: .12, ease: 'power4.out' });

  const words = ['self-healing Playwright locators', 'MCP tool orchestration', 'deterministic LLM context gates', 'BM25 + MMR context pruning', 'thread-safe parallel test runs', 'CI/CD quality gates'];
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
    gsap.from('.tile', { y: 50, opacity: 0, duration: .5, stagger: .03, clearProps: 'transform,opacity', scrollTrigger: replay('.tiles') });
    gsap.from('.flow li', { x: -30, opacity: 0, stagger: .18, scrollTrigger: replay('.flow') });
    $$('.demo').forEach(el => gsap.from(el, { y: 60, opacity: 0, duration: .8, scrollTrigger: replay(el) }));
    $$('.facts').forEach(el => gsap.from(el.children, { y: 50, opacity: 0, stagger: .12, scrollTrigger: replay(el) }));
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
