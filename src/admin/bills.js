/* Bills tab of the admin: rough note -> editable bill -> PDF, with every bill saved.
   Bills hold customer names and prices, so they never go into the (public) website repository:
   they stay in this browser and in the owner's Supabase project, behind a sign-in (bill-supabase.js). */
import * as db from './bill-supabase.js';
import { checkKey, rewrite } from './bill-ai.js';
import { makeDocx } from './bill-docx.js';
import { NOTES, UNPRICED, amountInWords, formatINR, makeItem, parseBill, parsePrice, sectionTotal } from './bill-text.js';

const $ = s => document.querySelector(s);
const KEY = 'sivam-bills', DRAFT = 'sivam-bill-draft', SETUP = 'sivam-bill-setup';
const HEADINGS = ['T.N.P. SIVAM DECORATION & EVENTS', 'T.N.P. SIVAM EVENTS', 'T.N.P. SIVAM ARTS & ADVERTISEMENT', 'T.N.P. EVENTS & DECORATION'];
const DEFAULTS = { heading: HEADINGS[0], owner: 'P. Sakthivel', cell: '9894222958, 9894140985', email: 'tnpsivam.ads@gmail.com', address: 'Plot No. 1, Cauvery Nagar East, Mathakkottai Road, Thanjavur – 5.' };
const FIRST_NO = 580;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const say = (m, cls = '') => { $('#b_status').textContent = m; $('#b_status').className = 'status ' + cls; };
const today = () => new Date().toLocaleDateString('en-CA');
const showDate = iso => iso.split('-').reverse().join('-');
const typeName = b => (b.type === 'cash' ? 'CASH BILL' : 'QUOTATION BILL');

let setup = store.get(SETUP, {}); // { url, key, model }, in this browser only

/* ---------- saved bills ---------- */
let all = store.get(KEY, []); // also holds { id, deleted } markers, so a delete reaches other devices, and one SETTINGS record
const SETTINGS = 'settings';
const saved = () => all.filter(b => !b.deleted && b.id !== SETTINGS);
const settings = () => all.find(b => b.id === SETTINGS) || {}; // { seal: { data, w, h }, geminiKey }: follows the owner to every device they sign in on
const seal = () => settings().seal || null;
const nextNo = () => String(Math.max(FIRST_NO - 1, ...saved().map(b => parseInt(b.no, 10) || 0)) + 1);
const merge = (a, b) => {
  const m = new Map(a.map(x => [x.id, x]));
  for (const x of b) {
    const y = m.get(x.id);
    if (!y || y.updatedAt < x.updatedAt) m.set(x.id, x.id === SETTINGS ? { ...y, ...x } : x); // a new Gemini key must not drop the saved signature
  }
  return [...m.values()];
};
function keep(b) { all = merge(store.get(KEY, []), [b]); store.set(KEY, all); renderSaved(); sync(); }

const where = (m, cls = '') => { $('#b_where').textContent = m; $('#b_where').className = 'status ' + cls; };
async function syncOnce() {
  if (!db.configured()) return where('Saved on this device only. Finish “Setup” below to keep them safe.');
  if (!db.signedIn()) return gate();
  try {
    await db.syncRecords(remote => {
      all = merge(remote, store.get(KEY, [])); store.set(KEY, all); renderSaved(); showSetup();
      const known = new Map(remote.map(b => [b.id, b.updatedAt]));
      return all.filter(b => known.get(b.id) !== b.updatedAt);
    });
    where('Saved in your private Supabase.', 'ok');
  } finally { gate(); }
}
let queue = Promise.resolve();
const sync = () => (queue = queue.then(syncOnce).catch(e => where(`Saved on this device, not in Supabase yet: ${e.message}.`, 'bad')));

/* ---------- the bill being edited ---------- */
let bill = null;
const blank = () => {
  const last = saved().sort((a, b) => b.updatedAt - a.updatedAt)[0] || {};
  return { id: crypto.randomUUID(), no: nextNo(), date: today(), type: 'quotation', ...DEFAULTS, ...(last.id ? { heading: last.heading, owner: last.owner, cell: last.cell } : {}), to: '', sections: [{ title: '', optional: false, items: [] }], notes: [], total: null, words: false, serial: true, rough: '' };
};
// Shown unless a price is missing or the services are optional; the tick box overrides it.
const wantsTotal = (b, s) => !s.optional && s.items.length > 0 && (b.total ?? sectionTotal(s.items).complete);
const totalLabel = s => (sectionTotal(s.items).complete ? 'TOTAL AMOUNT' : 'TOTAL (PRICED ITEMS)');
const wordsLine = (b, s) => { const t = sectionTotal(s.items); return b.words && wantsTotal(b, s) && t.min === t.max && t.min > 0 ? amountInWords(t.min) : ''; };

