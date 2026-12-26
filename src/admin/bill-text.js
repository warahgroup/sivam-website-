/* Turns a rough note ("stage decoration sofa mat - 60k") into bill data with proper English.
   Pure functions, no page access: used by bills.js and tested by tests/bill-text.test.mjs. */

export const UNPRICED = ['To Be Confirmed', 'To Be Discussed', 'As Per Requirement'];
const inr = n => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const formatINR = n => '₹' + inr(n);

/* ---------- prices ---------- */
const NUM = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|l|crores?|cr)?\b\s*(?:₹|rs\b\.?|rupees|/-)?`;
const SINGLE = new RegExp(`^${NUM}$`, 'i'), RANGE = new RegExp(`^${NUM}\\s*(?:-|–|—|to)\\s*${NUM}$`, 'i');
const unit = u => (!u ? 1 : /^(k|th)/i.test(u) ? 1e3 : /^l/i.test(u) ? 1e5 : 1e7);
const value = (n, u) => Math.round(Number(n.replace(/,/g, '')) * unit(u) * 100) / 100;

/** "60k" -> "60,000", "8-9k" -> "8,000 – 9,000", "free" -> "FREE". Returns null when it is not a price. */
export function parsePrice(raw) {
  const s = String(raw ?? '').trim().replace(/\s*\bonly\b\.?$/i, '').replace(/^(?:amount|price|rate)\s*:?\s*/i, '');
  if (!s) return null;
  if (/^\(?(free|complimentary|free of cost|no charge)\)?$/i.test(s)) return 'FREE';
  if (/^\(?included?\)?$/i.test(s)) return 'Included';
  if (/^(to be |will be |will )?(discuss(ed)?|decided?)( later)?$/i.test(s)) return 'To Be Discussed';
  if (/^(to be confirmed|tbc|not (fixed|final|confirmed)( yet)?)$/i.test(s)) return 'To Be Confirmed';
  if (/^(as (per )?(required|requirements?)|as needed)$/i.test(s)) return 'As Per Requirement';
  let m = s.match(SINGLE);
  if (m) return inr(value(m[1], m[2]));
  m = s.match(RANGE);
  if (m) {
    const hi = value(m[3], m[4]);
    let lo = value(m[1], m[2]);
    if (!m[2] && m[4] && lo < hi / unit(m[4])) lo = value(m[1], m[4]); // 8-9k means 8k-9k
    return `${inr(lo)} – ${inr(hi)}`;
  }
  return null;
}

/** [min, max] payable for an amount cell, or null when it has no known price. */
export function amountValue(amount) {
  if (/^(free|included)$/i.test(String(amount).trim())) return [0, 0];
  const p = parsePrice(amount);
  if (!p || !/\d/.test(p)) return null;
  const n = p.split(' – ').map(x => Number(x.replace(/,/g, '')));
  return [n[0], n[1] ?? n[0]];
}

/** Section total. `complete` is false while any item still has no price. */
export function sectionTotal(items) {
  let min = 0, max = 0, complete = items.length > 0;
  for (const it of items) { const v = amountValue(it.amount); if (v) { min += v[0]; max += v[1]; } else complete = false; }
  return { min, max, complete, text: min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}` };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']])
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
}
export const amountInWords = n => {
  const rupees = Math.floor(n), paise = Math.round((n - rupees) * 100);
  return `Rupees ${words(rupees) || 'Zero'}${paise ? ` and ${words(paise)} Paise` : ''} Only`;
};

