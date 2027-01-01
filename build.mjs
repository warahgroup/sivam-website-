// Sivam Events & Decors — zero-dependency static site build.
// Usage: node build.mjs   → writes ./dist
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, 'src'), OUT = join(ROOT, 'dist');
const read = p => readFileSync(join(SRC, p), 'utf8');
const site = JSON.parse(read('data/site.json'));
const svc = JSON.parse(read('data/services.json'));
const media = JSON.parse(read('data/media.json'));
const ig = JSON.parse(read('data/instagram.json'));
const links = JSON.parse(read('data/links.json'));
// BASE_PATH lets the site live in a sub-folder (e.g. GitHub Pages project site: /sivam-website-)
const BASE_PATH = (process.env.BASE_PATH || '').replace(/\/$/, '');
const BASE = (process.env.SITE_URL || site.url).replace(/\/$/, '');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const today = new Date().toISOString().slice(0, 10);

rmSync(OUT, { recursive: true, force: true });
const write = (p, s) => { const f = join(OUT, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); };
const copyDir = (from, to) => {
  for (const n of readdirSync(from)) {
    const a = join(from, n), b = join(to, n);
    if (statSync(a).isDirectory()) { mkdirSync(b, { recursive: true }); copyDir(a, b); } else copyFileSync(a, b);
  }
};
mkdirSync(join(OUT, 'assets'), { recursive: true });
for (const d of ['img', 'fonts', 'logo', 'svg', 'video', 'uploads', 'icons', 'brochure']) if (existsSync(join(SRC, 'assets', d))) { mkdirSync(join(OUT, 'assets', d), { recursive: true }); copyDir(join(SRC, 'assets', d), join(OUT, 'assets', d)); }
copyDir(join(SRC, 'static'), OUT);

/* ---------- colour variants of decorative svgs (served as cacheable files) ---------- */
const templeSrc = read('assets/svg/big-temple.svg');
const templeStyled = col => templeSrc.replace('stroke="currentColor"', `stroke="${col}" stroke-width="1.1"`).replace('</svg>', '<style>.t{stroke-width:.7}</style></svg>').replace(/ pathLength="1"/g, '');
write('assets/svg/big-temple-gold.svg', templeStyled('#b8862e'));
write('assets/logo/sivam-word-gold.svg', read('assets/logo/sivam-word.svg').replace('fill="currentColor"', 'fill="#d9b56a"'));
write('assets/logo/sivam-mono-gold.svg', read('assets/logo/sivam-mono.svg').replace('fill="currentColor"', 'fill="#d9b56a"'));

/* ---------- helpers ---------- */
const imgDir = join(SRC, 'assets/img');
const imgFiles = new Set(readdirSync(imgDir));
// <picture> for an optimised photo set, or a plain <img> for an uploaded file
const photoMeta = Object.fromEntries((existsSync(join(SRC, 'data/photos.json')) ? JSON.parse(read('data/photos.json')) : []).map(p => [p.image.slice(4), p]));
function pic(ref, alt, { sizes = '100vw', cls = '', eager = false, w = 1200, h = 800 } = {}) {
  const lazy = eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  if (!ref) return '';
  if (!ref.startsWith('img:')) { const m = ref.match(/-(\d+)x(\d+)-\w+\.webp$/); if (m) { w = +m[1]; h = +m[2]; } }
  if (!ref.startsWith('img:')) return `<img class="${cls}" src="${esc(ref)}" alt="${esc(alt)}" width="${w}" height="${h}" ${lazy}>`;
  const n = ref.slice(4), m = photoMeta[n];
  const widths = m ? m.widths : [640, 1200, 1800].filter(x => imgFiles.has(`${n}-${x}.avif`));
  if (m) { w = m.w; h = m.h; }
  const set = ext => widths.map(x => `/assets/img/${n}-${x}.${ext} ${x}w`).join(', ');
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img class="${cls}" src="/assets/img/${n}-1200.jpg" alt="${esc(alt)}" width="${w}" height="${h}" ${lazy}></picture>`;
}
const imgSrc = (ref, wantW = 1800) => { if (!ref?.startsWith('img:')) return ref; const n = ref.slice(4), m = photoMeta[n]; const ws = m ? m.widths : [640, 1200, 1800]; const x = ws.filter(v => v <= wantW).pop() || ws[0]; return `/assets/img/${n}-${x}.webp`; };
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tel = p => 'tel:' + p.replace(/[^+\d]/g, '');
const wa = text => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
const svgInline = p => read(p).replace(/<\?xml[^>]*>/, '');

/* ---------- thoranam (marigold & mango-leaf garland), generated ---------- */
function thoranam(width = 1600, swags = 8) {
  const sw = width / swags, out = [];
  const beads = (x0, x1, sag) => {
    for (let t = 0; t <= 1.0001; t += 1 / 22) {
      const x = x0 + (x1 - x0) * t, y = 6 + sag * 4 * t * (1 - t);
      out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(5.2 + ((t * 97) % 1.4)).toFixed(1)}" fill="${Math.round(t * 22) % 3 ? 'var(--marigold)' : 'var(--marigold-2)'}"/>`);
    }
  };
  for (let i = 0; i < swags; i++) {
    const x0 = i * sw, x1 = x0 + sw; beads(x0, x1, 46);
    // mango leaf pendant at each swag joint
    const lx = x0;
    out.push(`<g class="leaf" style="--d:${(i % 4) * 0.4}s" transform="translate(${lx.toFixed(1)} 8)"><path d="M0 0v10" stroke="var(--leaf)" stroke-width="1.5"/><path d="M0 10c-9 10-9 30 0 44 9-14 9-34 0-44z" fill="var(--leaf)"/><path d="M0 14v36" stroke="#0003" stroke-width="1"/><circle cy="58" r="4.5" fill="var(--marigold-2)"/><circle cy="67" r="3.6" fill="var(--jasmine)"/></g>`);
  }
  return `<svg class="thoranam" viewBox="0 -2 ${width} 84" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out.join('')}</svg>`;
}