const grow = t => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
function render() {
  $('#b_edit').hidden = !bill;
  if (!bill) return;
  for (const k of ['no', 'date', 'type', 'heading', 'owner', 'cell', 'to']) $(`#b_${k}`).value = bill[k];
  $('#b_sections').innerHTML = bill.sections.map((s, si) => `<div class="bsec" data-s="${si}">
    ${bill.sections.length > 1 || s.title ? `<div class="bsec__h"><input data-k="title" value="${esc(s.title)}" placeholder="Table heading" aria-label="Table heading"><label class="chk"><input type="checkbox" data-k="optional"${s.optional ? ' checked' : ''}> Optional</label><button type="button" data-a="delsec">Remove table</button></div>` : ''}
    ${s.items.map((it, i) => `<div class="bitem" data-i="${i}"><b>${i + 1}</b><textarea data-k="text" rows="2" aria-label="Description ${i + 1}">${esc(it.text)}</textarea><input data-k="amount" value="${esc(it.amount)}" aria-label="Amount ${i + 1}" class="${UNPRICED.includes(it.amount) ? 'is-open' : ''}">
      <span class="bitem__b"><button type="button" data-a="up" aria-label="Move item ${i + 1} up"${i ? '' : ' disabled'}>↑</button><button type="button" data-a="del" aria-label="Remove item ${i + 1}">✕</button></span></div>`).join('')}
    <div class="badd"><input data-k="add" placeholder="Add an item: fog entry - 8k" aria-label="Add an item"><button type="button" class="btn btn--ghost" data-a="add"><span>Add</span></button></div>
    <p class="btotal"></p></div>`).join('');
  $('#b_notes').value = bill.notes.join('\n');
  $('#b_words').checked = bill.words; $('#b_serial').checked = bill.serial !== false;
  document.querySelectorAll('#b_edit textarea').forEach(grow);
  totals();
}
function totals() {
  $('#b_total').checked = bill.total ?? bill.sections.some(s => wantsTotal(bill, s));
  document.querySelectorAll('.bsec').forEach(el => {
    const s = bill.sections[el.dataset.s];
    el.querySelector('.btotal').textContent = wantsTotal(bill, s) ? `${totalLabel(s)}: ${sectionTotal(s.items).text}` : s.optional ? 'Optional: not added to the total' : s.items.length && bill.total !== false ? 'No total: some prices are not fixed' : '';
  });
}
let draftTimer;
const changed = () => { clearTimeout(draftTimer); draftTimer = setTimeout(() => store.set(DRAFT, bill), 300); say('Not saved yet.'); };
function open(b, msg = '') { bill = structuredClone(b); store.set(DRAFT, bill); render(); say(msg); $('#b_edit').scrollIntoView({ behavior: 'smooth' }); }

