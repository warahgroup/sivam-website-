/* Sivam services admin: edits src/data/services.json and uploads pictures by committing to GitHub. */
(() => {
  const $ = s => document.querySelector(s);
  const main = $('main'), OWNER = main.dataset.owner, REPO = main.dataset.repo;
  const DATA_PATH = 'src/data/services.json', UP_DIR = 'src/assets/uploads';
  let state = { categories: [], services: [] }, pending = new Map(), editing = null, curImg = '', changes = 0;
  const tok = $('#tok'), br = $('#br'), cstatus = $('#cstatus');
  tok.value = localStorage.getItem('sivam-gh-token') || ''; br.value = localStorage.getItem('sivam-gh-branch') || br.value;

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'card';
  const status = (m, cls = '') => { cstatus.textContent = m; cstatus.className = 'status ' + cls; };
  const thumb = ref => !ref ? '' : ref.startsWith('img:') ? `/assets/img/${ref.slice(4)}-640.webp` : pending.has(ref) ? pending.get(ref).url : ref;
  const b64 = str => btoa(unescape(encodeURIComponent(str)));
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
  const mark = () => { changes++; $('#dcount').textContent = changes; $('#dirty').classList.add('on'); };

  async function gh(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, { ...opts, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${tok.value.trim()}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
    if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => ({}))).message || r.statusText}`);
    return r.json();
  }

  async function load() {
    try {
      if (tok.value.trim()) {
        status('Connecting…');
        const repo = await gh('');
        if (!repo.permissions?.push) throw new Error('This token cannot write to the repository.');
        const f = await gh(`/contents/${DATA_PATH}?ref=${encodeURIComponent(br.value)}`);
        state = JSON.parse(unb64(f.content));
        localStorage.setItem('sivam-gh-token', tok.value.trim()); localStorage.setItem('sivam-gh-branch', br.value);
        status(`Connected to ${OWNER}/${REPO} (${br.value}).`, 'ok');
      } else {
        state = await (await fetch('/data/services.json', { cache: 'no-store' })).json();
        status('Loaded the live cards. Add a token to publish.', '');
      }
    } catch (e) { status(e.message, 'bad'); try { state = await (await fetch('/data/services.json')).json(); } catch {} }
    changes = 0; pending.clear(); $('#dirty').classList.remove('on'); render();
  }

  function render() {
    const cat = $('#cat'), cur = cat.value;
    cat.innerHTML = state.categories.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="__new">+ New category…</option>';
    if (cur && [...cat.options].some(o => o.value === cur)) cat.value = cur;
    $('#cards').innerHTML = state.services.map((s, i) => `<article class="ac${s._new ? ' is-new' : ''}">
      <div class="ac__img">${s.image ? `<img src="${esc(thumb(s.image))}" alt="">` : 'No picture'}</div>
      <div class="ac__b"><p class="label">${esc(s.category)}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>
      <div class="ac__t"><button data-a="up" data-i="${i}" aria-label="Move up">↑</button><button data-a="down" data-i="${i}" aria-label="Move down">↓</button><button data-a="edit" data-i="${i}">Edit</button><button data-a="del" data-i="${i}">Delete</button></div></article>`).join('');
  }

  $('#cat').addEventListener('change', e => { $('#newCatWrap').hidden = e.target.value !== '__new'; });

  // resize the picture in the browser so uploads stay small and fast
  $('#pic').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    const bmp = await createImageBitmap(file); const w = Math.min(1400, bmp.width), h = Math.round(bmp.height * w / bmp.width);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/webp', .82));
    const name = `${slug($('#title').value || file.name.replace(/\.\w+$/, ''))}-${Date.now().toString(36)}.webp`;
    const ref = `/assets/uploads/${name}`, url = URL.createObjectURL(blob);
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
    pending.set(ref, { path: `${UP_DIR}/${name}`, data, url, w, h }); curImg = ref;
    $('#prev').innerHTML = `<img src="${url}" alt="">`;
  });
  $('#clearPic').addEventListener('click', () => { curImg = ''; $('#pic').value = ''; $('#prev').textContent = 'No picture'; });

  const resetForm = () => { editing = null; curImg = ''; $('#cardForm').reset(); $('#prev').textContent = 'No picture'; $('#ftitle').textContent = '2 · Add a service card'; $('#saveLbl').textContent = 'Add card'; $('#cancelEdit').hidden = true; $('#newCatWrap').hidden = true; };
  $('#cancelEdit').addEventListener('click', resetForm);

  $('#cardForm').addEventListener('submit', e => {
    e.preventDefault();
    let category = $('#cat').value;
    if (category === '__new') { category = $('#newCat').value.trim(); if (!category) return $('#newCat').focus(); if (!state.categories.includes(category)) state.categories.push(category); }
    const card = { id: editing?.id || `${slug($('#title').value)}-${Date.now().toString(36)}`, category, title: $('#title').value.trim(), text: $('#text').value.trim(), image: curImg, _new: true };
    if (!card.title || !card.text) return;
    if (editing) state.services[state.services.indexOf(editing)] = card; else state.services.unshift(card);
    mark(); resetForm(); render(); $('#cat').value = category;
  });

  $('#cards').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const i = +b.dataset.i, s = state.services[i];
    if (b.dataset.a === 'del') { if (!confirm(`Delete “${s.title}”?`)) return; state.services.splice(i, 1); }
    if (b.dataset.a === 'up' && i > 0) [state.services[i - 1], state.services[i]] = [s, state.services[i - 1]];
    if (b.dataset.a === 'down' && i < state.services.length - 1) [state.services[i + 1], state.services[i]] = [s, state.services[i + 1]];
    if (b.dataset.a === 'edit') {
      editing = s; curImg = s.image || ''; $('#cat').value = s.category; $('#title').value = s.title; $('#text').value = s.text;
      $('#prev').innerHTML = s.image ? `<img src="${esc(thumb(s.image))}" alt="">` : 'No picture';
      $('#ftitle').textContent = '2 · Edit card'; $('#saveLbl').textContent = 'Save card'; $('#cancelEdit').hidden = false;
      $('#editor').scrollIntoView({ behavior: 'smooth' }); return;
    }
    mark(); render();
  });

  const clean = () => ({ categories: state.categories.filter(c => state.services.some(s => s.category === c) || true), services: state.services.map(({ _new, ...s }) => s) });

  $('#dl').addEventListener('click', () => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(clean(), null, 2)], { type: 'application/json' })), download: 'services.json' }); a.click();
  });

  // one commit with the JSON and every new picture (GitHub git data API)
  $('#publish').addEventListener('click', async () => {
    if (!tok.value.trim()) { status('Add your GitHub token first (step 1).', 'bad'); tok.focus(); return; }
    const btn = $('#publish'); btn.disabled = true; btn.querySelector('span').textContent = 'Publishing…';
    try {
      const branch = br.value;
      const ref = await gh(`/git/ref/heads/${encodeURIComponent(branch)}`); const head = await gh(`/git/commits/${ref.object.sha}`);
      const used = new Set(state.services.map(s => s.image));
      const files = [{ path: DATA_PATH, content: JSON.stringify(clean(), null, 2) + '\n', encoding: 'utf-8' },
        ...[...pending].filter(([k]) => used.has(k)).map(([, v]) => ({ path: v.path, content: v.data, encoding: 'base64' }))];
      const tree = [];
      for (const f of files) { const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.content, encoding: f.encoding }) }); tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha }); }
      const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
      const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: `Update services from admin (${changes} change${changes > 1 ? 's' : ''})`, tree: t.sha, parents: [head.sha] }) });
      await gh(`/git/refs/heads/${encodeURIComponent(branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
      state.services.forEach(s => delete s._new); pending.clear(); changes = 0; $('#dirty').classList.remove('on'); render();
      status('Published. The website will update in a minute or two.', 'ok');
    } catch (e) { status(`Publish failed: ${e.message}`, 'bad'); }
    finally { btn.disabled = false; btn.querySelector('span').textContent = 'Publish to website'; }
  });

  $('#connectBtn').addEventListener('click', load);
  $('#forget').addEventListener('click', () => { localStorage.removeItem('sivam-gh-token'); tok.value = ''; status('Token removed from this browser.'); });
  addEventListener('beforeunload', e => { if (changes) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();
