/* Sivam website admin: edits services, journal posts, site images/video and Instagram reels,
   then publishes everything as one commit to GitHub. The host rebuilds the site on every push. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const main = $('main'), OWNER = main.dataset.owner, REPO = main.dataset.repo, B = document.documentElement.dataset.base || '';
  const P = { services: 'src/data/services.json', media: 'src/data/media.json', ig: 'src/data/instagram.json', links: 'src/data/links.json', blog: 'src/blog', up: 'src/assets/uploads' };
  const D = { services: null, media: null, ig: null, links: null, posts: [] };
  const dirty = new Set();            // 'services' | 'media' | 'ig' | 'post:<slug>'
  const files = new Map();            // repo path -> { content, encoding, url }
  const deletes = new Set();          // repo paths to remove
  let changes = 0;
  const tok = $('#tok'), br = $('#br'), cstatus = $('#cstatus');
  try { tok.value = localStorage.getItem('sivam-gh-token') || ''; br.value = localStorage.getItem('sivam-gh-branch') || br.value; } catch {}

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'item';
  const stamp = () => Date.now().toString(36);
  const status = (m, cls = '') => { cstatus.textContent = m; cstatus.className = 'status ' + cls; };
  const b64 = str => btoa(unescape(encodeURIComponent(str)));
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
  const pathOfRef = ref => 'src' + ref; // '/assets/uploads/x.webp' -> 'src/assets/uploads/x.webp'
  const thumb = ref => {
    if (!ref) return '';
    if (ref.startsWith("img:")) return `${B}/assets/img/${ref.slice(4)}-1200.jpg`;
    const f = files.get(pathOfRef(ref)); if (f?.url) return f.url;
    return /^https?:/.test(ref) ? ref : B + ref;
  };
  const mark = key => { dirty.add(key); changes++; $('#dcount').textContent = changes; $('#dirty').classList.add('on'); };

  /* ---------- GitHub ---------- */
  async function gh(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, { ...opts, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${tok.value.trim()}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
    if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).message || r.statusText}`);
    return r.json();
  }
  const ghFile = async p => unb64((await gh(`/contents/${p}?ref=${encodeURIComponent(br.value)}`)).content);
  const parsePost = (name, raw) => { const i = raw.indexOf('\n---\n'); const m = JSON.parse(raw.slice(0, i)); return { ...m, slug: name.replace(/\.md$/, ''), md: raw.slice(i + 5).trim() }; };

  async function load() {
    try {
      if (tok.value.trim()) {
        status('Connecting…');
        const repo = await gh('');
        if (!repo.permissions?.push) throw new Error('This token cannot write to the repository.');
        D.services = JSON.parse(await ghFile(P.services)); D.media = JSON.parse(await ghFile(P.media)); D.ig = JSON.parse(await ghFile(P.ig)); D.links = JSON.parse(await ghFile(P.links));
        const list = (await gh(`/contents/${P.blog}?ref=${encodeURIComponent(br.value)}`)).filter(f => f.name.endsWith('.md'));
        D.posts = await Promise.all(list.map(async f => parsePost(f.name, await ghFile(`${P.blog}/${f.name}`))));
        try { localStorage.setItem('sivam-gh-token', tok.value.trim()); localStorage.setItem('sivam-gh-branch', br.value); } catch {}
        status(`Connected to ${OWNER}/${REPO} (${br.value}).`, 'ok');
      } else await loadPublic('Showing the live website. Add a token to publish.');
    } catch (e) { status(e.message, 'bad'); if (!D.services) await loadPublic(''); }
    dirty.clear(); files.clear(); deletes.clear(); changes = 0; $('#dirty').classList.remove('on');
    D.posts.sort((a, b) => b.date.localeCompare(a.date)); renderAll();
  }
  async function loadPublic(msg) {
    const get = n => fetch(`${B}/data/${n}.json`, { cache: 'no-store' }).then(r => r.json());
    [D.services, D.media, D.ig, D.posts, D.links] = await Promise.all([get('services'), get('media'), get('instagram'), get('posts'), get('links')]);
    if (msg) status(msg);
  }

  /* ---------- uploads ---------- */
  const readB64 = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
  async function uploadImage(file, hint, max = 1600) {
    const bmp = await createImageBitmap(file); const w = Math.min(max, bmp.width), h = Math.round(bmp.height * w / bmp.width);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/webp', .82));
    const name = `${slug(hint || file.name.replace(/\.\w+$/, '')).slice(0, 50)}-${w}x${h}-${stamp()}.webp`;
    files.set(`${P.up}/${name}`, { content: await readB64(blob), encoding: 'base64', url: URL.createObjectURL(blob) });
    return `/assets/uploads/${name}`;
  }
  async function uploadVideo(file) {
    if (file.size > 40 * 1024 * 1024) throw new Error('Video is larger than 40 MB. Please compress it first.');
    const name = `${slug(file.name.replace(/\.\w+$/, ''))}-${stamp()}.mp4`;
    files.set(`${P.up}/${name}`, { content: await readB64(file), encoding: 'base64', url: URL.createObjectURL(file) });
    return `/assets/uploads/${name}`;
  }

  /* ---------- tabs ---------- */
  $$('.tab').forEach(t => t.addEventListener('click', () => {
    $$('.tab').forEach(x => x.setAttribute('aria-selected', x === t));
    $$('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== t.dataset.tab; });
  }));

  /* ---------- services ---------- */
  let editing = null, curImg = '';
  function renderServices() {
    const cat = $('#cat'), cur = cat.value, S = D.services;
    cat.innerHTML = S.categories.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="__new">+ New category…</option>';
    if (cur && [...cat.options].some(o => o.value === cur)) cat.value = cur;
    $('#cards').innerHTML = S.services.map((s, i) => `<article class="ac${s._new ? ' is-new' : ''}">
      <div class="ac__img">${s.image ? `<img src="${esc(thumb(s.image))}" alt="">` : 'No picture'}</div>
      <div class="ac__b"><p class="label">${esc(s.category)}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>
      <div class="ac__t"><button data-a="up" data-i="${i}" aria-label="Move up">↑</button><button data-a="down" data-i="${i}" aria-label="Move down">↓</button><button data-a="edit" data-i="${i}">Edit</button><button data-a="del" data-i="${i}">Delete</button></div></article>`).join('');
  }
  $('#cat').addEventListener('change', e => { $('#newCatWrap').hidden = e.target.value !== '__new'; });
  $('#pic').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; curImg = await uploadImage(f, $('#title').value); $('#prev').innerHTML = `<img src="${thumb(curImg)}" alt="">`; });
  $('#clearPic').addEventListener('click', () => { curImg = ''; $('#pic').value = ''; $('#prev').textContent = 'No picture'; });
  const resetSvc = () => { editing = null; curImg = ''; $('#cardForm').reset(); $('#prev').textContent = 'No picture'; $('#ftitle').textContent = 'Add a service card'; $('#saveLbl').textContent = 'Add card'; $('#cancelEdit').hidden = true; $('#newCatWrap').hidden = true; };
  $('#cancelEdit').addEventListener('click', resetSvc);
  $('#cardForm').addEventListener('submit', e => {
    e.preventDefault(); const S = D.services;
    let category = $('#cat').value;
    if (category === '__new') { category = $('#newCat').value.trim(); if (!category) return $('#newCat').focus(); if (!S.categories.includes(category)) S.categories.push(category); }
    const card = { id: editing?.id || `${slug($('#title').value)}-${stamp()}`, category, title: $('#title').value.trim(), text: $('#text').value.trim(), image: curImg, _new: true };
    if (!card.title || !card.text) return;
    if (editing) S.services[S.services.indexOf(editing)] = card; else S.services.unshift(card);
    mark('services'); resetSvc(); renderServices(); $('#cat').value = category;
  });
  $('#cards').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const L = D.services.services, i = +b.dataset.i, s = L[i];
    if (b.dataset.a === 'del') { if (!confirm(`Delete “${s.title}”?`)) return; L.splice(i, 1); }
    if (b.dataset.a === 'up' && i > 0) [L[i - 1], L[i]] = [s, L[i - 1]];
    if (b.dataset.a === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [s, L[i + 1]];
    if (b.dataset.a === 'edit') {
      editing = s; curImg = s.image || ''; $('#cat').value = s.category; $('#title').value = s.title; $('#text').value = s.text;
      $('#prev').innerHTML = s.image ? `<img src="${esc(thumb(s.image))}" alt="">` : 'No picture';
      $('#ftitle').textContent = 'Edit card'; $('#saveLbl').textContent = 'Save card'; $('#cancelEdit').hidden = false;
      $('#svcEditor').scrollIntoView({ behavior: 'smooth' }); return;
    }
    mark('services'); renderServices();
  });

  /* ---------- journal ---------- */
  let editPost = null, postCover = '';
  function renderPosts() {
    $('#posts').innerHTML = D.posts.map((p, i) => `<div class="prow"><img src="${esc(thumb(p.cover))}" alt=""><div><h3>${esc(p.title)}${p.draft ? ' <span class="label">· draft</span>' : ''}</h3><p>${esc(p.date)} · ${esc(p.tag || '')} · /journal/${esc(p.slug)}/</p></div>
      <div class="actions"><button class="btn btn--ghost" data-pe="${i}"><span>Edit</span></button><button class="btn btn--ghost" data-pd="${i}"><span>Delete</span></button></div></div>`).join('') || '<p class="help">No posts yet.</p>';
  }
  const resetPost = () => { editPost = null; postCover = ''; $('#postForm').reset(); $('#p_date').value = new Date().toLocaleDateString('en-CA'); $('#p_prev').textContent = 'No picture'; $('#ptitle').textContent = 'Write a new post'; $('#psave').textContent = 'Add post'; $('#pcancel').hidden = true; };
  $('#pcancel').addEventListener('click', resetPost);
  $('#p_cover').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; postCover = await uploadImage(f, $('#p_title').value || 'journal'); $('#p_prev').innerHTML = `<img src="${thumb(postCover)}" alt="">`; });
  $('#posts').addEventListener('click', e => {
    const ed = e.target.closest('[data-pe]'), del = e.target.closest('[data-pd]');
    if (ed) {
      const p = editPost = D.posts[+ed.dataset.pe]; postCover = p.cover || '';
      $('#p_title').value = p.title; $('#p_tag').value = p.tag || ''; $('#p_date').value = p.date; $('#p_desc').value = p.description || ''; $('#p_keys').value = p.keywords || ''; $('#p_body').value = p.md; $('#p_draft').checked = !!p.draft;
      $('#p_prev').innerHTML = p.cover ? `<img src="${esc(thumb(p.cover))}" alt="">` : 'No picture';
      $('#ptitle').textContent = 'Edit post'; $('#psave').textContent = 'Save post'; $('#pcancel').hidden = false; $('#postEditor').scrollIntoView({ behavior: 'smooth' });
    }
    if (del) {
      const i = +del.dataset.pd, p = D.posts[i]; if (!confirm(`Delete “${p.title}”?`)) return;
      D.posts.splice(i, 1); const path = `${P.blog}/${p.slug}.md`; files.delete(path); deletes.add(path); mark('post:' + p.slug); renderPosts();
    }
  });
  $('#postForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!postCover) { alert('Please add a cover picture.'); return; }
    const p = { title: $('#p_title').value.trim(), description: $('#p_desc').value.trim(), date: $('#p_date').value, tag: $('#p_tag').value.trim() || 'Notes', cover: postCover, coverAlt: $('#p_title').value.trim(), keywords: $('#p_keys').value.trim(), ...($('#p_draft').checked ? { draft: true } : {}) };
    const s = editPost?.slug || slug(p.title); const md = $('#p_body').value.trim();
    if (!editPost && D.posts.some(x => x.slug === s)) { alert('A post with this title already exists.'); return; }
    const path = `${P.blog}/${s}.md`; deletes.delete(path);
    files.set(path, { content: `${JSON.stringify(p, null, 2)}\n---\n${md}\n`, encoding: 'utf-8' });
    const full = { ...p, slug: s, md };
    if (editPost) D.posts[D.posts.indexOf(editPost)] = full; else D.posts.unshift(full);
    mark('post:' + s); resetPost(); renderPosts();
  });

  /* ---------- site images & video ---------- */
  const SLOTS = [
    ['heroVideo', 'Home: hero video (plays muted, on loop; vertical MP4)', 'video'], ['heroPoster', 'Home: picture shown while the video loads (vertical)'],
    ['about1', 'Home: Our story, large arch photo'], ['about2', 'Home: Our story, small photo'], ['book', 'Home: Talk to us photo'],
    ['servicesHero', 'Services page: top banner'], ['journalHero', 'Journal page: top banner']];
  function renderMedia() {
    const M = D.media;
    $('#slots').innerHTML = SLOTS.map(([k, label, kind]) => `<article class="ac"><div class="ac__img${k.startsWith('hero') ? ' ac__img--tall' : ''}">${kind === 'video' ? `<video src="${esc(thumb(M[k]))}" muted playsinline controls preload="metadata"></video>` : M[k] ? `<img src="${esc(thumb(M[k]))}" alt="">` : 'Empty'}</div>
      <div class="ac__b"><p class="label">${esc(label)}</p></div>
      <div class="ac__t"><label>Replace…<input type="file" data-slot="${k}" accept="${kind === 'video' ? 'video/mp4' : 'image/*'}"></label></div></article>`).join('');
    const albums = [...new Set(M.gallery.map(g => g.album).filter(Boolean))];
    $('#albums').innerHTML = albums.map(a => `<option value="${esc(a)}">`).join('');
    $('#gallery').innerHTML = M.gallery.map((g, i) => `<article class="ac"><div class="ac__img"><img src="${esc(thumb(g.image))}" alt=""></div>
      <div class="ac__b"><p class="label">Photo ${i + 1}</p><input value="${esc(g.album || '')}" data-alb="${i}" list="albums" placeholder="Album, e.g. Stage" aria-label="Album"><input value="${esc(g.caption)}" data-cap="${i}" aria-label="Description"></div>
      <div class="ac__t"><button data-g="up" data-i="${i}">↑</button><button data-g="down" data-i="${i}">↓</button><label>Replace<input type="file" data-gi="${i}" accept="image/*"></label><button data-g="del" data-i="${i}">Delete</button></div></article>`).join('');
  }
  $('#slots').addEventListener('change', async e => {
    const k = e.target.dataset.slot, f = e.target.files?.[0]; if (!k || !f) return;
    try { D.media[k] = k === 'heroVideo' ? await uploadVideo(f) : await uploadImage(f, k, k === 'heroPoster' ? 1080 : 1800); mark('media'); renderMedia(); } catch (err) { alert(err.message); }
  });
  $('#gallery').addEventListener('change', async e => {
    const i = e.target.dataset.gi, f = e.target.files?.[0];
    if (i != null && f) { D.media.gallery[+i].image = await uploadImage(f, D.media.gallery[+i].caption, 1800); mark('media'); renderMedia(); }
    if (e.target.dataset.cap != null) { D.media.gallery[+e.target.dataset.cap].caption = e.target.value; mark('media'); }
    if (e.target.dataset.alb != null) { D.media.gallery[+e.target.dataset.alb].album = e.target.value.trim(); mark('media'); }
  });
  $('#gallery').addEventListener('click', e => {
    const b = e.target.closest('button[data-g]'); if (!b) return; const L = D.media.gallery, i = +b.dataset.i;
    if (b.dataset.g === 'del') { if (!confirm('Remove this photo from the gallery?')) return; L.splice(i, 1); }
    if (b.dataset.g === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (b.dataset.g === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    mark('media'); renderMedia();
  });
  $('#galAdd').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; D.media.gallery.unshift({ image: await uploadImage(f, 'gallery', 1800), album: D.media.gallery[0]?.album || 'Stage', caption: 'New decoration' }); e.target.value = ''; mark('media'); renderMedia(); });

  /* ---------- instagram reels ---------- */
  function renderReels() {
    $('#reels').innerHTML = D.ig.reels.map((r, i) => `<article class="ac"><div class="ac__img ac__img--tall">${r.thumb ? `<img src="${esc(thumb(r.thumb))}" alt="">` : 'No cover'}</div>
      <div class="ac__b"><input value="${esc(r.url)}" data-rf="url" data-i="${i}" placeholder="https://www.instagram.com/reel/…" aria-label="Reel link">
      <input value="${esc(r.caption || '')}" data-rf="caption" data-i="${i}" placeholder="Caption" aria-label="Caption">
      <input value="${r.views ?? ''}" data-rf="views" data-i="${i}" inputmode="numeric" placeholder="Views, e.g. 12400" aria-label="Views"></div>
      <div class="ac__t"><button data-r="up" data-i="${i}">↑</button><button data-r="down" data-i="${i}">↓</button><label>Cover<input type="file" data-ri="${i}" accept="image/*"></label><button data-r="del" data-i="${i}">Delete</button></div></article>`).join('');
  }
  $('#reels').addEventListener('change', async e => {
    const t = e.target, i = +t.dataset.i;
    if (t.dataset.rf) { const v = t.value.trim(); D.ig.reels[i][t.dataset.rf] = t.dataset.rf === 'views' ? (v === '' ? null : Number(v.replace(/[^\d]/g, ''))) : v; mark('ig'); }
    if (t.dataset.ri != null && t.files?.[0]) { D.ig.reels[+t.dataset.ri].thumb = await uploadImage(t.files[0], 'reel', 720); mark('ig'); renderReels(); }
  });
  $('#reels').addEventListener('click', e => {
    const b = e.target.closest('button[data-r]'); if (!b) return; const L = D.ig.reels, i = +b.dataset.i;
    if (b.dataset.r === 'del') { if (!confirm('Remove this reel?')) return; L.splice(i, 1); }
    if (b.dataset.r === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (b.dataset.r === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    mark('ig'); renderReels();
  });
  $('#reelAdd').addEventListener('click', () => { D.ig.reels.unshift({ url: `https://www.instagram.com/${D.ig.profile}/reels/`, thumb: '', views: null, caption: '' }); mark('ig'); renderReels(); });

  /* ---------- share page: brochure + link buttons ---------- */
  function renderLinks() {
    const L = D.links; if (!L) return;
    $('#brochureNow').href = thumb(L.brochure); $('#brochureLabel').value = L.brochureLabel || '';
    $('#links').innerHTML = (L.links || []).map((l, i) => `<article class="ac"><div class="ac__b"><p class="label">Button ${i + 1}</p>
      <input value="${esc(l.label)}" data-lf="label" data-i="${i}" placeholder="Button text" aria-label="Button text">
      <input value="${esc(l.url)}" data-lf="url" data-i="${i}" placeholder="https://…" aria-label="Link"></div>
      <div class="ac__t"><button data-l="up" data-i="${i}">↑</button><button data-l="down" data-i="${i}">↓</button><button data-l="del" data-i="${i}">Delete</button></div></article>`).join('');
  }
  $('#links').addEventListener('change', e => { const t = e.target; if (!t.dataset.lf) return; D.links.links[+t.dataset.i][t.dataset.lf] = t.value.trim(); mark('links'); });
  $('#links').addEventListener('click', e => {
    const b = e.target.closest('button[data-l]'); if (!b) return; const L = D.links.links, i = +b.dataset.i;
    if (b.dataset.l === 'del') { if (!confirm('Remove this button?')) return; L.splice(i, 1); }
    if (b.dataset.l === 'up' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (b.dataset.l === 'down' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    mark('links'); renderLinks();
  });
  $('#linkAdd').addEventListener('click', () => { (D.links.links ||= []).push({ label: 'New link', url: 'https://' }); mark('links'); renderLinks(); });
  $('#brochureLabel').addEventListener('change', e => { D.links.brochureLabel = e.target.value.trim(); mark('links'); });
  $('#brochureUp').addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 25 * 1024 * 1024) { alert('This PDF is larger than 25 MB. Please make it smaller first.'); return; }
    const name = `${slug(f.name.replace(/\.pdf$/i, '')).slice(0, 50)}-${stamp()}.pdf`;
    files.set(`src/assets/brochure/${name}`, { content: await readB64(f), encoding: 'base64', url: URL.createObjectURL(f) });
    D.links.brochure = `/assets/brochure/${name}`; e.target.value = ''; mark('links'); renderLinks();
  });

  function renderAll() { renderServices(); renderPosts(); renderMedia(); renderReels(); renderLinks(); resetPost(); }

  /* ---------- publish: one commit ---------- */
  const usedRefs = () => JSON.stringify([D.services, D.media, D.ig, D.links]) + D.posts.map(p => p.cover).join(' ');
  $('#publish').addEventListener('click', async () => {
    if (!tok.value.trim()) { status('Add your GitHub token first (Connect, at the top).', 'bad'); tok.focus(); scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const btn = $('#publish'); btn.disabled = true; btn.querySelector('span').textContent = 'Publishing…';
    try {
      const strip = o => JSON.parse(JSON.stringify(o, (k, v) => (k === '_new' ? undefined : v)));
      const out = [];
      if (dirty.has('services')) out.push([P.services, JSON.stringify(strip(D.services), null, 2) + '\n', 'utf-8']);
      if (dirty.has('media')) out.push([P.media, JSON.stringify(D.media, null, 2) + '\n', 'utf-8']);
      if (dirty.has('ig')) out.push([P.ig, JSON.stringify(D.ig, null, 2) + '\n', 'utf-8']);
      if (dirty.has('links')) out.push([P.links, JSON.stringify(D.links, null, 2) + '\n', 'utf-8']);
      const refs = usedRefs();
      for (const [path, f] of files) {
        if (path.startsWith(P.up) && !refs.includes(path.slice(3))) continue; // uploaded then replaced again: skip
        out.push([path, f.content, f.encoding]);
      }
      const ref = await gh(`/git/ref/heads/${encodeURIComponent(br.value)}`); const head = await gh(`/git/commits/${ref.object.sha}`);
      const tree = [];
      for (const [path, content, encoding] of out) { const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content, encoding }) }); tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha }); }
      for (const path of deletes) tree.push({ path, mode: '100644', type: 'blob', sha: null });
      const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
      const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: `Update website from admin (${changes} change${changes > 1 ? 's' : ''})`, tree: t.sha, parents: [head.sha] }) });
      await gh(`/git/refs/heads/${encodeURIComponent(br.value)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
      D.services.services.forEach(s => delete s._new); dirty.clear(); files.clear(); deletes.clear(); changes = 0; $('#dirty').classList.remove('on'); renderAll();
      status('Published. The website will update in about a minute.', 'ok');
    } catch (e) { status(`Publish failed: ${e.message}`, 'bad'); }
    finally { btn.disabled = false; btn.querySelector('span').textContent = 'Publish to website'; }
  });

  $('#connectBtn').addEventListener('click', load);
  $('#forget').addEventListener('click', () => { try { localStorage.removeItem('sivam-gh-token'); } catch {} tok.value = ''; status('Token removed from this browser.'); });
  addEventListener('beforeunload', e => { if (changes) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();
