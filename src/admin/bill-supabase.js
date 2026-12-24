/* Keeps bills in the owner's Supabase project (table and rules: supabase/bills.sql). The page is public, so it holds only
   the project URL and the publishable key; the rows open only after signing in, enforced by the database itself. */
const SESSION = 'sivam-bill-session';
let base = '', key = '';
let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION)); } catch {}
const keepSession = s => {
  session = s && { url: base, access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in - 60) * 1000, email: s.user?.email || session?.email || '' };
  if (session) localStorage.setItem(SESSION, JSON.stringify(session)); else localStorage.removeItem(SESSION);
};

/** Returns a message when the two values cannot be right, otherwise ''. Stops a secret key from ever being saved here. */
export function checkSetup(url, k) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) return 'The project URL should look like https://abcd1234.supabase.co';
  let role = ''; try { role = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch {}
  if (/^sb_secret_/.test(k) || role === 'service_role') return 'That is the secret key. Never paste it on a website. Copy the publishable key instead.';
  if (!/^sb_publishable_/.test(k) && role !== 'anon') return 'The key should start with sb_publishable_';
  return '';
}
export const tidyURL = u => u.trim().replace(/\/+(rest\/v1\/?)?$/, '');
export function configure(url, k) { base = url; key = k; if (session && session.url !== url) keepSession(null); }
export const configured = () => !!(base && key);
export const signedIn = () => configured() && !!session;
export const who = () => session?.email || '';

async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
  let r;
  try { r = await fetch(base + path, { method, cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw new Error('Could not reach Supabase. Check the internet, or open supabase.com and press Resume if the project is paused'); }
  const text = await r.text(); let out = null; try { out = JSON.parse(text); } catch {}
  if (!r.ok) throw Object.assign(new Error(out?.msg || out?.error_description || out?.message || `Supabase error ${r.status}`), { status: r.status, code: out?.error_code || out?.code });
  return out;
}

export async function signIn(email, password) {
  try { keepSession(await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); }
  catch (e) { throw e.code === 'invalid_credentials' ? new Error('Wrong email or password.') : e; }
}
export async function signOut() {
  try { await request('/auth/v1/logout?scope=local', { method: 'POST', token: session?.access }); } catch {} // signing out here must work offline too
  keepSession(null);
}
/** A refresh token works once, so only one tab may use it at a time. */
const token = () => navigator.locks.request('sivam-bill-session', async () => {
  try { session = JSON.parse(localStorage.getItem(SESSION)); } catch {}
  if (session && Date.now() < session.until) return session.access;
  if (!session) throw new Error('Please sign in again.');
  try { keepSession(await request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh } })); }
  catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { keepSession(null); throw new Error('Please sign in again.'); } throw e; }
  return session.access;
});

const PAGE = 500;
/** Reads all records and gives them to merge(); what it returns is written back. */
export async function syncRecords(merge) {
  const t = await token(), remote = [];
  try {
    for (;;) {
      const rows = await request(`/rest/v1/bills?select=data&order=id&limit=${PAGE}&offset=${remote.length}`, { token: t });
      remote.push(...rows.map(r => r.data)); if (rows.length < PAGE) break;
    }
    const changed = merge(remote);
    for (let i = 0; i < changed.length; i += PAGE)
      await request('/rest/v1/bills?on_conflict=user_id,id', { method: 'POST', token: t, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: changed.slice(i, i + PAGE).map(b => ({ id: b.id, data: b, updated_at: b.updatedAt })) });
  } catch (e) { throw e.code === 'PGRST205' || e.code === '42P01' ? new Error('The bills table is missing. Run the SQL setup in Supabase first') : e; }
}
