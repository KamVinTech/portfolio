/* Two project demos. Plain DOM, no dependencies. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  /* ContextGate: output recorded from the engine (commit 097da45), not computed here */
  const RECORDED = [
  {
    "label": "Bug fix",
    "text": "Hey there, please basically fix the `get_user()` function. In order to keep it safe, do not use recursion. Thank you so much in advance!",
    "keep": [
      "`get_user()`",
      "do not use recursion"
    ],
    "strict": "Basically fix the `get_user()` function. To keep it safe, do not use recursion. Thank you so much in advance!",
    "balanced": "Fix the `get_user()` function. To keep it safe, do not use recursion. Thank you so much in advance!"
  },
  {
    "label": "API debugging",
    "text": "Kindly check why https://example.com/api/v2/orders actually returns 500 after 2026-11-30. Due to the fact that clients depend on it, do not change the database schema.",
    "keep": [
      "https://example.com/api/v2/orders",
      "do not change the database schema"
    ],
    "strict": "Kindly check why https://example.com/api/v2/orders actually returns 500 after 2026-11-30. Because clients depend on it, do not change the database schema.",
    "balanced": "Kindly check why https://example.com/api/v2/orders returns 500 after 2026-11-30. Because clients depend on it, do not change the database schema."
  },
  {
    "label": "Test writing",
    "text": "Please write a Selenium test for the login page. It is important to note that it must never use Thread.sleep, and should basically wait at most 10 seconds for the \"Sign in\" button.",
    "keep": [
      "not",
      "never use Thread.sleep",
      "\"Sign in\""
    ],
    "strict": "Write a Selenium test for the login page. It is important to note that it must never use Thread.sleep, and should basically wait at most 10 seconds for the \"Sign in\" button.",
    "balanced": "Write a Selenium test for the login page. It is important to note that it must never use Thread.sleep, and should wait at most 10 seconds for the \"Sign in\" button."
  }
];
  let sample = 0, profile = 'balanced';

  /* character-level diff: the gate mostly deletes, sometimes rewrites */
  function diff(a, b) {
    const A = a.match(/\S+|\s+/g), B = b.match(/\S+|\s+/g);
    const L = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
    for (let i = A.length - 1; i >= 0; i--)
      for (let j = B.length - 1; j >= 0; j--)
        L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = [];
    let i = 0, j = 0;
    while (i < A.length || j < B.length) {
      if (i < A.length && j < B.length && A[i] === B[j]) { ops.push(['same', A[i++]]); j++; }
      else if (i < A.length && (j >= B.length || L[i + 1][j] >= L[i][j + 1])) ops.push(['del', A[i++]]);
      else ops.push(['add', B[j++]]);
    }
    return ops;
  }

  /* every token starts in the prompt, then flies to "sent" or gets caught */
  const ease = 'cubic-bezier(.55,-.1,.3,1.15)';
  function renderGate(fly) {
    const r = RECORDED[sample], out = r[profile];
    const inBox = $('#beamIn'), outBox = $('#beamOut'), bin = $('#beamBin');
    [inBox, outBox, bin].forEach(b => { b.textContent = ''; });
    const spans = r.keep.map(k => [r.text.indexOf(k), r.text.indexOf(k) + k.length]).filter(x => x[0] >= 0);
    const flights = [];
    let at = 0;
    diff(r.text, out).forEach(([kind, t]) => {
      const from = at;
      if (kind !== 'add') at += t.length;
      if (!t.trim()) return;
      const safe = kind !== 'add' && spans.some(([a, b]) => from < b && from + t.length > a);
      const chip = () => make('span', safe ? 'w safe' : 'w', t);
      let source = null;
      if (kind !== 'add') { source = chip(); inBox.append(source, ' '); }
      const target = chip();
      if (kind === 'add') target.classList.add('new');
      (kind === 'del' ? bin : outBox).append(target, ' ');
      flights.push([source, target, kind]);
    });
    const saved = Math.round((1 - out.length / r.text.length) * 100);
    $('#gateStat').textContent = `${r.text.length} → ${out.length} characters (−${saved}% on this sample) · ${r.keep.length} protected spans intact`;
    $$('[data-sample]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sample === sample));
    $$('[data-profile]').forEach(b => b.setAttribute('aria-pressed', b.dataset.profile === profile));
    if (!fly || calm) return;
    flights.forEach(([source, target, kind], n) => {
      const b = target.getBoundingClientRect();
      const a = source ? source.getBoundingClientRect() : { left: b.left, top: b.top - 120 };
      target.animate(
        [{ translate: `${a.left - b.left}px ${a.top - b.top}px`, opacity: source ? 1 : 0 },
         { translate: '0 0', opacity: 1, rotate: kind === 'del' ? `${(n % 5 - 2) * 4}deg` : '0deg' }],
        { duration: 900, delay: n * 45, easing: ease, fill: 'backwards' });
    });
  }
  $$('[data-sample]').forEach(b => b.addEventListener('click', () => { sample = +b.dataset.sample; renderGate(true); }));
  $$('[data-profile]').forEach(b => b.addEventListener('click', () => { profile = b.dataset.profile; renderGate(true); }));
  $('#fire').addEventListener('click', () => renderGate(true));
  renderGate(false);

  /* NexusAI: the ranking order, confidence values and 0.8 threshold from LocatorHealer.ts */
  const SCORES = [.95, .90, .85, .70];
  const ORIGINAL = '<button id="login-btn" data-testid="login-button">';
  const SCENARIOS = {
    testid: { win: 0, ui: 'Sign in', two: false, dom: '<button id="sign-in" data-testid="login-button">', note: 'The id changed but data-testid survived.', locator: "getByTestId('login-button')" },
    text: { win: 2, ui: 'Sign in', two: true, dom: '<button id="sign-in">  + a second button', note: 'No test id, and two buttons make the role ambiguous.', locator: "getByText('Sign in')" },
    css: { win: 3, ui: 'Continue', two: true, dom: '<button id="login-btn-v2">', note: 'New label. Only part of the old id survived.', locator: `locator('[id*="login-btn"]')` },
  };
  /* where the reticle looks on each failed attempt, as fractions of the mock page */
  const PROBES = [[.3, .3], [.72, .48], [.28, .62]];
  let timers = [];
  function heal(key) {
    const s = SCENARIOS[key], page = $('.page'), eye = $('.reticle'), btn = $('#mockBtn');
    const rows = $$('#ladder li:not(.line)'), log = $('#healLog');
    timers.forEach(clearTimeout); timers = [];
    $$('[data-break]').forEach(b => b.setAttribute('aria-pressed', b.dataset.break === key));
    rows.forEach(r => { r.className = ''; });
    $('#domOld').textContent = `- ${ORIGINAL}`;
    $('#domNew').textContent = `+ ${s.dom}`;
    $('#cancelBtn').hidden = !s.two;
    btn.textContent = s.ui;
    btn.className = 'broken';
    eye.className = 'reticle';
    const steps = [() => { log.textContent = `click('#login-btn') failed. ${s.note}`; }];
    for (let n = 0; n <= s.win; n++) {
      steps.push(() => {
        const hit = n === s.win;
        rows[n].className = hit ? 'pass' : 'fail';
        const p = page.getBoundingClientRect(), t = btn.getBoundingClientRect();
        eye.style.left = hit ? `${t.left - p.left + t.width / 2}px` : `${PROBES[n][0] * 100}%`;
        eye.style.top = hit ? `${t.top - p.top + t.height / 2}px` : `${PROBES[n][1] * 100}%`;
        eye.classList.toggle('lock', hit);
      });
    }
    steps.push(() => {
      const score = SCORES[s.win];
      btn.className = 'healed';
      log.textContent = `Healed with ${s.locator}. ` + (score >= .8
        ? `Confidence ${score.toFixed(2)} meets the 0.80 threshold, so the page object is updated.`
        : `Confidence ${score.toFixed(2)} is below 0.80, so the run continues but the page object is left alone.`);
    });
    steps.forEach((fn, n) => calm ? fn() : timers.push(setTimeout(fn, n * 700)));
  }
  $$('[data-break]').forEach(b => b.addEventListener('click', () => heal(b.dataset.break)));

  /* each demo plays itself the first time it scrolls into view */
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    if (e.target.closest('#contextgate')) renderGate(true);
    else heal('testid');
  }), { threshold: .25 });
  $$('.stage .rig').forEach(el => seen.observe(el));
})();