/* ---------- base path ---------- */
const bp = u => (BASE_PATH && u.startsWith('/') && !u.startsWith('//') ? BASE_PATH + u : u);
function withBase(html) {
  if (!BASE_PATH) return html;
  return html
    .replace(/(\s(?:href|src|poster|action))="(\/(?!\/)[^"]*)"/g, (m, a, u) => `${a}="${bp(u)}"`)
    .replace(/srcset="([^"]*)"/g, (m, v) => `srcset="${v.split(', ').map(bp).join(', ')}"`)
    .replace(/url\((\/(?!\/)[^)]*)\)/g, (m, u) => `url(${bp(u)})`);
}

/* ---------- temple ornaments ---------- */
function gopuramSil() { // filled gateway-tower silhouette for the far parallax layer
  const pts = []; const W = 300, base = 900, top = 120, tiers = 9;
  let L = [], R = [];
  for (let i = 0; i <= tiers; i++) {
    const y = base - 220 - (base - 220 - top) * i / tiers, w = W - (W - 150) * i / tiers;
    L.push(`${150 - w / 2 - 8},${y}`, `${150 - w / 2},${y - 4}`); R.unshift(`${150 + w / 2},${y - 4}`, `${150 + w / 2 + 8},${y}`);
  }
  const d = `M0,${base} L0,${base - 220} ${L.join(' ')} 75,${top - 4} C70,${top - 60} 110,${top - 70} 150,${top - 70} C190,${top - 70} 230,${top - 60} 225,${top - 4} ${R.join(' ')} 300,${base - 220} L300,${base}Z`;
  let fin = ''; for (let k = -2; k <= 2; k++) fin += `<path d="M${150 + k * 26 - 6},${top - 70} q6,-22 12,0z M${150 + k * 26},${top - 88}v-10"/>`;
  return `<svg viewBox="0 -20 300 920" preserveAspectRatio="xMidYMax meet"><path d="${d}"/><g stroke="currentColor" stroke-width="3">${fin}</g></svg>`;
}
function archFrame() { // thiruvaasi: flame-edged temple arch that frames the reel
  const W = 460, H = 880, cx = W / 2, r = W / 2 - 20, cy = r + 40; let flames = '';
  for (let a = 180; a <= 360; a += 9) {
    const t = a * Math.PI / 180, x = cx + Math.cos(t) * (r + 10), y = cy + Math.sin(t) * (r + 10);
    flames += `<path d="M${(cx + Math.cos(t - .05) * r).toFixed(1)},${(cy + Math.sin(t - .05) * r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(cx + Math.cos(t) * (r + 22)).toFixed(1)},${(cy + Math.sin(t) * (r + 22)).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(cx + Math.cos(t + .05) * r).toFixed(1)},${(cy + Math.sin(t + .05) * r).toFixed(1)}"/>`;
  }
  return `<svg viewBox="0 -40 ${W} ${H + 40}" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M20,${H} V${cy} A${r},${r} 0 0 1 ${W - 20},${cy} V${H}"/><path d="M34,${H} V${cy} A${r - 14},${r - 14} 0 0 1 ${W - 34},${cy} V${H}" stroke-width=".8"/>${flames}<path d="M${cx - 12},${cy - r - 24} q12,-34 24,0z M${cx},${cy - r - 46} v-14"/><circle cx="${cx}" cy="${cy - r - 64}" r="3"/><path d="M8,${H} h44 M${W - 52},${H} h44 M14,${H - 10} h32 M${W - 46},${H - 10} h32"/></svg>`;
}
write('assets/svg/frieze.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="30" viewBox="0 0 72 30" fill="none" stroke="#e8bf5e" stroke-width="1.2"><path d="M0 2.5h72M0 27.5h72M0 6h72" opacity=".7"/><path d="M8 25V17c0-6 10-6 10 0v8M44 25V17c0-6 10-6 10 0v8"/><path d="M13 12.5v-2M49 12.5v-2"/><circle cx="31" cy="17" r="3.2"/><circle cx="67" cy="17" r="3.2"/><path d="M31 10.5v3M31 20.5v3M24.5 17h3M34.5 17h3M67 10.5v3M67 20.5v3" opacity=".8"/></svg>`);

/* ---------- instagram ---------- */
const fmtViews = n => { n = Number(n); return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(n); };
async function instagramReels() {
  const token = process.env.INSTAGRAM_TOKEN;
  if (!token) return ig.reels;
  try {
    const api = 'https://graph.instagram.com';
    const r = await fetch(`${api}/me/media?fields=id,media_type,media_product_type,thumbnail_url,permalink,caption&limit=30&access_token=${token}`).then(r => r.json());
    if (!r.data) throw new Error(JSON.stringify(r.error || r));
    const vids = r.data.filter(m => m.media_type === 'VIDEO').slice(0, 8);
    mkdirSync(join(OUT, 'assets/ig'), { recursive: true });
    const out = [];
    for (const m of vids) {
      let views = null;
      for (const metric of ['views', 'plays']) {
        const ins = await fetch(`${api}/${m.id}/insights?metric=${metric}&access_token=${token}`).then(r => r.json()).catch(() => ({}));
        const v = ins.data?.[0]?.values?.[0]?.value ?? ins.data?.[0]?.total_value?.value;
        if (v != null) { views = v; break; }
      }
      let thumb = '';
      if (m.thumbnail_url) { const b = Buffer.from(await (await fetch(m.thumbnail_url)).arrayBuffer()); writeFileSync(join(OUT, `assets/ig/${m.id}.jpg`), b); thumb = `/assets/ig/${m.id}.jpg`; }
      out.push({ url: m.permalink, thumb, views, caption: (m.caption || '').split('\n')[0].slice(0, 90) });
    }
    console.log(`Instagram: fetched ${out.length} reels`);
    return out.length ? out : ig.reels;
  } catch (e) { console.warn('Instagram fetch failed, using src/data/instagram.json:', e.message); return ig.reels; }
}

/* ---------- blog ---------- */
// Posts: src/blog/<slug>.md = JSON meta, a line with ---, then simple markdown (## heading, - list, **bold**, [link](url))
const inline = s => s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
function md(src) {
  return src.replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
    if (b.startsWith('<')) return b;
    if (b.startsWith('### ')) return `<h3>${inline(b.slice(4))}</h3>`;
    if (b.startsWith('## ')) return `<h2>${inline(b.slice(3))}</h2>`;
    if (/^[-*] /.test(b)) return `<ul>${b.split('\n').map(l => `<li>${inline(l.replace(/^[-*] /, ''))}</li>`).join('')}</ul>`;
    if (/^\d+\. /.test(b)) return `<ol>${b.split('\n').map(l => `<li>${inline(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    if (b.startsWith('> ')) return `<blockquote><p>${inline(b.replace(/^> ?/gm, ''))}</p></blockquote>`;
    return `<p>${inline(b).replace(/\n/g, '<br>')}</p>`;
  }).join('\n');
}
const rawPosts = readdirSync(join(SRC, 'blog')).filter(f => f.endsWith('.md')).map(f => {
  const raw = read('blog/' + f); const i = raw.indexOf('\n---\n');
  const meta = JSON.parse(raw.slice(0, i)); meta.md = raw.slice(i + 5).trim(); meta.slug = f.replace(/\.md$/, '');
  return meta;
});
const backLink = `<a class="back-link" href="/" data-back>← Back</a>`;
const posts = rawPosts.filter(p => !p.draft).map(p => ({ ...p, body: md(p.md), url: `/journal/${p.slug}/` })).sort((a, b) => b.date.localeCompare(a.date));
const fmtDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const readMins = html => Math.max(2, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 220));
const postCard = (p, i) => `<a class="post-card reveal" href="${p.url}" style="--i:${i}">
  <div class="post-card__media">${pic(p.cover, p.coverAlt || p.title, { sizes: '(min-width: 900px) 33vw, 100vw' })}</div>
  <p class="label">${esc(p.tag)} · ${readMins(p.body)} min read</p>
  <h3>${esc(p.title)}</h3><p class="post-card__ex">${esc(p.description)}</p><span class="link-arrow">Read the note</span></a>`;

