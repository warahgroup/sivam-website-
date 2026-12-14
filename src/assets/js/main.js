/* Sivam Events & Decors — motion + interactions. No dependencies. */
(() => {
  const d = document, root = d.documentElement, $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FORM_ENDPOINT = '__FORM_ENDPOINT__';
  root.classList.add('js');
  requestAnimationFrame(() => requestAnimationFrame(() => d.body.classList.add('is-ready')));

  /* ---------- header: hide on scroll down, solid after hero ---------- */
  const header = $('[data-header]'); let lastY = scrollY;
  const onHeader = y => {
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hidden', y > 400 && y > lastY && !d.body.classList.contains('menu-open'));
    lastY = y;
  };

  /* ---------- phone back button: closes the open menu / photo / form instead of leaving the site ---------- */
  let ovClose = null;
  const ovOpen = fn => { if (ovClose) return; ovClose = fn; history.pushState({ sivamOverlay: 1 }, ''); };
  const ovDone = () => { if (!ovClose) return; ovClose = null; if (history.state?.sivamOverlay) history.back(); };
  const ovForget = () => { ovClose = null; if (history.state?.sivamOverlay) history.replaceState(null, ''); };
  addEventListener('popstate', () => { if (ovClose) { const f = ovClose; ovClose = null; f(); } });
  // visible "Back" links: go back if the visitor came from this site, otherwise to the link's page
  d.addEventListener('click', e => {
    const a = e.target.closest('[data-back]'); if (!a) return;
    let same = false; try { same = new URL(d.referrer).origin === location.origin; } catch {}
    if (same && history.length > 1) { e.preventDefault(); history.back(); }
  });

  /* ---------- mobile menu ---------- */
  const menuBtn = $('[data-menu]'), mnav = $('#mnav');
  const setMenu = open => {
    menuBtn.setAttribute('aria-expanded', open); d.body.classList.toggle('menu-open', open);
    if (open) { mnav.hidden = false; requestAnimationFrame(() => mnav.classList.add('is-open')); }
    else { mnav.classList.remove('is-open'); setTimeout(() => { mnav.hidden = true; }, 700); }
  };
  menuBtn?.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    setMenu(open); if (open) ovOpen(() => setMenu(false)); else ovDone();
  });
  $$('#mnav a').forEach(a => a.addEventListener('click', () => { ovForget(); setMenu(false); }));
  const here = location.pathname; $$('.nav a').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });

  /* ---------- reveal on view ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal,.reveal-lines,.clip-reveal').forEach(el => io.observe(el));

  /* ---------- counters ---------- */
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, to = +el.dataset.count, from = to > 1000 ? to - 40 : 0, t0 = performance.now(), dur = 1600;
    if (reduce) return;
    const tick = t => { const p = Math.min(1, (t - t0) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 4))); el.textContent = v; if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }), { threshold: .4 });
  $$('[data-count]').forEach(el => cio.observe(el));

  /* ---------- scroll engine: parallax, horizontal gallery, temple draw ---------- */
  const vh = () => innerHeight;
  const par = $$('[data-parallax]').map(el => ({ el, s: parseFloat(el.dataset.parallax) || 0 }));
  const spd = $$('[data-speed]').map(el => ({ el, s: parseFloat(el.dataset.speed) || 0 }));
  const hs = $('[data-hscroll]'), track = $('[data-hscroll-track]'), bar = $('[data-hscroll-bar]');
  const hsMedia = $$('[data-parallax-x] img');
  const draws = $$('[data-draw]');
  let hsDist = 0;
  const sizeHs = () => {
    if (!hs) return;
    if (reduce || innerWidth < 700) { root.classList.add('no-hs'); hsDist = 0; track.style.transform = ''; return; }
    root.classList.remove('no-hs');
    hsDist = Math.max(0, track.scrollWidth - innerWidth + 60);
    hs.style.setProperty('--hs-h', `${hsDist + vh()}px`);
  };
  const frame = () => {
    const y = scrollY, h = vh();
    onHeader(y);
    if (!reduce) for (const p of par) {
      const r = p.el.getBoundingClientRect(); if (r.bottom < -200 || r.top > h + 200) continue;
      const c = r.top + r.height / 2 - h / 2; p.el.style.transform = `translate3d(0,${(c * p.s * -1).toFixed(1)}px,0)`;
    }
    if (!reduce && y < h * 1.5) for (const p of spd) p.el.style.transform = `translate3d(0,${(y * p.s).toFixed(1)}px,0)`;
    if (hs && hsDist) {
      const r = hs.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - h)));
      track.style.transform = `translate3d(${(-p * hsDist).toFixed(1)}px,0,0)`; bar?.style.setProperty('--p', p.toFixed(3));
      for (const img of hsMedia) { const b = img.getBoundingClientRect(); const c = (b.left + b.width / 2 - innerWidth / 2) / innerWidth; img.style.setProperty('--x', `${(-8 - c * 8).toFixed(2)}%`); }
    }
    for (const s of draws) {
      const r = s.getBoundingClientRect(), p = Math.min(1, Math.max(0, (-r.top + h * .35) / (r.height - h * .4)));
      s.style.setProperty('--draw', reduce ? 1 : p.toFixed(3));
    }
  };
  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { sizeHs(); onScroll(); });
  addEventListener('load', () => { sizeHs(); onScroll(); });
  sizeHs(); frame();

  /* ---------- magnetic buttons (fine pointers only) ---------- */
  if (!reduce && matchMedia('(pointer:fine)').matches) $$('.magnetic').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });

  /* ---------- hero reel: muted autoplay loop, sound toggle, pause off-screen ---------- */
  const reel = $('[data-reel]');
  if (reel) {
    const v = $('video', reel), snd = $('.reel__sound', reel);
    v.muted = true;
    const tryPlay = () => v.play().catch(() => {});
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); reel.classList.remove('is-playing'); }
    else new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? tryPlay() : v.pause())), { threshold: .15 }).observe(v);
    v.addEventListener('play', () => reel.classList.add('is-playing'));
    v.addEventListener('pause', () => reel.classList.remove('is-playing'));
    snd?.addEventListener('click', () => {
      v.muted = !v.muted; snd.setAttribute('aria-pressed', String(!v.muted)); snd.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off');
      reel.classList.toggle('has-sound', !v.muted); if (!v.muted) tryPlay();
    });
  }

  /* ---------- work gallery: album filter, show more, lightbox ---------- */
  $$('[data-work]').forEach(grid => {
    const sec = grid.closest('section'), more = $('[data-work-more]', sec);
    const chips = $$('.chip[data-album]', sec);
    let album = 'all', expanded = false;
    const apply = () => {
      let n = 0;
      $$('.work-item', grid).forEach(it => {
        const match = album === 'all' || it.dataset.album === album;
        const show = match && (expanded || album !== 'all' || n < 12);
        if (match) n++;
        it.hidden = !show;
      });
      if (more) more.parentElement.hidden = expanded || album !== 'all' || n <= 12;
    };
    chips.forEach(ch => ch.addEventListener('click', () => {
      album = ch.dataset.album;
      chips.forEach(c => { c.classList.toggle('is-on', c === ch); c.setAttribute('aria-selected', c === ch); });
      apply();
    }));
    more?.addEventListener('click', () => { expanded = true; apply(); });
    $$('.work-item', grid).forEach(it => it.classList.remove('is-extra'));
    apply();
  });
  const lbItems = () => $$('.work-item:not([hidden]) [data-full]');
  let lb = null, lbI = 0;
  const lbShow = i => {
    const items = lbItems(); if (!items.length) return;
    lbI = (i + items.length) % items.length; const b = items[lbI], img = $('img', b);
    $('img', lb).src = b.dataset.full; $('img', lb).alt = img.alt; $('.lb__cap', lb).textContent = `${lbI + 1} / ${items.length} · ${img.alt.replace(/, decoration by.*$/, '')}`;
  };
  const lbHide = () => { lb.hidden = true; d.body.style.overflow = ''; lb._from?.focus(); };
  const lbClose = () => { lbHide(); ovDone(); };
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-full]'); if (!b) return;
    if (!lb) {
      lb = d.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
      lb.innerHTML = '<button class="lb__back" type="button">← Back</button><button class="lb__x" type="button" aria-label="Close">×</button><button class="lb__nav lb__prev" type="button" aria-label="Previous photo">‹</button><figure><img alt=""><figcaption class="lb__cap"></figcaption></figure><button class="lb__nav lb__next" type="button" aria-label="Next photo">›</button>';
      d.body.append(lb);
      lb.addEventListener('click', ev => {
        if (ev.target.closest('.lb__prev')) lbShow(lbI - 1); else if (ev.target.closest('.lb__next')) lbShow(lbI + 1);
        else if (ev.target.closest('.lb__x,.lb__back') || ev.target === lb || ev.target.tagName === 'FIGURE') lbClose();
      });
      let x0 = null;
      lb.addEventListener('touchstart', ev => { x0 = ev.touches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', ev => { if (x0 == null) return; const dx = ev.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) lbShow(lbI + (dx < 0 ? 1 : -1)); x0 = null; });
      d.addEventListener('keydown', ev => { if (lb.hidden) return; if (ev.key === 'Escape') lbClose(); if (ev.key === 'ArrowRight') lbShow(lbI + 1); if (ev.key === 'ArrowLeft') lbShow(lbI - 1); });
    }
    lb._from = b; lb.hidden = false; d.body.style.overflow = 'hidden'; lbShow(lbItems().indexOf(b)); $('.lb__x', lb).focus(); ovOpen(lbHide);
  });

  /* ---------- share card: native share sheet, or copy the link ---------- */
  $$('[data-share]').forEach(b => b.addEventListener('click', async () => {
    const data = { title: d.title, text: 'Sivam Events & Decors, Thanjavur', url: location.href.split('#')[0] };
    try { if (navigator.share) { await navigator.share(data); return; } await navigator.clipboard.writeText(data.url); b.querySelector('span').textContent = 'Link copied'; }
    catch { /* closed the share sheet */ }
  }));

  /* ---------- service filters ---------- */
  $$('.chip[data-filter]').forEach(ch => ch.addEventListener('click', () => {
    const f = ch.dataset.filter;
    $$('.chip').forEach(c => { c.classList.toggle('is-on', c === ch); c.setAttribute('aria-selected', c === ch); });
    $$('[data-svc-grid] .svc-card').forEach(card => card.classList.toggle('is-hidden', f !== 'all' && card.dataset.cat !== f));
  }));

  /* ---------- booking modal ---------- */
  const modal = $('#book'), form = $('[data-book-form]'), done = $('.book-done'), wrap = $('.book-form-wrap');
  let lastFocus = null;
  const open = interest => {
    lastFocus = d.activeElement; modal.hidden = false; form.interest.value = interest || '';
    wrap.hidden = false; done.hidden = true;
    requestAnimationFrame(() => modal.classList.add('is-open'));
    d.body.style.overflow = 'hidden'; setTimeout(() => form.name.focus(), 250); ovOpen(hideModal);
  };
  const hideModal = () => { modal.classList.remove('is-open'); d.body.style.overflow = ''; setTimeout(() => { modal.hidden = true; lastFocus?.focus(); }, 400); };
  const close = () => { hideModal(); ovDone(); };
  d.addEventListener('click', e => {
    const t = e.target.closest('[data-book]'); if (t) { e.preventDefault(); open(t.dataset.book); }
    if (e.target.closest('[data-close]')) close();
  });
  d.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { const f = $$('button,input,a[href]', modal).filter(x => x.offsetParent); const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  if (location.hash === '#book') open();

  const err = $('.form-err', form);
  const cleanPhone = s => s.replace(/[^\d]/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  form?.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = '';
    const name = form.name.value.trim(), mahal = form.mahal.value.trim(), phone = cleanPhone(form.phone.value);
    [form.name, form.mahal, form.phone].forEach(i => i.removeAttribute('aria-invalid'));
    const bad = (i, m) => { i.setAttribute('aria-invalid', 'true'); i.focus(); err.textContent = m; };
    if (name.length < 2) return bad(form.name, 'Please tell us your name.');
    if (mahal.length < 2) return bad(form.mahal, 'Which mahal or venue is the function at?');
    if (!/^[6-9]\d{9}$/.test(phone)) return bad(form.phone, 'Please enter a valid 10-digit mobile number.');
    const lead = { name, mahal, phone: '+91' + phone, interest: form.interest.value, page: location.pathname, at: new Date().toISOString() };
    const waBtn = $('[data-done-wa]');
    const waText = `Hi Sivam, I'd like to book a meet.\nName: ${name}\nMahal / venue: ${mahal}\nPhone: +91 ${phone}${lead.interest ? `\nInterested in: ${lead.interest}` : ''}`;
    const waUrl = waBtn ? waBtn.href.split('?')[0] + '?text=' + encodeURIComponent(waText) : '';
    if (waBtn) waBtn.href = waUrl;
    const hasEndpoint = FORM_ENDPOINT && !FORM_ENDPOINT.startsWith('__');
    // No form inbox set up yet: hand the details straight to WhatsApp so the lead reaches Sivam.
    if (!hasEndpoint && waUrl) window.open(waUrl, '_blank', 'noopener');
    form.classList.add('is-sending');
    try {
      if (hasEndpoint) {
        const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(lead) });
        if (!r.ok) throw new Error(r.status);
      } else {
        // No destination configured yet: keep a local copy so nothing is lost during testing.
        const k = 'sivam-leads'; const all = JSON.parse(localStorage.getItem(k) || '[]'); all.push(lead); localStorage.setItem(k, JSON.stringify(all));
        console.info('[Sivam] Booking captured (no endpoint set yet):', lead);
      }
      $('[data-done-name]').textContent = name.split(' ')[0];
      wrap.hidden = true; done.hidden = false; form.reset();
    } catch {
      err.textContent = 'Sorry, that did not go through. Please call us on 98942 22958.';
    } finally { form.classList.remove('is-sending'); }
  });
})();
