/* Two project demos. Plain DOM, no dependencies. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  /* ContextGate: output recorded from the engine (commit 558f5e5), not computed here */
  const RECORDED = [
  {
    "label": "Bug fix",
    "text": "Hey there, please basically fix the `get_user()` function. In order to keep it safe, do not use recursion. Thank you so much in advance!",
    "keep": [
      "`get_user()`",
      "do not use recursion"
    ],
    "strict": "Basically fix the `get_user()` function. to keep it safe, do not use recursion. Thank you so much in advance!",
    "balanced": "Fix the `get_user()` function. to keep it safe, do not use recursion. Thank you so much in advance!"
  },
  {
    "label": "API debugging",
    "text": "Kindly check why https://example.com/api/v2/orders actually returns 500 after 2026-11-30. Due to the fact that clients depend on it, do not change the database schema.",
    "keep": [
      "https://example.com/api/v2/orders",
      "do not change the database schema"
    ],
    "strict": "Kindly check why https://example.com/api/v2/orders actually returns 500 after 2026-11-30. because clients depend on it, do not change the database schema.",
    "balanced": "Kindly check why https://example.com/api/v2/orders returns 500 after 2026-11-30. because clients depend on it, do not change the database schema."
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

  function renderGate() {
    const r = RECORDED[sample], out = r[profile];
    const before = $('#gateIn');
    before.textContent = '';
    let rest = r.text;
    while (rest) {
      const hit = r.keep.map(k => [rest.indexOf(k), k]).filter(h => h[0] >= 0).sort((x, y) => x[0] - y[0] || y[1].length - x[1].length)[0];
      if (!hit) { before.append(rest); break; }
      before.append(rest.slice(0, hit[0]), make('mark', '', hit[1]));
      rest = rest.slice(hit[0] + hit[1].length);
    }
    const after = $('#gateOut');
    after.textContent = '';
    diff(r.text, out).forEach(([kind, t]) => after.append(kind === 'same' ? document.createTextNode(t) : make(kind === 'del' ? 'del' : 'ins', '', t)));
    const saved = Math.round((1 - out.length / r.text.length) * 100);
    $('#gateStat').textContent = `${r.text.length} → ${out.length} characters (−${saved}% on this sample) · ${r.keep.length} protected spans intact`;
    $$('[data-sample]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sample === sample));
    $$('[data-profile]').forEach(b => b.setAttribute('aria-pressed', b.dataset.profile === profile));
  }
  $$('[data-sample]').forEach(b => b.addEventListener('click', () => { sample = +b.dataset.sample; renderGate(); }));
  $$('[data-profile]').forEach(b => b.addEventListener('click', () => { profile = b.dataset.profile; renderGate(); }));
  renderGate();

  /* NexusAI: the ranking order, confidence values and 0.8 threshold from LocatorHealer.ts */
  const LADDER = [['Test ID', .95], ['Role', .90], ['Visible text', .85], ['Partial CSS id', .70]];
  const SCENARIOS = {
    testid: { win: 0, ui: 'Sign in', note: 'The id changed but data-testid survived.', locator: "getByTestId('login-button')" },
    text: { win: 2, ui: 'Sign in', note: 'No test id, and two buttons make the role ambiguous.', locator: "getByText('Sign in')" },
    css: { win: 3, ui: 'Continue', note: 'New label. Only part of the old id survived.', locator: `locator('[id*="login-btn"]')` },
  };
  let timers = [];
  function heal(key) {
    const s = SCENARIOS[key], log = $('#healLog'), rows = $$('#ladder li');
    timers.forEach(clearTimeout); timers = [];
    $$('[data-break]').forEach(b => b.setAttribute('aria-pressed', b.dataset.break === key));
    rows.forEach(r => r.className = '');
    log.textContent = '';
    $('#mockBtn').textContent = s.ui;
    $('#mockBtn').className = 'broken';
    const steps = [() => { log.textContent = `click('#login-btn') failed. ${s.note}`; }];
    for (let n = 0; n <= s.win; n++) steps.push(() => { rows[n].className = n === s.win ? 'pass' : 'fail'; });
    steps.push(() => {
      const score = LADDER[s.win][1];
      $('#mockBtn').className = 'healed';
      log.textContent = `Healed with ${s.locator}. ` + (score >= .8
        ? `Confidence ${score.toFixed(2)} meets the 0.80 threshold, so the page object is updated.`
        : `Confidence ${score.toFixed(2)} is below 0.80, so the run continues but the page object is left alone.`);
    });
    steps.forEach((fn, n) => calm ? fn() : timers.push(setTimeout(fn, n * 550)));
  }
  $$('[data-break]').forEach(b => b.addEventListener('click', () => heal(b.dataset.break)));
})();