/* ---------- spelling ---------- */
const SPELL = [
  [/\bman[ae]?v[ae]?r[ae]i?\b/gi, 'manavarai'], [/\bor[gi]+[ia]?n[ia]l\b/gi, 'original'], [/\bart[ia]?fi[csa]+i?[ae]?l\b/gi, 'artificial'],
  [/\b(flwrs?|flowrs?|flowres|folwers?)\b/gi, 'flowers'], [/\b(lightning|lighitng|ligh?ti?ng|lightings)\b/gi, 'lighting'], [/\b(sopha|soffa|sofaa)\b/gi, 'sofa'],
  [/\b(enterance|entrence|entrace|entrnce)\b/gi, 'entrance'], [/\b(recption|reciption|recieption|receptin)\b/gi, 'reception'], [/\b(pand[eh]+a?l|panthal|pandhal)\b/gi, 'pandal'],
  [/\b(jadh?ari|jathari|jadhri)\b/gi, 'jadari'], [/\b(nadh?aswaram|nathaswaram|nadaswram|nagas?h?waram|nagaswaram|nadh?asvaram)\b/gi, 'nadaswaram'], [/\b(senda|sendai|chendai|chanda)\s+m[ea]la[mn]\b/gi, 'chenda melam'],
  [/\b(transpot|tranport|trasport|transportion|transpotation|transportaion)\b/gi, 'transport'], [/\b(deco|decor|decration|decoraton|decortion|decaration|decorations)\b/gi, 'decoration'],
  [/\bpedastal\b/gi, 'pedestal'], [/\b(garlend|garlant)\b/gi, 'garland'], [/\b(welcom|wellcome)\b/gi, 'welcome'], [/\b(selfi|selfe)\b/gi, 'selfie'], [/\bbaloon/gi, 'balloon'],
  [/\b(genrator|generater)\b/gi, 'generator'], [/\b(cei?ling|cieling)\b/gi, 'ceiling'], [/\bcarpert\b/gi, 'carpet'], [/\bnxt\b/gi, 'next'], [/\bkuthuvilakku\b/gi, 'kuthu vilakku'],
  [/\b(negotiatable|negotible|negosiable|negotiabl)\b/gi, 'negotiable'], [/\bback\s?drop\b/gi, 'backdrop'],
];
export const fixSpelling = s => SPELL.reduce((t, [re, to]) => t.replace(re, to), s.replace(/\s+/g, ' ').trim());