$('#b_make').addEventListener('click', async () => {
  const rough = $('#b_rough').value.trim();
  if (!rough) return $('#b_rough').focus();
  const p = parseBill(rough);
  if (!p.sections.length) return say2('No items found. Write one item per line with its price, like “name board - 5k”.');
  if (bill?.sections.some(s => s.items.length) && !isSaved(bill) && !confirm('Replace the bill below? It is not saved.')) return;
  const items = p.sections.flatMap(s => s.items), rough_ = items.filter(i => i.raw), notes = p.notes.filter(n => n.raw), btn = $('#b_make');
  let hint = '';
  btn.disabled = true;
  try {
    if (db.signedIn()) await Promise.race([sync(), new Promise(r => setTimeout(r, 4000))]); // see numbers used on other devices first
    if (settings().geminiKey && (rough_.length || notes.length)) {
      say2('Writing the bill…', '');
      try {
        const r = await rewrite({ key: settings().geminiKey, model: setup.model, items: rough_.map(i => i.raw), notes: notes.map(n => n.raw), customer: p.to, cash: p.type === 'cash' });
        rough_.forEach((it, i) => { it.text = r.items[i] || it.text; }); notes.forEach((n, i) => { n.text = r.notes[i] || n.text; });
        if (r.model !== setup.model) { setup.model = r.model; store.set(SETUP, setup); showSetup(); }
      } catch (e) { hint = `${e.message} The built-in wording was used.`; }
    }
  } finally { btn.disabled = false; }
  say2(hint);
  const b = { ...blank(), type: p.type, to: p.to, serial: p.serial, sections: p.sections.map(s => ({ ...s, items: s.items.map(({ text, amount }) => ({ text, amount })) })), notes: p.notes.map(n => n.text), rough, ...(p.no ? { no: p.no } : {}), ...(p.date ? { date: p.date } : {}) };
  const known = b.sections.filter(s => !s.optional).reduce((n, s) => n + sectionTotal(s.items).max, 0);
  const missing = items.filter(i => i.amount === 'To Be Confirmed').length;
  open(b, [p.statedTotal !== null && p.statedTotal !== known ? `Your note says total ${formatINR(p.statedTotal)} but the items add up to ${formatINR(known)}. Please check.` : '', missing ? `${missing} item(s) have no price.` : ''].filter(Boolean).join(' ') || 'Check the bill, then share or download it.');
});
const say2 = (m, cls = 'bad') => { $('#b_mstatus').textContent = m; $('#b_mstatus').className = 'status ' + cls; };
const isSaved = b => JSON.stringify(saved().find(x => x.id === b.id)) === JSON.stringify(b);
$('#b_blank').addEventListener('click', () => { if (!bill || confirm('Start an empty bill? Anything not saved below is lost.')) open(blank()); });

$('#b_edit').addEventListener('input', e => {
  const t = e.target, k = t.dataset.k;
  if (t.matches('textarea')) grow(t);
  if (k === 'add') return;
  if (k) {
    const s = bill.sections[t.closest('.bsec').dataset.s], row = t.closest('.bitem');
    if (row) s.items[row.dataset.i][k] = t.value; else s[k] = k === 'optional' ? t.checked : t.value;
  } else if (t.id === 'b_notes') bill.notes = t.value.split('\n').map(x => x.trim()).filter(Boolean);
  else if (t.id === 'b_total') bill.total = t.checked;
  else if (t.id === 'b_words') bill.words = t.checked;
  else if (t.id === 'b_serial') bill.serial = t.checked;
  else bill[t.id.slice(2)] = t.value;
  totals(); changed();
});
$('#b_edit').addEventListener('change', e => { // "60k" typed into an amount becomes 60,000
  if (e.target.dataset.k !== 'amount') return;
  const it = bill.sections[e.target.closest('.bsec').dataset.s].items[e.target.closest('.bitem').dataset.i];
  it.amount = e.target.value = parsePrice(e.target.value) || e.target.value.trim() || 'To Be Confirmed';
  e.target.classList.toggle('is-open', UNPRICED.includes(it.amount)); totals(); changed();
});
$('#b_edit').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.k === 'add') { e.preventDefault(); e.target.nextElementSibling.click(); } });
$('#b_edit').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.note) { const n = NOTES[b.dataset.note]; if (!bill.notes.includes(n)) bill.notes.push(n); render(); return changed(); }
  if (b.id === 'b_addsec') { bill.sections.push({ title: bill.sections.length ? `Table ${bill.sections.length + 1}` : '', optional: false, items: [] }); render(); return changed(); }
  const a = b.dataset.a; if (!a) return;
  const si = +b.closest('.bsec').dataset.s, s = bill.sections[si], i = +b.closest('.bitem')?.dataset.i;
  if (a === 'add') {
    const line = b.previousElementSibling.value.trim(); if (!line) return;
    const { text, amount } = makeItem(line, { cash: bill.type === 'cash' });
    s.items.push({ text, amount }); render(); changed();
    return document.querySelector(`.bsec[data-s="${si}"] [data-k=add]`).focus();
  }
  if (a === 'delsec') { if (s.items.length && !confirm('Remove this table and its items?')) return; bill.sections.splice(si, 1); if (!bill.sections.length) bill.sections.push({ title: '', optional: false, items: [] }); }
  if (a === 'del') s.items.splice(i, 1);
  if (a === 'up') [s.items[i - 1], s.items[i]] = [s.items[i], s.items[i - 1]];
  render(); changed();
});

