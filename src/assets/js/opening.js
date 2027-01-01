(() => {
  const h = document.documentElement, q = new URLSearchParams(location.search).has('opening'); let f = q;
  try { f = f || sessionStorage.getItem('opening') === '1'; sessionStorage.removeItem('opening'); } catch {}
  if (!f || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  h.classList.add('doors', 'slow');
  let done = 0;
  const open = () => {
    if (done++) return;
    const s = document.createElement('div'); s.className = 'shower'; s.setAttribute('aria-hidden', 'true');
    for (let n = 0; n < 60; n++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * 3}s;--x:${Math.random() * 160 - 80}px;--r:${Math.random() * 900 - 450}deg`; s.append(p); }
    document.body.append(s); h.classList.add('apart');
    setTimeout(() => h.classList.remove('doors', 'slow', 'apart'), 2800); setTimeout(() => s.remove(), 8000);
  };
  addEventListener('load', () => setTimeout(open, 500)); setTimeout(() => document.body ? open() : 0, 3000);
  addEventListener('pageshow', e => { if (e.persisted) h.classList.remove('doors', 'slow', 'apart'); });
})();
