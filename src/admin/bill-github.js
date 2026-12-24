/* Keeps bills in a separate PRIVATE GitHub repository, reached with the token already used by the admin page.
   Refuses to write anywhere that is not private: the website's own repository is public. */
const REPO = 'sivam-bills', FILE = 'bills.json';

/** Returns true when stored, false when there is no private store to use yet. merge(remote) gives the new list, or null when nothing changed. */
export async function syncRecords({ owner, token, merge }) {
  const api = async (path, body) => {
    const r = await fetch(`https://api.github.com/repos/${owner}/${REPO}${path}`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}) });
    if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).message || r.statusText), { status: r.status });
    return r.json();
  };
  let repo;
  try { repo = await api(''); } catch (e) { if (e.status === 404 || e.status === 403) return false; throw e; }
  if (repo.private !== true) throw new Error(`${REPO} is public, so bills are not sent there. Make it private first`);
  for (let attempt = 0; ; attempt++) {
    let sha, remote = [];
    try {
      sha = (await api(`/contents/${FILE}`)).sha;
      const raw = atob((await api(`/git/blobs/${sha}`)).content.replace(/\n/g, '')); // blobs have no 1 MB limit
      remote = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    } catch (e) { if (e.status !== 404) throw e; }
    const next = merge(remote);
    if (!next) return true;
    let bin = ''; for (const x of new TextEncoder().encode(JSON.stringify(next, null, 1))) bin += String.fromCharCode(x);
    try { await api(`/contents/${FILE}`, { message: 'Update bills', content: btoa(bin), ...(sha ? { sha } : {}) }); return true; }
    catch (e) { if ((e.status !== 409 && e.status !== 422) || attempt > 2) throw e; } // saved from another device meanwhile: read again
  }
}