function save() {
  if (!bill.sections.some(s => s.items.length)) { say('Add at least one item first.', 'bad'); return false; }
  bill.updatedAt = Date.now();
  const same = saved().find(b => b.id !== bill.id && b.no === bill.no && bill.no);
  try { keep(structuredClone(bill)); } catch { say('This browser could not save the bill. Download the PDF to keep it.', 'bad'); return true; }
  store.set(DRAFT, bill);
  say(same ? `Saved, but bill no. ${bill.no} is also used for ${same.to || 'another bill'}.` : `Bill ${bill.no} saved.`, same ? 'bad' : 'ok');
  return true;
}
$('#b_save').addEventListener('click', save);

/* ---------- PDF ---------- */
const here = f => new URL(f, import.meta.url).href;
const script = f => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: here(f), onload: ok, onerror: () => no(new Error('Could not load the PDF maker. Check the internet connection.')) })));
let kit;
const loadKit = () => (kit ||= (async () => {
  await script('vendor/jspdf.umd.min.js'); await script('vendor/jspdf.plugin.autotable.min.js');
  const font = async f => { const r = await fetch(here(f)); if (!r.ok) throw new Error('Could not load the bill font or logo.'); let s = ''; for (const x of new Uint8Array(await r.arrayBuffer())) s += String.fromCharCode(x); return btoa(s); };
  const [bold, normal, logo] = await Promise.all([font('vendor/bill-bold.ttf'), font('vendor/bill-regular.ttf'), font('bill-logo.png')]);
  return { fonts: { bold, normal }, logo: { data: `data:image/png;base64,${logo}`, w: 420, h: 480 } };
})().catch(e => { kit = null; throw e; }));

const RED = [226, 0, 16], NAVY = [31, 78, 150], BLUE = [54, 104, 186], BLACK = [0, 0, 0];
// The bill font has English letters and ₹ only.
const unprintable = b => [...new Set(JSON.stringify([b.to, b.heading, b.owner, b.cell, b.no, b.sections, b.notes]).match(/[^\x20-\x7E\u00A0-\u00FF–—‘’“”•…₹]/g) || [])];