/* ---------- descriptions ---------- */
// Tamil names carry the Tamil spelling in brackets. [pattern, title, sentence, true when the look follows a selected design]
const SERVICES = [
  [/\b(premium |wedding |bridal )?car\b(?= (for|bride|decoration|arrangement))|\bpremium car\b/i, 'Premium Car for Bride & Groom', 'Premium car arrangement for the bride and groom'],
  [/\b(van|vehicle) (expense|charge|rent)s?\b/i, 'Van Expense', 'Vehicle charges for decoration materials and equipment'],
  [/\btransport(ation)?( charges?| expenses?)?\b/i, 'Transportation', 'Transportation of decoration materials and equipment'],
  [/\bfog (and|&|\+) fire( entry)?( effect)?\b/i, 'Fog & Fire Entry Effect', 'Special fog and fire effects for the bride and groom entrance'],
  [/\b(fog|smoke)( entry)?( effect)?\b/i, 'Fog Entry Effect', 'Special fog effect for the bride and groom entrance'],
  [/\bfire( entry)?( effect)?\b/i, 'Fire Entry Effect', 'Special fire effect for the bride and groom entrance'],
  [/\bdance( entry| performance| team)?\b/i, 'Dance Performance', 'Dance performance for the event'],
  [/\bdj( setup| sound| music)*\b/i, 'DJ Setup', 'DJ sound system and music arrangement'],
  [/\bchenda melam\b/i, 'Chenda Melam (செண்டை மேளம்)', 'Traditional Chenda Melam performance'],
  [/\bnadaswaram\b/i, 'Nadaswaram (நாதஸ்வரம்)', 'Traditional Nadaswaram music arrangement'],
  [/\bgenda garland team\b/i, 'Genda Garland Team', 'Genda garland team arrangement'],
  [/\bmath?u malai\b/i, 'Mathu Malai', 'Traditional wedding garland arrangement'],
  [/\b((bride|groom)( (and|&) (bride|groom))? )?garlands?\b/i, 'Bride & Groom Garland', 'Garland arrangement for the bride and groom'],
  [/\b(robotic |robot )elephants?\b/i, 'Robotic Elephant', 'Robotic elephant arrangement at the entrance'],
  [/\bgo ?pro( coverage)?\b/i, 'GoPro Coverage', 'GoPro video coverage of the wedding ceremony'],
  [/\b(jadari|poo pandal|flower pandal)( \(?(and |& )?(jadari|poo pandal)\)?)?( decoration)?\b/i, 'Jadari Poo Pandal (பூப்பந்தல்)', 'Traditional floral pandal decoration'],
  [/\b(house|home|veetu) pandal\b/i, 'House Pandal', 'Pandal arrangement at the house'],
  [/\bvalamaram\b/i, 'Valamaram', 'Decorative Valamaram arrangement'],
  [/\bkuthu vilakku\b/i, 'Kuthu Vilakku (குத்து விளக்கு)', 'Traditional lamp arrangement'],
  [/\bmanavarai( decoration| setup| stage)*\b/i, 'Manavarai (மணவறை) Decoration', 'Complete traditional manavarai setup', true],
  [/\bselfie (stage|stand|point|booth)\b/i, m => `Selfie ${m[1]}`, 'Decorative photo arrangement for guests'],
  [/\bstage( (and|&) ceiling)?( decoration| setup| work)+\b|^(full |complete |big )?stage\b/i, m => (m[1] ? 'Stage & Ceiling Decoration' : 'Stage Decoration'), m => `Complete stage ${m[1] ? 'and ceiling ' : ''}setup`, true],
  [/\b(grand |big |main |welcome )?(entrance )?ramp arch\b/i, 'Entrance Ramp Arch', 'Entrance arch with ramp decoration', true],
  [/\b(grand |big |main |welcome |simple )?entrance( arch)?( decoration| setup)?\b/i, m => `${m[1] || ''}Entrance ${m[2] ? 'Arch ' : ''}Decoration`, m => `${m[1] || ''}Entrance ${m[2] ? 'arch ' : ''}setup`, true],
  [/\b(premium |customi[sz]ed |wedding )?name board\b/i, m => `${m[1] || ''}Name Board`, m => `${m[1] || ''}Name board arrangement for the event`],
  [/\bwelcome boards?( decoration)?\b/i, 'Welcome Board Decoration', 'Welcome board arrangement'],
  [/\breception table\b/i, 'Reception Table', 'Welcome and reception table arrangement'],
  [/\bflower stands?\b/i, 'Flower Stand', 'Flower stand arrangement'],
  [/\bbuffet( stalls?)?( setup)?\b/i, 'Buffet Stall Setup', 'Buffet stall arrangement'],
  [/\bice ?creams?\b/i, 'Ice Cream', ''],
];
// What a service includes: [pattern, wording]
const PARTS = [
  [/\bup (and|&) down\b/gi, 'up and down trips'], [/\bone[- ]time\b/gi, 'one-time trip'],
  [/\brunning mats?\b/gi, 'running mat'], [/\bred carpet\b/gi, 'red carpet'], [/\bmats?\b(?! arrangement)/gi, 'mat arrangement'],
  [/\b(premium )?sofas?\b/gi, m => m.toLowerCase().replace(/s$/, '')], [/\bserial (led )?lights?\b/gi, 'serial LED lighting'], [/\blighting\b|\blights?\b/gi, 'lighting'],
  [/\bceiling( decoration)?\b/gi, 'ceiling decoration'], [/\bbackdrop( decoration)?\b/gi, 'backdrop'],
  [/\b(\d+|two|three|four|five|six|seven)[- ]?layers?\b/gi, m => `${m.replace(/[- ]?layers?/i, '').toLowerCase()}-layer arrangement`],
  [/\b\d+(\.\d+)?\s*[x×*]\s*\d+(\.\d+)?(\s*(ft|feet))?( size)?\b/gi, m => { const [a, b] = m.match(/\d+(\.\d+)?/g); return `${a} × ${b}${/ft|feet/i.test(m) ? ' ft' : ''}`; }],
];
const FLOWERS = /\b(?:(original|natural|fresh|real)|(artificial|plastic))(?: flowers?)?\b/gi;
const FILLER = /^((the|a|an|of|for|in|full|complete|decoration|setup|set up|work|arrangements?|charges?|flowers?|design|items?|all)\s*)+$/i;
const WHEN = /^(?:for )?(?:the )?((?:night|morning|evening|day|reception|muhurtham|wedding)(?: (?:reception|function|ceremony|muhurtham|wedding|session))?)$/i;
const MEASURE = /^(\d+(\.\d+)? × \d.*|\d+ (nos?|numbers?|pieces?|pcs)\.?|\d+(\.\d+)?[- ]?(ft|feet)( (tall|height|high|long|wide))?)$/i;
const SMALL = /^(and|or|of|for|the|a|an|with|in|on|to|at|per|by|nos?|ft|feet)$/i;
export const titleCase = s => s.split(' ').map((w, i) => (i && SMALL.test(w) ? w.toLowerCase() : /^(dj|led|cctv|ai|tv)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
const sentence = s => s.charAt(0).toUpperCase() + s.slice(1);
const list = a => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')}, and ${a.at(-1)}`);

/** Every word that is not understood is kept as typed, so no detail is lost. */
function parts(rest) {
  let original = false, artificial = false;
  let t = rest.replace(FLOWERS, (_, o) => { if (o) original = true; else artificial = true; return '|'; });
  const known = []; // wording already chosen, held aside so later patterns cannot match inside it
  for (const [re, to] of PARTS) t = t.replace(re, m => `|\u0001${known.push(typeof to === 'function' ? to(m) : to) - 1}|`);
  const out = [];
  for (const chunk of t.split(/[|,;+&]|\s(?:with|including)\s/i)) {
    const c = chunk.startsWith('\u0001') ? known[chunk.slice(1)] : chunk.split(/^\s*(?:and|with|including|includes?|plus)\b|\b(?:and|with|including|includes?|plus)\s*$/i).join(' ').replace(/^[\s\-–:.()]+|[\s\-–:.(]+$/g, '');
    if (c && !FILLER.test(c) && !out.includes(c)) out.push(c);
  }
  if (original && artificial) out.push('a combination of original and artificial flowers');
  else if (original || artificial) out.push(`${original ? 'original' : 'artificial'} flowers`);
  else if (/\bflowers?\b/i.test(rest) && !out.some(p => /flower/i.test(p))) out.push('flower arrangements');
  return out;
}

export function describe(raw, { cash = false } = {}) {
  let text = fixSpelling(raw), next = false;
  text = text.replace(/\bnext[- ]day\b/i, () => { next = true; return ' '; }).replace(/\s+/g, ' ').trim();
  // The service is the one named first; anything named after it is part of the description.
  let best = null;
  const first = text.split(/[,;]/)[0];
  for (const s of SERVICES) { const m = first.match(s[0]); if (m && (!best || m.index < best.m.index)) best = { m, s }; }
  const pre = next ? 'Next-Day ' : '';
  if (!best) {
    const [head, ...more] = text.split(/\s*(?:[,;]|\s[-–]\s|\bwith\b)\s*/i).filter(Boolean);
    if (!head) return pre.trim();
    const name = head.split(' ').length > 6 ? sentence(head) : titleCase(head);
    return pre + name + (more.length ? ` – ${sentence(`${/\bwith\b/i.test(text) ? 'including ' : ''}${list(parts(more.join(', '))) || more.join(', ')}`)}` : '');
  }
  const { m, s } = best;
  const get = v => (typeof v === 'function' ? v(m) : v);
  let title = sentence(get(s[1])), when = '';
  const body = sentence(get(s[2]));
  const details = parts(`${text.slice(0, m.index)}, ${text.slice(m.index + m[0].length)}`).filter(p => { const w = p.match(WHEN); if (w) when = titleCase(w[1]); return !w; });
  title = pre + titleCase(title) + (when ? ` (${when})` : '');
  const size = details.filter(p => MEASURE.test(p)).join(', ');
  const inc = details.filter(p => !MEASURE.test(p)).map(p => (/^(\d+|\w+)-layer/.test(p) ? `a ${p}` : p));
  const main = body && size ? `${body} (${size})` : body || size;
  const line = !main ? sentence(list(inc)) : inc.length ? `${main} with ${list(inc)}` : main;
  return title + (line ? ` – ${line}${s[3] && !cash ? ', as per the selected design' : ''}` : '');
}

/* ---------- notes ---------- */
export const NOTES = {
  negotiable: 'The mentioned prices are negotiable and may vary depending on the final design, size, flower selection, materials and decoration requirements.',
  select: 'Kindly select the required designs and services to confirm the final quotation and exact pricing.',
  complimentary: 'Additional complimentary services and free arrangements may be provided based on the selected package.',
  transport: 'Transportation arrangements will be provided by us for the required decoration materials and equipment. We will take care of the necessary transportation without asking for any additional transportation charges.',
  optional: 'All the above services are optional and not included in the main quotation. Charges will be provided separately based on the selected services and requirements.',
};
export function describeNote(raw) {
  const s = fixSpelling(raw).replace(/^(\(?\d{1,2}[.)]|[-*•])\s*/, '');
  if (!s) return '';
  // Only short notes are swapped for the standard wording; longer ones may say something more.
  if (s.split(' ').length <= 12) {
    if (/\bnegotiable\b/i.test(s) && !/\b(not|non)[- ]/i.test(s)) return NOTES.negotiable;
    if (/\btransport/i.test(s) && /\b(free|by us|(no|without) (any )?(extra|additional)?\s*charges?)\b/i.test(s) && !/\b(not|never|isn'?t)\b/i.test(s)) return NOTES.transport;
  }
  const t = sentence(s);
  return /[.!?]$/.test(t) ? t : t + '.';
}

/* ---------- whole note ---------- */
const PRICE_WORDS = 'free|complimentary|included|to be discussed|discuss later|to be confirmed|tbc|as per requirement|as required';
const MONEY = String.raw`(?:₹|rs\.?\s*)\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakhs?))?(?:/-)?|\d[\d,]*(?:\.\d+)?\s*(?:k|thousand|lakhs?|lacs?|rs\.?|rupees|/-)`;
const TRAILING = new RegExp(String.raw`^(.*?\S)[\s\-–:]+((?:\d[\d,.]*\s*(?:k|lakhs?)?\s*(?:-|–|to)\s*)?(?:${MONEY})|${PRICE_WORDS})$`, 'i');

/** Splits "entrance arch 5 layer - 30k" into its words and its amount. */
export function splitItem(line) {
  const s = line.trim().replace(/\s*\bonly\b\.?$/i, '').replace(/[.,;]+$/, '');
  for (const m of s.matchAll(/\s+[-–—]+\s*|\s*[-–—]+\s+|\s*[=:]\s*|\t+/g)) {
    const amount = m.index > 0 && parsePrice(s.slice(m.index + m[0].length));
    if (amount) return { text: s.slice(0, m.index), amount };
  }
  const rate = s.match(/^(.*?)\b(\d[\d,]*)\s*([a-z/ ]*?)\s*@\s*(?:₹|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:₹|rs\.?|\/-)?\s*((?:each|per [a-z ]+)?)$/i);
  if (rate) {
    const [, name, qty, what, price, per] = rate, q = value(qty), p = value(price);
    const label = name.replace(/[\s\-–,]+$/, '');
    return { text: label, amount: inr(q * p), detail: `${inr(q)}${what ? ` ${what}` : ''} @ ₹${inr(p)}${per ? ` ${per}` : ' each'}` };
  }
  const m = s.match(TRAILING) || s.match(/^(.*?[a-z)].*?)[\s\-–]+(\d{3,}|\d{1,3}(?:,\d{2,3})+)$/i);
  const amount = m && !/@\s*$/.test(m[1]) && parsePrice(m[2]);
  if (amount && amountValue(amount)?.[1] >= 500 || amount && !/^\d+$/.test(m[2])) return { text: m[1], amount };
  return { text: s, amount: '' };
}

export function makeItem(line, opts) {
  const { text, amount, detail } = splitItem(line);
  let desc = describe(text, opts);
  if (detail) desc = `${desc.replace(/ – .*$/, m => (/^ – $/.test(m) ? '' : m))}${desc.includes(' – ') ? ', ' : ' – '}${detail}`;
  return { text: desc, amount: amount || 'To Be Confirmed', raw: detail ? `${text} ${detail}` : text };
}

const isoDate = s => {
  const m = s.match(/(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4}|\d{2})\b/);
  if (!m || +m[2] > 12 || +m[1] > 31) return '';
  return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};
/** A table pasted from ChatGPT ("| DJ | 15,000 |") is already worded, so its text is kept exactly. Null for any other line. */
function tableRow(l) {
  if (!/^\|.*\|$/.test(l)) return null;
  const c = l.slice(1, -1).split('|').map(x => x.trim());
  if (c.length < 2 || c.every(x => /^:?-*:?$/.test(x)) || /^(s\.?\s*no\.?|no\.?|#|description|particulars.*|items?|services?|optional services?)$/i.test(c[0])) return {};
  const numbered = c.length > 2 && /^\d*$/.test(c[0]);
  const text = c[numbered ? 1 : 0], amount = c.at(-1);
  if (/^(grand )?total\b/i.test(text)) return { total: amountValue(amount)?.[1] };
  return text ? { numbered, item: { text, amount: parsePrice(amount) || amount || 'To Be Confirmed' } } : {};
}
const NUMBERED = /^\(?(\d{1,2})\s*[.)]\s*(?!\d)/, BULLET = /^[-*•]\s+/;

/** Rough note -> { type, to, date, no, sections, notes, statedTotal }. Notes are { text, raw }; `raw` is the wording before any change. */
export function parseBill(raw) {
  let lines = String(raw).replace(/\*\*/g, '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^```/.test(l));
  if (lines.length < 3) lines = lines.flatMap(l => l.replace(/\s+(?=\d{1,2}[.)]\s+[a-z])/gi, '\n').replace(/\s+(?=notes?\s*:)/gi, '\n').split('\n'));
  // "1 stage", "2 arch" count as numbering only when they run 1, 2, 3…; otherwise "14 welcome boards" would lose its quantity.
  const loose = lines.map(l => l.match(/^(\d{1,2})\s+[a-z]/i)?.[1]).filter(Boolean);
  if (loose.length > 1 && loose.every((n, i) => +n === i + 1)) lines = lines.map(l => l.replace(/^(\d{1,2})\s+(?=[a-z])/i, '$1. '));

  const bill = { type: 'quotation', to: '', date: '', no: '', sections: [], notes: [], statedTotal: null, serial: true };
  const opts = { cash: false };
  if (lines.some(l => /^(new |make |create )?(a )?cash bill\b/i.test(l))) { bill.type = 'cash'; opts.cash = true; }
  let cur = null, optional = null, inNotes = false;
  const addNote = raw => { const text = describeNote(raw); if (text && !bill.notes.some(n => n.text === text)) bill.notes.push({ text, raw }); };
  const section = (title, opt = false) => { const s = { title, optional: opt, items: [] }; bill.sections.push(s); return s; };

  lines.forEach((full, i) => {
    const row = tableRow(full);
    if (row) {
      if (row.total) bill.statedTotal = (bill.statedTotal || 0) + row.total;
      if (row.item) { inNotes = false; cur ||= section(''); cur.items.push(row.item); if (!row.numbered) bill.serial = false; }
      return;
    }
    let l = full.replace(/^(new|make|create)\s+(a\s+)?((cash|quotation)\s+)?bill\b[\s:,\-–]*/i, '').replace(/^(cash|quotation)\s+bill\b[\s:,\-–]*$/i, '');
    if (!l) return;
    let m;
    if (/^(bill|quotation|quote)\s*(no|number|#)\b/i.test(l)) { bill.no = l.replace(/^\w+\s*(no|number|#)\.?\s*[:\-–]*\s*/i, ''); return; }
    if ((m = l.match(/^date\s*[:\-–]?\s*(.+)$/i)) && isoDate(m[1])) { bill.date = isoDate(m[1]); return; }
    if ((m = l.match(/^(?:to|customer(?: name)?|client)\s*[:\-–]+\s*(.+)$/i)) || (!bill.to && !cur && (m = l.match(/^to\s+(\S.*)$/i)))) { bill.to = m[1].trim(); return; }
    if ((m = l.match(/^(?:important\s+)?notes?\b\s*[:\-–]*\s*(.*)$/i))) { inNotes = true; if (m[1]) addNote(m[1]); return; }
    if ((m = l.match(/^(?:grand\s+)?total(?:\s+amount)?\b\s*[:=\-–]*\s*(.*)$/i))) { const v = amountValue(m[1]); if (v) bill.statedTotal = (bill.statedTotal || 0) + v[1]; return; }

    const marked = NUMBERED.test(l) || BULLET.test(l);
    const body = l.replace(NUMBERED, '').replace(BULLET, '').trim();
    const nextStarts = lines[i + 1]?.match(NUMBERED)?.[1] === '1';
    const isOptional = /^(optional|additional|add-?on)s?\b( [a-z-]+){0,3}\s*:?$/i.test(l);
    if (!marked && !splitItem(body).amount && (/:$/.test(l) || isOptional || /^(option|package|table)\s*\d+\b/i.test(l) || (nextStarts && !inNotes))) {
      inNotes = false;
      const opt = /^(optional|add-?on)/i.test(l);
      cur = (opt && optional) || section(titleCase(fixSpelling(l.replace(/[:\-–\s]+$/, ''))), opt);
      if (opt) optional = cur;
      return;
    }
    if (inNotes) { addNote(l); return; }
    if (!body) return;
    if (/\(?\boptional\)?/i.test(body)) {
      optional ||= { title: 'Optional Services', optional: true, items: [] };
      optional.items.push(makeItem(body.replace(/[\s\-–,]*\(?\boptional\b\)?/i, ''), opts)); return;
    }
    cur ||= section('');
    cur.items.push(makeItem(body, opts));
  });
  if (optional && !bill.sections.includes(optional)) bill.sections.push(optional);
  bill.sections = bill.sections.filter(s => s.items.length);
  if (bill.sections.some(s => s.optional)) bill.notes.push({ text: NOTES.optional, raw: '' });
  return bill;
}