/* ---------- services ---------- */
const ctxWa = svgInline('assets/svg/whatsapp.svg').trim();
const motif = `<svg class="card-motif" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1"><circle cx="60" cy="60" r="10"/><path d="M60 20c12 14 12 26 0 40-12-14-12-26 0-40zM60 100c12-14 12-26 0-40-12 14-12 26 0 40zM20 60c14-12 26-12 40 0-14 12-26 12-40 0zM100 60c-14-12-26-12-40 0 14 12 26 12 40 0z"/><circle cx="60" cy="60" r="44" stroke-dasharray="1 6"/></g><g fill="currentColor"><circle cx="30" cy="30" r="2"/><circle cx="90" cy="30" r="2"/><circle cx="30" cy="90" r="2"/><circle cx="90" cy="90" r="2"/></g></svg>`;
const serviceCard = (s, i) => `<article class="svc-card reveal" data-cat="${esc(slug(s.category))}" style="--i:${i % 6}">
  <div class="svc-card__media${s.image ? '' : ' is-motif'}">${s.image ? pic(s.image, `${s.title} by Sivam Events & Decors, Thanjavur`, { sizes: '(min-width: 1100px) 30vw, (min-width: 700px) 45vw, 100vw' }) : motif}</div>
  <div class="svc-card__body"><p class="label">${esc(s.category)}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
  <div class="svc-card__acts"><a class="wa-link" href="${esc(wa(`Hi Sivam, I would like a quote for ${s.title}.`))}" target="_blank" rel="noopener">${ctxWa}Ask on WhatsApp</a><button class="link-arrow" type="button" data-book="${esc(s.title)}">Book a meet</button></div></div></article>`;