async function makePDF(b) {
  const odd = unprintable(b);
  if (odd.length) throw new Error(`These letters cannot be printed on the bill: ${odd.slice(0, 8).join(' ')}. Please type them in English.`);
  const { fonts, logo } = await loadKit();
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
  for (const [style, data] of Object.entries(fonts)) { doc.addFileToVFS(`bill-${style}.ttf`, data); doc.addFont(`bill-${style}.ttf`, 'SivamBill', style); }
  doc.setProperties({ title: `${typeName(b)} ${b.no}`, author: b.heading });
  const W = 595.28, H = 841.89, L = 36, R = W - 36;
  let y = 48;
  const put = (t, x, size, color, o = {}) => {
    doc.setFont('SivamBill', o.style || 'bold').setFontSize(size).setTextColor(...color);
    const w = doc.getTextWidth(t), x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    doc.text(t, x0, y);
    if (o.line) doc.setDrawColor(...color).setLineWidth(size / 18).line(x0, y + size * .14, x0 + w, y + size * .14);
    return x0 + w;
  };
  const pair = (a, ca, t, ct, size, o = {}) => { doc.setFont('SivamBill', 'bold').setFontSize(size); const x = (W - doc.getTextWidth(a + t)) / 2; put(t, put(a, x, size, ca), size, ct, o); };
  const room = h => { if (y + h > H - 40) { doc.addPage(); y = 52; } };

  doc.addImage(logo.data, 'PNG', L, 30, 70, 80);
  put(b.heading, W / 2, 14, RED, { align: 'center', line: true }); y += 20;
  put(b.address, W / 2, 10.5, NAVY, { align: 'center' }); y += 17;
  pair(`Cell: ${b.cell}   E.mail: `, NAVY, b.email, NAVY, 11, { line: true }); y += 15;
  if (b.owner) { pair('Proprietorship: ', RED, b.owner, NAVY, 11); y += 15; }
  y += 10; put(typeName(b), W / 2, 16, NAVY, { align: 'center', line: true }); y += 30;
  put(`Date: ${showDate(b.date)}`, L, 12.5, NAVY); if (b.no) put(`Bill No: ${b.no}`, R, 12.5, NAVY, { align: 'right' }); y += 18;
  doc.setFontSize(12.5);
  for (const line of doc.splitTextToSize(`To: ${b.to}`, R - L)) { put(line, L, 12.5, NAVY); y += 17; }
  y += 6;

  for (const s of b.sections.filter(x => x.items.length)) {
    if (s.title) { room(90); y += 12; put(s.title, L, 13, RED, { line: true }); y += 2; }
    const serial = b.serial !== false, cols = row => (serial ? row : row.slice(1)), last = serial ? 2 : 1;
    const body = s.items.map((it, i) => cols([String(i + 1), it.text, it.amount]));
    if (wantsTotal(b, s)) body.push([{ content: totalLabel(s), colSpan: last, styles: { halign: 'right', textColor: RED } }, sectionTotal(s.items).text]);
    doc.autoTable({
      startY: y + 6, margin: { left: L, right: L, top: 44, bottom: 44 }, theme: 'plain', rowPageBreak: 'avoid',
      head: [cols(['S. No.', 'Particulars / Description', 'Amount (₹)'])], body,
      styles: { font: 'SivamBill', fontStyle: 'bold', fontSize: 11.5, textColor: BLUE, cellPadding: { top: 5, bottom: 6, left: 6, right: 6 }, valign: 'middle', lineHeightFactor: 1.25 },
      headStyles: { textColor: RED, halign: 'center' },
      columnStyles: { ...(serial ? { 0: { cellWidth: 34, halign: 'center', textColor: RED } } : {}), [last]: { cellWidth: 92, halign: 'right', textColor: RED } },
      didDrawCell: ({ cell: c }) => { // the double ruled lines of the Word template
        doc.setDrawColor(...BLACK).setLineWidth(.8).rect(c.x, c.y, c.width, c.height);
        doc.setLineWidth(.8).rect(c.x + 1.8, c.y + 1.8, c.width - 3.6, c.height - 3.6);
      },
    });
    y = doc.lastAutoTable.finalY + 18;
    const w = wordsLine(b, s);
    if (w) { doc.setFont('SivamBill', 'bold').setFontSize(11.5); const ls = doc.splitTextToSize(`Amount in words: ${w}`, R - L); room(ls.length * 15); for (const l of ls) { put(l, L, 11.5, NAVY); y += 15; } y += 4; }
  }

  if (b.notes.length) {
    room(60); y += 10; put('IMPORTANT NOTES', L, 13, RED); y += 18;
    b.notes.forEach((n, i) => {
      doc.setFont('SivamBill', 'normal').setFontSize(11.5);
      const ls = doc.splitTextToSize(n, R - L - 18); room(ls.length * 15);
      put(`${i + 1}.`, L, 11.5, BLACK, { style: 'normal' });
      for (const l of ls) { put(l, L + 18, 11.5, BLACK, { style: 'normal' }); y += 15; }
      y += 3;
    });
  }
  const sign = seal();
  if (sign) {
    const k = Math.min(120 / sign.w, 64 / sign.h), w = sign.w * k, h = sign.h * k;
    room(h + 24); y += 8; doc.addImage(sign.data, 'PNG', R - 75 - w / 2, y, w, h); y += h + 12;
    put('Authorised Signature', R - 75, 10.5, NAVY, { align: 'center' });
  }
  room(70); y = Math.max(y + 34, Math.min(y + 60, H - 70));
  put('Thank you!', W / 2, 16, RED, { align: 'center' }); y += 19;
  put('Thank you for choosing Sivam Decoration & Events. We look forward to serving you again!', W / 2, 10.5, BLACK, { align: 'center' });
  return doc.output('blob');
}
const fileName = (b, ext) => `${typeName(b) === 'CASH BILL' ? 'Cash Bill' : 'Quotation'} ${b.no} ${b.to}`.replace(/[^\w\s-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + ext;
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function deliver(b, how) {
  const blob = await makePDF(b), file = new File([blob], fileName(b, '.pdf'), { type: 'application/pdf' });
  if (how === 'share' && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: file.name }); return; }
    catch (e) { if (e.name === 'AbortError') return; } // closed by the user; anything else falls back to a download
  }
  download(blob, file.name);
  if (how === 'share') say('This browser cannot share files, so the PDF was downloaded. Attach it in WhatsApp.');
}
for (const [id, how] of [['#b_share', 'share'], ['#b_pdf', 'download']]) $(id).addEventListener('click', async () => {
  if (!save()) return;
  try { await deliver(bill, how); } catch (e) { say(e.message, 'bad'); }
});

