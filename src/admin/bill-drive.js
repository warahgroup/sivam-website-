/* Keeps bills in the owner's own Google Drive, in a folder "Sivam Bills". The drive.file permission lets this
   page see only the files it created. The sign-in lasts about an hour, stays in memory and is never stored. */
const GIS = 'https://accounts.google.com/gsi/client', API = 'https://www.googleapis.com/drive/v3', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
let clientId = '', client, token = '', expires = 0, pending = null, folder = '';

let gis;
/** Loads Google's sign-in script ahead of the tap, because a phone blocks a sign-in window that opens late. */
export function prepare(id) {
  if (id !== clientId) { clientId = id; client = null; token = ''; folder = ''; }
  if (!id) return Promise.resolve();
  return gis ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: GIS, onload: ok, onerror: () => { gis = null; no(new Error('Could not reach Google. Check the internet connection.')); } })));
}
export const connected = () => !!token && Date.now() < expires;

/** Call straight from a tap. Opens Google's window only when the sign-in has run out. */
export function connect() {
  if (connected()) return Promise.resolve();
  if (pending) return pending;
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error('Google sign-in is still loading. Try again in a moment.'));
  pending = new Promise((ok, no) => {
    client ||= google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: 'https://www.googleapis.com/auth/drive.file', prompt: '', callback: r => client.done(r), error_callback: e => client.fail(e) });
    client.done = r => {
      if (r.error) return no(new Error(r.error_description || r.error));
      if (!google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.file')) return no(new Error('Drive permission was not ticked. Connect again and allow it.'));
      token = r.access_token; expires = Date.now() + (Number(r.expires_in) - 60) * 1000; ok();
    };
    client.fail = e => no(new Error(e.type === 'popup_failed_to_open' ? 'The browser blocked the Google window. Allow pop-ups for this page.' : 'Google sign-in was closed.'));
    client.requestAccessToken();
  }).finally(() => { pending = null; });
  return pending;
}

async function call(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { Authorization: `Bearer ${token}`, ...opts.headers } });
  if (r.status === 401) token = '';
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || `Google Drive error ${r.status}`);
  return r;
}
async function find(q) {
  const out = []; let page = '';
  do {
    const p = new URLSearchParams({ q: `trashed=false and ${q}`, fields: 'nextPageToken,files(id,appProperties)', pageSize: '1000', orderBy: 'createdTime', ...(page ? { pageToken: page } : {}) });
    const r = await (await call(`${API}/files?${p}`)).json(); out.push(...r.files); page = r.nextPageToken;
  } while (page);
  return out;
}
const kind = k => `appProperties has { key='sivam' and value='${k}' }`;
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
async function home() {
  return folder ||= (await find(kind('folder')))[0]?.id || (await (await call(`${API}/files?fields=id`, json('POST', { name: 'Sivam Bills', mimeType: 'application/vnd.google-apps.folder', appProperties: { sivam: 'folder' } }))).json()).id;
}
async function put(id, meta, blob) {
  const edge = `sivam${crypto.randomUUID()}`;
  const body = new Blob([`--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(id ? meta : { ...meta, parents: [await home()] })}\r\n--${edge}\r\nContent-Type: ${blob.type}\r\n\r\n`, blob, `\r\n--${edge}--`]);
  await call(`${UPLOAD}${id ? `/${id}` : ''}?uploadType=multipart&fields=id`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${edge}` }, body });
}

/** Reads the shared record, lets merge() combine it with this device's, and writes it back if it changed. */
export async function syncRecords(merge) {
  const file = (await find(kind('data')))[0];
  const remote = file ? await (await call(`${API}/files/${file.id}?alt=media`)).json() : [];
  const next = merge(remote);
  if (next) await put(file?.id, { name: 'bills data (do not delete).json', appProperties: { sivam: 'data' } }, new Blob([JSON.stringify(next)], { type: 'application/json' }));
}
/** Makes the PDFs in Drive match the bills: adds missing ones, replaces changed ones, bins deleted ones. */
export async function syncPDFs(bills, make) {
  const files = new Map((await find(kind('pdf'))).map(f => [f.appProperties.bill, f]));
  const failed = [];
  for (const b of bills) {
    const f = files.get(b.id); files.delete(b.id);
    if (f?.appProperties.at === String(b.updatedAt)) continue;
    let pdf; try { pdf = await make(b); } catch { failed.push(b.no); continue; } // e.g. Tamil letters: the bill itself is still kept
    await put(f?.id, { name: pdf.name, appProperties: { sivam: 'pdf', bill: b.id, at: String(b.updatedAt) } }, pdf);
  }
  for (const f of files.values()) await call(`${API}/files/${f.id}`, json('PATCH', { trashed: true }));
  return failed;
}