const serviceTile = (s, i) => `<a class="svc-tile reveal" style="--i:${i % 5}" href="${esc(wa(`Hi Sivam, I would like a quote for ${s.title}.`))}" target="_blank" rel="noopener">
  <div class="svc-tile__media">${pic(s.image, `${s.title} by Sivam Events & Decors, Thanjavur`, { sizes: '(min-width: 1100px) 20vw, (min-width: 700px) 30vw, 50vw' })}</div>
  <h3>${esc(s.title)}</h3><span class="wa-link">${ctxWa}Ask on WhatsApp</span></a>`;
const usedCats = svc.categories.filter(c => svc.services.some(s => s.category === c));
const serviceFilters = `<div class="chips" role="tablist" aria-label="Filter services"><button class="chip is-on" data-filter="all" role="tab" aria-selected="true">All</button>${usedCats.map(c => `<button class="chip" role="tab" aria-selected="false" data-filter="${slug(c)}">${esc(c)}</button>`).join('')}</div>`;

/* ---------- schema.org ---------- */
const business = {
  '@context': 'https://schema.org', '@type': ['LocalBusiness', 'EventPlanner'], '@id': BASE + '/#business',
  name: site.name, alternateName: ['Sivam Decoration Thanjavur', 'Sivam Deco', 'Sivam Decors Thanjavur', site.tamilName, 'சிவம் டெக்கர்ஸ் தஞ்சாவூர்'], description: 'Best wedding decoration in Thanjavur since 1998: wedding stage, manavarai, entrance, flower, church, car and birthday decoration, event planning and catering.',
  url: BASE + '/', telephone: site.phones[0].replace(/\s/g, ''), contactPoint: site.phones.map(p => ({ '@type': 'ContactPoint', telephone: p.replace(/\s/g, ''), contactType: 'customer service', areaServed: 'IN', availableLanguage: ['Tamil', 'English'] })), email: site.email, foundingDate: String(site.since),
  image: BASE + '/assets/img/golden-pillar-lotus-wedding-stage-1200.jpg', logo: BASE + '/assets/icons/icon-512.png', priceRange: '₹₹',
  address: { '@type': 'PostalAddress', streetAddress: site.address.street, addressLocality: site.address.city, addressRegion: site.address.region, postalCode: site.address.postalCode, addressCountry: site.address.country },
  ...(site.geo ? { geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng } } : {}),
  areaServed: site.areaServed.map(n => ({ '@type': 'City', name: n })),
  sameAs: [`https://www.instagram.com/${site.instagram}/`],
  hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Decoration & event services', itemListElement: svc.services.map(s => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.title, description: s.text, areaServed: 'Thanjavur' } })) },
};
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const crumbs = items => ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: BASE + path })) });