$('#b_word').addEventListener('click', async () => {
  if (!save()) return;
  let logo; try { ({ logo } = await loadKit()); } catch (e) { return say(e.message, 'bad'); }
  const sections = bill.sections.filter(s => s.items.length).map(s => ({ title: s.title, items: s.items, totalLabel: totalLabel(s), total: wantsTotal(bill, s) ? sectionTotal(s.items).text : '', words: wordsLine(bill, s) }));
  download(makeDocx({ ...bill, typeName: typeName(bill), date: showDate(bill.date), sections, logo, seal: seal() }), fileName(bill, '.docx'));
});

/* ---------- signature or seal ---------- */
function renderSeal() { const s = seal(); $('#b_sealNow').hidden = $('#b_sealDel').hidden = !s; if (s) $('#b_sealNow').src = s.data; }
$('#b_seal').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, 500 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    keep({ ...settings(), id: SETTINGS, seal: { data: c.toDataURL('image/png'), w, h }, updatedAt: Date.now() });
  } catch { say('That picture could not be opened. Use a JPG or PNG photo.', 'bad'); }
});
$('#b_sealDel').addEventListener('click', () => { if (confirm('Remove the signature from all new PDFs?')) keep({ ...settings(), id: SETTINGS, seal: null, updatedAt: Date.now() }); });

/* ---------- plain text for WhatsApp ---------- */
const asText = b => [`*${b.heading}*`, typeName(b), `Date: ${showDate(b.date)}${b.no ? `   Bill No: ${b.no}` : ''}`, `To: ${b.to}`, '',
  ...b.sections.filter(s => s.items.length).flatMap(s => [s.title && `*${s.title}*`, ...s.items.map((it, i) => `${i + 1}. ${it.text}: *${/^\d/.test(it.amount) ? '₹' : ''}${it.amount}*`), wantsTotal(b, s) && `*${totalLabel(s)}: ${sectionTotal(s.items).text}*`, wordsLine(b, s), ''].filter(x => x || x === '')),
  ...(b.notes.length ? ['*Important notes*', ...b.notes.map((n, i) => `${i + 1}. ${n}`), ''] : []), 'Thank you!'].join('\n').replace(/\n{3,}/g, '\n\n');
$('#b_copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(asText(bill)); say('Bill text copied. Paste it in WhatsApp.', 'ok'); } catch { say('Copying is blocked in this browser.', 'bad'); }
});

/* ---------- saved list ---------- */
function renderSaved() {
  renderSeal();
  const uses = {}; for (const b of saved()) uses[b.no] = (uses[b.no] || 0) + 1;
  const q = $('#b_search').value.trim().toLowerCase();
  const list = saved().filter(b => !q || `${b.no} ${b.to} ${showDate(b.date)} ${typeName(b)}`.toLowerCase().includes(q)).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  $('#b_list').innerHTML = list.map(b => `<div class="brow" data-id="${esc(b.id)}"><div><h3>${esc(b.no)} · ${esc(b.to || 'No name')}</h3><p>${esc(showDate(b.date))} · ${b.type === 'cash' ? 'Cash bill' : 'Quotation'} · ${b.sections.filter(s => wantsTotal(b, s)).map(s => sectionTotal(s.items).text).join(' / ') || 'price open'}${uses[b.no] > 1 ? ' · <b class="status bad">this number is used twice</b>' : ''}</p></div>
    <div class="actions"><button class="btn" data-b="share"><span>Share PDF</span></button><button class="btn btn--ghost" data-b="open"><span>Open</span></button><button class="btn btn--ghost" data-b="copy"><span>New from this</span></button><button class="btn btn--ghost" data-b="del"><span>Delete</span></button></div></div>`).join('') || `<p class="help">${q ? 'No bill matches.' : 'No bills yet. The ones you make appear here.'}</p>`;
}
$('#b_search').addEventListener('input', renderSaved);
$('#b_list').addEventListener('click', async e => {
  const btn = e.target.closest('[data-b]'); if (!btn) return;
  const b = all.find(x => x.id === btn.closest('.brow').dataset.id), a = btn.dataset.b;
  if (a === 'del') { if (!confirm(`Delete bill ${b.no} for ${b.to || 'no name'}?`)) return; keep({ id: b.id, deleted: true, updatedAt: Date.now() }); if (bill?.id === b.id) { bill = null; localStorage.removeItem(DRAFT); render(); } return; }
  if (a === 'share') { try { await deliver(b, 'share'); } catch (err) { where(err.message, 'bad'); } return; }
  if (bill && bill.id !== b.id && !isSaved(bill) && !confirm('The bill you are editing is not saved. Leave it?')) return;
  if (a === 'open') open(b, `Bill ${b.no} opened.`);
  if (a === 'copy') { const { updatedAt, ...rest } = b; open({ ...rest, id: crypto.randomUUID(), no: nextNo(), date: today() }, 'New bill made from the old one. Change what you need.'); }
});

