/* Google Analytics: page views, time on page and contact taps. Never sends what a visitor types. */
(() => {
  const id = document.currentScript.dataset.id;
  if (navigator.webdriver) return; // automated tests
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const load = () => { const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`; document.head.append(s); };
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a) return;
    if (a.href.startsWith('https://wa.me/')) gtag('event', 'whatsapp_click');
    else if (a.protocol === 'tel:') gtag('event', 'call_click');
  });
})();