/* ---------- layout ---------- */
const css = read('assets/css/site.css');
const minCss = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').replace(/;}/g, '}').trim();
const partial = n => read(`partials/${n}.html`);
const ctx = {
  phone1: site.phones[0], phone2: site.phones[1], phone1Short: site.phones[0].replace(/^\+91\s*/, ''), tel1: tel(site.phones[0]), tel2: tel(site.phones[1]), email: site.email, insta: site.instagram,
  street: site.address.street, city: site.address.city, pin: site.address.postalCode, whatsapp: site.whatsapp, year: new Date().getFullYear(),
  since: site.since, years: new Date().getFullYear() - site.since, tamilName: site.tamilName, quoteEn: esc(site.quote.en), kuralTa: esc(site.kural.ta).replace(/\n/g, '<br>'), kuralEn: esc(site.kural.en), kuralRef: esc(site.kural.ref),
  gopuramSil: gopuramSil(), archFrame: archFrame(),
  logoMono: svgInline('assets/logo/sivam-mono.svg').replace('<svg ', '<svg aria-hidden="true" class="logo-mono" '),
  templeImg: '<img src="/assets/svg/big-temple-gold.svg" alt="" width="1200" height="680" loading="lazy" decoding="async">',
  templeImgEager: '<img src="/assets/svg/big-temple-gold.svg" alt="" width="1200" height="680" decoding="async">',
  logoImgRed: '<img class="logo-mono" src="/assets/logo/sivam-mono-red.svg" alt="" width="35" height="50">',
  logoImgGold: '<img class="logo-mono" src="/assets/logo/sivam-mono-gold.svg" alt="" width="56" height="80" loading="lazy">',
  logoWord: svgInline('assets/logo/sivam-word.svg').replace('<svg ', '<svg aria-hidden="true" class="logo-word" '),
  temple: svgInline('assets/svg/big-temple.svg'), thoranam: thoranam(),
  areas: site.areaServed.join(' · '), formEndpoint: site.formEndpoint,
  waIcon: svgInline('assets/svg/whatsapp.svg').trim(), waLink: wa('Hi Sivam, I would like to know about decoration for my function.'),
};
// Google Analytics: only on the live domain, loaded after the page so it never slows it down
ctx.analytics = site.analytics && BASE === `https://${JSON.parse(read('data/launch.json')).domain}` ? `<script src="/assets/js/analytics.js" data-id="${esc(site.analytics)}" defer></script>` : '';
const fill = (tpl, extra = {}) => tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => (k in extra ? extra[k] : k in ctx ? ctx[k] : m));
function page({ path, title, description, body, schema = [], ogImage = '/assets/img/og-cover.jpg', type = 'website', noindex = false, bodyClass = '', canonical = path }) {
  const head = fill(partial('head'), { title: esc(title), description: esc(description), canonical: BASE + canonical, ogImage: BASE + ogImage, ogType: type, css: minCss, robots: noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large' });
  const html = `<!DOCTYPE html><html lang="en-IN" data-base="${BASE_PATH}">${head}${schema.join('')}</head><body class="${bodyClass}">${fill(partial('header'))}<main id="main">${body}</main>${fill(partial('footer'))}${fill(partial('book'))}<script src="/assets/js/main.js" defer></script></body></html>`;
  write(path.endsWith('/') ? path + 'index.html' : path, withBase(html));
}

/* ---------- pages ---------- */
const gallery = media.gallery.map((s, i) => `<figure class="hs-item" style="--i:${i}"><div class="hs-media" data-parallax-x>${pic(s.image, `${s.caption}, wedding decoration in Thanjavur`, { sizes: '(min-width: 900px) 60vw, 90vw' })}</div><figcaption><span class="label">Plate ${String(i + 1).padStart(2, '0')}</span>${esc(s.caption)}</figcaption></figure>`).join('');
const ribbonPics = media.gallery.slice(0, 16);
const ribbon = ribbonPics.map(g => `<span class="ribbon__item">${pic(g.image, g.caption, { sizes: '240px' })}</span>`).join('');
const albums = [...new Set(media.gallery.map(g => g.album || 'Other'))];
const workFilters = `<div class="chips chips--work" role="tablist" aria-label="Filter photos"><button class="chip is-on" data-album="all" role="tab" aria-selected="true">All <small>${media.gallery.length}</small></button>${albums.map(a => `<button class="chip" role="tab" aria-selected="false" data-album="${slug(a)}">${esc(a)} <small>${media.gallery.filter(g => (g.album || 'Other') === a).length}</small></button>`).join('')}</div>`;
const work = media.gallery.map((g, i) => `<figure class="work-item${i >= 12 ? ' is-extra' : ''}" data-album="${slug(g.album || 'Other')}"><button type="button" class="work-item__btn" data-full="${esc(imgSrc(g.image))}" aria-label="Open photo: ${esc(g.caption)}">${pic(g.image, `${g.caption}, decoration by Sivam Events & Decors`, { sizes: '(min-width: 1100px) 25vw, (min-width: 700px) 33vw, 50vw' })}</button><figcaption>${esc(g.album || '')}</figcaption></figure>`).join('');
const reels = (await instagramReels()).slice(0, 8);
const reelsHtml = reels.map((r, i) => `<a class="reel-card reveal" style="--i:${i % 4}" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="Watch reel on Instagram: ${esc(r.caption || 'Sivam reel')}">
  <div class="reel-card__media">${r.thumb ? pic(r.thumb, r.caption || 'Sivam decoration reel', { sizes: '(min-width: 900px) 22vw, 45vw', w: 540, h: 960 }) : ''}<span class="reel-card__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></span>
  <span class="reel-card__views">${r.views != null && r.views !== '' ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>${fmtViews(r.views)} views` : 'Watch reel'}</span></div>
  ${r.caption ? `<p class="reel-card__cap">${esc(r.caption)}</p>` : ''}</a>`).join('');
const faqs = JSON.parse(read('data/faq.json'));
const faqHtml = faqs.map(f => `<details class="faq reveal"><summary><span>${esc(f.q)}</span><i aria-hidden="true"></i></summary><div><p>${f.a}</p></div></details>`).join('');
const faqLd = ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/<[^>]+>/g, '') } })) });

const pageCtx = {
  heroPoster: media.heroPoster, heroVideo: media.heroVideo, reels: reelsHtml,
  picAbout1: pic(media.about1, 'Golden pillar wedding mandap with lotus backdrop by Sivam, Thanjavur', { sizes: '(min-width: 900px) 34vw, 80vw' }),
  picAbout2: pic(media.about2, 'Teal heritage reception stage with gold stencil work', { sizes: '(min-width: 900px) 22vw, 50vw' }),
  picServicesHero: pic(media.servicesHero, 'Green floral wedding stage decoration in a Thanjavur mahal', { eager: true, sizes: '100vw', cls: 'page-hero__img' }),
  picJournalHero: pic(media.journalHero, 'Ivory floral arch reception stage', { eager: true, sizes: '100vw', cls: 'page-hero__img' }),
  picBook: pic(media.book, 'Rose wall reception stage with gold jaali panels', { sizes: '(min-width: 900px) 40vw, 100vw' }),
  mapsUrl: site.mapsUrl || '',
  backLink, mapSrc: 'https://maps.google.com/maps?q=' + encodeURIComponent(`${site.address.street}, ${site.address.city} ${site.address.postalCode}`) + '&z=15&output=embed',
  gallery, faqHtml, ribbon, work, workFilters, photoCount: media.gallery.length,
  serviceTiles: svc.services.filter(s => s.image).map(serviceTile).join(''),
  servicesPreview: svc.services.slice(0, 6).map(serviceCard).join(''),
  servicesAll: svc.services.map(serviceCard).join(''), serviceFilters,
  journalPreview: posts.slice(0, 3).map(postCard).join(''),
  journalAll: posts.map(postCard).join(''),
  marquee: svc.categories.concat(['Theme Decor', 'Pandhal', 'Valaikaapu', 'Reception']).map(c => `<span>${esc(c)}</span><i aria-hidden="true">✦</i>`).join(''),
};

/* ---------- countdown: takes the place of the home page on launch.domain until launch ---------- */
// The full home page is kept at /home/ (noindex, not linked). autoOpen: true opens it by itself at launch.at.
const launch = JSON.parse(read('data/launch.json'));
const counting = BASE === `https://${launch.domain}` && !(launch.autoOpen && Date.now() >= Date.parse(launch.at));
if (counting) {
  const slides = svc.services.filter(s => s.image);
  const body = fill(read('pages/countdown.html'), { launchAt: launch.at, launchText: esc(launch.text), launchOpen: launch.autoOpen ? '/home/' : '', slideCount: slides.length,
    slides: slides.map(s => `<article class="cd-slide"><div class="cd-slide__img">${pic(s.image, `${s.title} by Sivam Events & Decors, Thanjavur`, { sizes: '(min-width: 760px) 680px, 100vw' })}</div><div class="cd-slide__txt"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div></article>`).join('') });
  const head = fill(partial('head'), { title: 'Sivam Events &amp; Decors, Thanjavur | Opening soon', description: 'Wedding and event decoration in Thanjavur since 1998. Our new website opens soon. WhatsApp or call 98942 22958.', canonical: BASE + '/', ogImage: BASE + '/assets/img/og-cover.jpg', ogType: 'website', css: minCss + read('assets/css/countdown.css') + read('assets/css/opening.css'), robots: 'index,follow' });
  write('index.html', withBase(`<!DOCTYPE html><html lang="en-IN">${head}${ld(business)}</head><body class="is-countdown"><main id="main">${body}</main><script src="/assets/js/countdown.js?v=2" defer></script></body></html>`));
  write('assets/js/countdown.js', read('assets/js/countdown.js'));
}

const homePage = { title: 'Best Wedding Decoration in Thanjavur | Sivam Events & Decors, since 1998',
  description: 'Best wedding decoration in Thanjavur since 1998: wedding stage, manavarai, entrance, flower, church, car and birthday decoration, plus catering. WhatsApp or call 98942 22958.',
  body: fill(read('pages/home.html'), pageCtx), schema: [ld(business), faqLd, ld({ '@context': 'https://schema.org', '@type': 'WebSite', url: BASE + '/', name: site.name, inLanguage: 'en-IN' })], bodyClass: 'is-home' };
// launch-day opening: doors part and petals fall; replay any time with /?opening
homePage.schema.push(`<style>${read('assets/css/opening.css')}</style><script>${read('assets/js/opening.js')}</script>`);
// /home/ stays after launch: countdown pages still cached by browsers send visitors there.
if (BASE === `https://${launch.domain}`) page({ ...homePage, path: '/home/', canonical: '/', noindex: counting,
  // after launch the address bar shows the main address
  schema: [`<script>if(Date.now()>=${Date.parse(launch.at)})history.replaceState(null,'','/'+location.search+location.hash)</script>`, ...homePage.schema] });
if (!counting) page({ ...homePage, path: '/' });

page({ path: '/wedding-decoration-services-thanjavur/', title: 'Wedding Decoration Services in Thanjavur: Stage, Manavarai, Entrance | Sivam',
  description: 'Wedding stages, reception backdrops, welcome entrances, car decoration, garlands, catering and full event planning in Thanjavur and nearby towns.',
  body: fill(read('pages/services.html'), pageCtx), schema: [ld(business), crumbs([['Home', '/'], ['Services', '/wedding-decoration-services-thanjavur/']])] });

page({ path: '/journal/', title: 'Journal: Thanjavur Wedding Decoration Ideas & Guides | Sivam',
  description: 'Ideas, checklists and local guides for weddings and functions in Thanjavur: stage decoration, mahal planning, traditions and more.',
  body: fill(read('pages/journal.html'), pageCtx), schema: [crumbs([['Home', '/'], ['Journal', '/journal/']])] });

for (const p of posts) {
  const related = posts.filter(x => x !== p).slice(0, 2).map(postCard).join('');
  const body = fill(read('pages/post.html'), { ...pageCtx, title: esc(p.title), tag: esc(p.tag), date: fmtDate(p.date), iso: p.date, mins: readMins(p.body), lede: esc(p.description),
    cover: pic(p.cover, p.coverAlt || p.title, { eager: true, sizes: '(min-width: 1000px) 980px, 100vw', cls: 'post-cover__img' }), content: p.body, related });
  const art = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated || p.date,
    inLanguage: 'en-IN', mainEntityOfPage: BASE + p.url, image: BASE + (p.cover.startsWith('img:') ? `/assets/img/${p.cover.slice(4)}-1200.jpg` : p.cover), keywords: p.keywords,
    author: { '@type': 'Organization', name: site.name, url: BASE + '/' }, publisher: { '@id': BASE + '/#business' } };
  page({ path: p.url, title: `${p.title} | Sivam Events & Decors`, description: p.description, body, type: 'article',
    ogImage: p.cover.startsWith('img:') ? `/assets/img/${p.cover.slice(4)}-1200.jpg` : p.cover, schema: [ld(art), crumbs([['Home', '/'], ['Journal', '/journal/'], [p.title, p.url]])], bodyClass: 'is-post' });
}

write('services/index.html', withBase(`<!DOCTYPE html><html lang="en-IN"><head><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${BASE}/wedding-decoration-services-thanjavur/"><meta http-equiv="refresh" content="0; url=/wedding-decoration-services-thanjavur/"></head><body><a href="/wedding-decoration-services-thanjavur/">Wedding decoration services in Thanjavur</a></body></html>`));

const ICON = {
  pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 1.5V9h5.5M12 11v6m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  insta: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
const extLink = u => /^https?:/.test(u) && !u.startsWith(BASE);
page({ path: '/share/', title: 'Sivam Events & Decors, Thanjavur | Call, WhatsApp, brochure',
  description: 'Wedding and event decoration in Thanjavur since 1998. Call 98942 22958, WhatsApp us, download our decoration brochure, see our Instagram and find us on the map.',
  body: fill(read('pages/share.html'), { ...pageCtx, brochure: esc(links.brochure), brochureLabel: esc(links.brochureLabel || 'Download our brochure'), pdfIcon: ICON.pdf, instaIcon: ICON.insta,
    shareLinks: (links.links || []).filter(l => l.label && l.url).map(l => `<a class="card__btn" href="${esc(l.url)}"${extLink(l.url) ? ' target="_blank" rel="noopener"' : ''}>${ICON.link}<span>${esc(l.label)}</span></a>`).join('\n    '),
    serviceNames: svc.services.map(x => `<li>${esc(x.title)}</li>`).join('') }),
  schema: [ld(business)], ogImage: '/assets/video/sivam-decors-showreel-poster.webp', bodyClass: 'is-share' });

page({ path: '/404.html', title: 'Page not found | Sivam Events & Decors', description: 'This page could not be found.', body: fill(read('pages/404.html'), pageCtx), noindex: true, bodyClass: 'is-post' });

/* ---------- admin (not indexed, standalone) ---------- */
write('admin/index.html', withBase(fill(read('admin/index.html'), { css: minCss, ...site.github, base: BASE_PATH })));
copyFileSync(join(SRC, 'admin/admin.js'), join(OUT, 'admin/admin.js'));

/* ---------- js, sitemap, robots ---------- */
write('assets/js/analytics.js', read('assets/js/analytics.js'));
write('assets/js/main.js', read('assets/js/main.js').replace('__FORM_ENDPOINT__', site.formEndpoint));
const urls = counting ? [['/', '1.0', 'daily']] : [['/', '1.0', 'weekly'], ['/wedding-decoration-services-thanjavur/', '0.9', 'weekly'], ['/journal/', '0.7', 'weekly'], ...posts.map(p => [p.url, '0.6', 'monthly', p.updated || p.date])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(([u, pr, cf, lm]) => `<url><loc>${BASE}${u}</loc><lastmod>${lm || today}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`).join('')}</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
console.log(`Built ${posts.length} posts, ${svc.services.length} services → dist/ (base ${BASE})`);
