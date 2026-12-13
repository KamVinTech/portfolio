/* Chaos on the landing page: three double pendulums released 0.001 rad apart.
   Equal masses and arm lengths, integrated with RK4. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = 9.81, L = 1, DT = 1 / 240, OFFSET = 0.001, TRAIL = 140, RUN = 30;
  const COLOURS = ['--accent', '#8f7bff', '#35d6c0'];
  let states, trails, time, start = 2.2;

  const slope = ([a, b, va, vb]) => {
    const d = a - b, den = L * (3 - Math.cos(2 * d));
    const aa = (-3 * G * Math.sin(a) - G * Math.sin(a - 2 * b) - 2 * Math.sin(d) * (vb * vb * L + va * va * L * Math.cos(d))) / den;
    const ab = (2 * Math.sin(d) * (2 * va * va * L + 2 * G * Math.cos(a) + vb * vb * L * Math.cos(d))) / den;
    return [va, vb, aa, ab];
  };
  const step = s => {
    const add = (k, h) => s.map((v, i) => v + k[i] * h);
    const k1 = slope(s), k2 = slope(add(k1, DT / 2)), k3 = slope(add(k2, DT / 2)), k4 = slope(add(k3, DT));
    return s.map((v, i) => v + (DT / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  };
  function reset(angle = start) {
    start = angle;
    states = COLOURS.map((_, i) => [angle + i * OFFSET, angle + i * OFFSET, 0, 0]);
    trails = COLOURS.map(() => []);
    time = 0;
  }
  function advance(steps) {
    for (let n = 0; n < steps; n++) states = states.map(step);
    time += steps * DT;
    states.forEach(([a, b], i) => {
      trails[i].push([Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b)]);
      if (trails[i].length > TRAIL) trails[i].shift();
    });
  }

  /* the loop's copy of the hero has its own canvas, so draw the same state into each */
  function draw() {
    const style = getComputedStyle(document.documentElement);
    const colour = c => (c.startsWith('--') ? style.getPropertyValue(c) : c);
    const gap = Math.abs(states[2][1] - states[0][1]);
    document.querySelectorAll('.lab').forEach(lab => {
      const canvas = lab.querySelector('canvas');
      const r = canvas.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      const dpr = Math.min(devicePixelRatio, 2);
      /* capped, so a missing stylesheet can never make the canvas feed on its own size */
      const w = Math.round(Math.min(r.width, innerWidth) * dpr), h = Math.round(Math.min(r.height, innerHeight) * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const cx = r.width / 2, cy = r.height / 2, R = Math.min(r.width, r.height) * .235;
      ctx.lineCap = 'round';
      trails.forEach((t, i) => {
        ctx.strokeStyle = ctx.fillStyle = colour(COLOURS[i]);
        ctx.lineWidth = 1.6;
        for (let n = 1; n < t.length; n++) {
          ctx.globalAlpha = (n / t.length) * .75;
          ctx.beginPath();
          ctx.moveTo(cx + t[n - 1][0] * R, cy + t[n - 1][1] * R);
          ctx.lineTo(cx + t[n][0] * R, cy + t[n][1] * R);
          ctx.stroke();
        }
        const [a, b] = states[i];
        const x1 = cx + Math.sin(a) * R, y1 = cy + Math.cos(a) * R;
        const x2 = x1 + Math.sin(b) * R, y2 = y1 + Math.cos(b) * R;
        ctx.globalAlpha = .9; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        for (const [x, y, s] of [[x1, y1, 5], [x2, y2, 7]]) { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); }
      });
      ctx.globalAlpha = 1;
      lab.querySelector('output').textContent = `t = ${time.toFixed(1)} s · spread Δθ = ${gap.toFixed(3)} rad`;
    });
  }

  document.addEventListener('click', e => {
    const canvas = e.target.closest('.lab canvas');
    if (!e.target.closest('.drop') && !canvas) return;
    if (canvas) {
      const r = canvas.getBoundingClientRect();
      reset(Math.atan2(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) || 0.3);
    } else reset(1.6 + Math.random() * 1.3);
    if (calm) { advance(2); draw(); }
  });

  reset();
  if (calm) {
    for (let n = 0; n < TRAIL; n++) advance(6);
    addEventListener('load', draw); addEventListener('resize', draw);
    return;
  }
  let last;
  requestAnimationFrame(function frame(now) {
    advance(Math.round(Math.min((now - (last ?? now)) / 1000, .05) / DT));
    last = now;
    if (time > RUN) reset();
    draw();
    requestAnimationFrame(frame);
  });
})();