/* ---------- setup and sign-in ---------- */
function showSetup() {
  if (document.activeElement?.closest?.('#b_setup')) return; // do not overwrite what is being typed
  $('#b_url').value = setup.url || ''; $('#b_key').value = setup.key || ''; $('#b_gemini').value = settings().geminiKey || '';
  $('#b_setupNow').textContent = `Supabase: ${db.configured() ? 'ready' : 'not set up'} · Gemini: ${settings().geminiKey ? 'ready' : 'not set up'}`;
}
/** Once Supabase is set up, nothing of the bills shows until the owner has signed in. */
function gate() {
  const locked = db.configured() && !db.signedIn();
  $('#b_login').hidden = !locked; $('#b_app').hidden = locked;
  $('#b_who').hidden = !db.signedIn(); $('#b_email_now').textContent = db.who();
}
$('#b_setupSave').addEventListener('click', async () => {
  const url = db.tidyURL($('#b_url').value), key = $('#b_key').value.trim(), geminiKey = $('#b_gemini').value.trim();
  const out = (m, c) => { $('#b_setupStatus').textContent = m; $('#b_setupStatus').className = 'status ' + c; };
  const wrong = (url || key) && db.checkSetup(url, key);
  if (wrong) return out(wrong, 'bad');
  let model = setup.model;
  if (geminiKey && geminiKey !== settings().geminiKey) { out('Checking the Gemini key…', ''); try { model = await checkKey(geminiKey); } catch (e) { return out(e.message, 'bad'); } }
  setup = { url, key, model }; store.set(SETUP, setup); db.configure(url, key);
  if (geminiKey !== (settings().geminiKey || '')) keep({ ...settings(), id: SETTINGS, geminiKey, updatedAt: Date.now() }); else sync();
  document.activeElement?.blur(); showSetup(); gate();
  out(`Saved.${geminiKey ? ` Gemini works, using ${model}.` : ''}${db.configured() && !db.signedIn() ? ' Now sign in above.' : ''}`, 'ok');
});
$('#b_loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const out = (m, c) => { $('#b_loginStatus').textContent = m; $('#b_loginStatus').className = 'status ' + c; };
  out('Signing in…', '');
  try { await db.signIn($('#b_email').value.trim(), $('#b_pass').value); $('#b_pass').value = ''; out('', ''); gate(); render(); await sync(); } catch (err) { out(err.message, 'bad'); }
});
$('#b_out').addEventListener('click', async () => {
  if (!confirm('Sign out and remove the bills from this device? They stay in Supabase.')) return;
  try { await db.syncRecords(remote => { const known = new Map(remote.map(b => [b.id, b.updatedAt])); return store.get(KEY, []).filter(b => !(known.get(b.id) >= b.updatedAt)); }); }
  catch (e) { return where(`Not signed out, because some bills may be only on this device: ${e.message}.`, 'bad'); }
  await db.signOut(); all = []; bill = null; $('#b_rough').value = '';
  localStorage.removeItem(KEY); localStorage.removeItem(DRAFT); render(); renderSaved(); showSetup(); gate();
});

/* ---------- start ---------- */
$('#b_headings').innerHTML = HEADINGS.map(h => `<option value="${esc(h)}">`).join('');
const site = $('main').dataset;
if (!setup.url && site.supabaseUrl) setup = { ...setup, url: site.supabaseUrl, key: site.supabaseKey };
db.configure(setup.url || '', setup.key || '');
let started = false;
document.querySelector('[data-tab=bills]').addEventListener('click', () => {
  document.querySelectorAll('#b_edit textarea').forEach(grow);
  if (started) return;
  started = true; loadKit().catch(() => {}); // load early: phones allow sharing only right after a tap
  sync();
});
bill = store.get(DRAFT, null);
showSetup(); gate(); render(); renderSaved();
