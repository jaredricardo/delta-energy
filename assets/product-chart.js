window.DE = window.DE || {}

window.DE.initProductCharts = function () {
  const controller = new AbortController()
  const listen = (el, event, fn, options) => el.addEventListener(event, fn, { ...options, signal: controller.signal })
  const $ = (q, el = document) => el.querySelector(q)
  const $$ = (q, el = document) => [...el.querySelectorAll(q)]
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const mChart = $('#mChart')
  let u = Math.min(innerWidth, innerHeight < 520 && matchMedia('(orientation: landscape)').matches ? 450 : 585) / 390
  let nudgeFrame = 0
  listen(window, 'resize', () => { u = Math.min(innerWidth, innerHeight < 520 && matchMedia('(orientation: landscape)').matches ? 450 : 585) / 390 })
  if (!mChart || !$('.fchart')) return function () {}
  const easeIO = t => t <= 0 ? 0 : t >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * t);
  const charts = $$('.fchart').map(fc => {
    const q = c => $('.ch-' + c, fc);
    const byX = (els, f) => els.sort((a, b) => f(a) - f(b));
    return {
      fc, mob: fc.classList.contains('m'), line: q('l3'), fill: q('fill'), dash: q('l2'), xax: q('patch3'), yax: q('patch4'), axl: $$('.ch-ax', fc),
      stops: [287, 647, 1166, 1633],   // chart x where the line meets each phase / callout
      dots: [q('pc1'), q('pc2'), ...byX($$('path', q('pc3')), p => parseFloat(p.getAttribute('d').slice(1)))],
      guides: [q('l5b'), q('l5a'), q('l6'), q('l7')],
      cos: byX($$('.ch-co', fc), e => parseFloat(e.style.left)), phs: byX($$('.ch-ph', fc), e => parseFloat(e.style.left)),
      state: 'idle', anims: [], raf: 0, timers: [],
    };
  });
  const deskChart = charts.find(C => !C.mob), mobChart = charts.find(C => C.mob);
  const chTarget = C => (C.mob ? mChart : C.fc);
  const chIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const C = charts.find(c => chTarget(c) === e.target);
    if (C) { chIO.unobserve(e.target); chartPlay(C); }
  }), { threshold: .35 });
  function chartClear(C) {
    cancelAnimationFrame(C.raf); C.timers.forEach(clearTimeout); C.timers = [];
    C.fc.classList.remove('ch-arm');
    C.anims.forEach(a => a.cancel()); C.anims = [];
    [C.line, C.fill, C.dash].forEach(e => { e.style.clipPath = ''; });
  }
  function chartShow(C) { chIO.unobserve(chTarget(C)); chartClear(C); C.state = 'done'; }
  function chartArm(C) { chIO.unobserve(chTarget(C)); chartClear(C); C.fc.classList.add('ch-arm'); C.state = 'armed'; chIO.observe(chTarget(C)); }
  function chartPlay(C) {
    if (C.state !== 'armed') return;
    C.state = 'playing';
    const D = 1500, L0 = 420, t0 = performance.now(), fired = new Set();
    const anim = (el, kf, o) => { const a = el.animate(kf, { fill: 'forwards', ...o }); C.anims.push(a); return a; };
    anim(C.yax, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)' }], { duration: 460, easing: 'cubic-bezier(.3,0,.2,1)' });
    anim(C.xax, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: 560, delay: 160, easing: 'cubic-bezier(.3,0,.2,1)' });
    C.axl.forEach((el, i) => anim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300 + i * 180 }));
    const hit = i => {
      anim(C.phs[i], [{ opacity: .22 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
      anim(C.dots[i], [{ transform: 'scale(0)' }, { transform: 'scale(1.35)', offset: .6 }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
      anim(C.guides[i], [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 420, delay: 140, easing: 'cubic-bezier(.3,0,.2,1)' });
      anim(C.cos[i], [{ opacity: 0, translate: '0 -14px' }, { opacity: 1, translate: '0 0' }], { duration: 560, delay: 300, easing: 'cubic-bezier(.2,.7,.2,1)' });
    };
    const clip = (el, p) => { el.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`; };
    const end = L0 + D * 1.25 + 1000;
    const step = now => {
      const t = now - t0, p = easeIO((t - L0) / D);
      clip(C.line, p); clip(C.fill, easeIO((t - L0 - 140) / D)); clip(C.dash, easeIO((t - L0 - D * .3) / (D * .95)));
      const pen = 21.17 + 1741.49 * p;
      C.stops.forEach((x, i) => { if (!fired.has(i) && pen >= x) { fired.add(i); hit(i); } });
      if (t < end) C.raf = requestAnimationFrame(step);
      else { chartClear(C); C.state = 'done'; if (C.mob) C.timers.push(setTimeout(chartNudge, 250)); }
    };
    C.raf = requestAnimationFrame(step);
  }
  // phone: once drawn, the chart slides a little to the side and back to show it scrolls
  function chartNudge() {
    if (reduce || mChart.scrollLeft > 4) return;
    const max = mChart.scrollWidth - mChart.clientWidth; if (max < 20) return;
    const amt = Math.min(max, 72 * u), D = 1400, t0 = performance.now();
    let stop = false; const cancel = () => { stop = true; };
    ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(ev => [mChart, $('.mprog')].forEach(el => listen(el, ev, cancel, { once: true, passive: true })));
    const step = now => { if (stop) return; const k = Math.min(1, (now - t0) / D); mChart.scrollLeft = amt * (1 - Math.cos(2 * Math.PI * k)) / 2; if (k < 1) nudgeFrame = requestAnimationFrame(step); };
    nudgeFrame = requestAnimationFrame(step);
  }
  // legend: hover a row (tap a chip on the phone) to isolate that line
  const flegend = $('.flegend');
  function chartHl(C, leg, k) { if (!C) return; ['delta', 'other'].forEach(n => { C.fc.classList.toggle('hl-' + n, n === k); if (leg) leg.classList.toggle('hl-' + n, n === k); }); }
  let lgPin = null;   // desktop: a clicked legend row keeps its line highlighted
  const lgHits = flegend ? $$('.lg-hit', flegend) : [];
  lgHits.forEach(h => {
    listen(h, 'pointerenter', () => { if (!reduce) chartHl(deskChart, flegend, h.dataset.hl); });
    listen(h, 'pointerleave', () => chartHl(deskChart, flegend, lgPin));
    const pin = () => {
      if (reduce) return;
      lgPin = lgPin === h.dataset.hl ? null : h.dataset.hl;
      lgHits.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.hl === lgPin)));
      chartHl(deskChart, flegend, lgPin);
    };
    listen(h, 'click', pin);
    listen(h, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pin(); } });
  });
  const mChips = $$('.mlg[data-hl]');
  mChips.forEach(c => {
    const go = () => {
      if (reduce) return;
      const on = c.getAttribute('aria-pressed') !== 'true';
      mChips.forEach(x => x.setAttribute('aria-pressed', String(on && x === c)));
      chartHl(mobChart, null, on ? c.dataset.hl : null);
    };
    listen(c, 'click', go);
    listen(c, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });


  charts.forEach(C => reduce ? chartShow(C) : chartArm(C))
  return function () {
    controller.abort()
    cancelAnimationFrame(nudgeFrame)
    chIO.disconnect()
    charts.forEach(chartClear)
  }
}
