/* Countdown page: clock + service slides. */
(() => {
  const $ = s => document.querySelector(s), hero = $('[data-launch]'), replay = new URLSearchParams(location.search).has('opening'), end = replay ? Date.now() + 10500 : Date.parse(hero.dataset.launch);
  const units = ['d', 'h', 'm', 's'].map(u => $(`[data-u="${u}"]`));
  let timer, fetched;
  // the doors close here and open again on the full site
  const enter = url => {
    const h = document.documentElement;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (!replay && Date.now() - end > 5000)) { location.replace(url); return; }
    try { sessionStorage.setItem('opening', '1'); } catch {}
    units.forEach(el => { el.textContent = '00'; });
    h.classList.add('doors', 'apart'); h.getBoundingClientRect();
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('apart')));
    setTimeout(() => location.replace(url), 1900);
  };
  const tick = () => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left <= 0) {
      clearInterval(timer);
      if (hero.dataset.open) { enter(hero.dataset.open); return; }
      hero.classList.add('is-open');
      $('[data-title]').textContent = 'We are open';
      $('[data-when]').textContent = 'Send us your date and mahal on WhatsApp and we will reply with ideas and a quote.';
      return;
    }
    if (left <= 60 && !fetched && hero.dataset.open) { fetched = 1; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = hero.dataset.open; document.head.append(l); }
    hero.classList.toggle('is-last', left <= 10);
    const v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
    units.forEach((el, i) => { el.textContent = String(v[i]).padStart(2, '0'); });
  };
  timer = setInterval(tick, 1000); tick();

  const box = $('[data-slides]'), slides = [...box.children], count = $('[data-count]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const current = () => { const mid = box.scrollLeft + box.clientWidth / 2; return slides.reduce((best, s, i) => { const o = x => Math.abs(x.offsetLeft + x.offsetWidth / 2 - mid); return o(s) < o(slides[best]) ? i : best; }, 0); };
  const go = n => { const s = slides[(n + slides.length) % slides.length]; box.scrollTo({ left: s.offsetLeft - (box.clientWidth - s.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); };
  box.addEventListener('scroll', () => { count.textContent = `${current() + 1} / ${slides.length}`; }, { passive: true });
  // moves on its own until the visitor takes over
  let auto = reduce ? 0 : setInterval(() => { const r = box.getBoundingClientRect(); if (!document.hidden && r.top < innerHeight && r.bottom > 0) go(current() + 1); }, 4500);
  const stop = () => clearInterval(auto);
  ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(e => box.addEventListener(e, stop, { passive: true }));
  $('[data-prev]').addEventListener('click', () => { stop(); go(current() - 1); });
  $('[data-next]').addEventListener('click', () => { stop(); go(current() + 1); });
})();
