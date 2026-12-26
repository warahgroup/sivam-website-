/* Writes the bill as a Word file (.docx) in the same look as the PDF. A .docx is a zip of XML files;
   the zip here is uncompressed, which Word accepts and which needs no library. */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const RED = 'E20010', NAVY = '1F4E96', BLUE = '3668BA';
const run = (t, { size = 11.5, color = '000000', bold = true, line = false } = {}) => `<w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/><w:sz w:val="${size * 2}"/>${line ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const para = (runs, { align = 'left', after = 60, before = 0, next = false, tab = false, indent = false } = {}) => `<w:p><w:pPr>${next ? '<w:keepNext/>' : ''}${tab ? '<w:tabs><w:tab w:val="right" w:pos="10460"/></w:tabs>' : ''}<w:spacing w:before="${before}" w:after="${after}"/>${indent ? '<w:ind w:left="360" w:hanging="360"/>' : ''}<w:jc w:val="${align}"/></w:pPr>${runs}</w:p>`;
const cell = (t, width, { align = 'left', color = BLUE, span = 1 } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${para(run(t, { color }), { align, before: 60, after: 60 })}</w:tc>`;
const row = (cells, head) => `<w:tr><w:trPr><w:cantSplit/>${head ? '<w:tblHeader/>' : ''}</w:trPr>${cells}</w:tr>`;

function table(s, serial) {
  const COLS = serial ? [680, 7940, 1840] : [0, 8620, 1840], no = t => (serial ? cell(t, COLS[0], { align: 'center', color: RED }) : '');
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="double" w:sz="4" w:space="0" w:color="000000"/>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="10460" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${COLS.filter(Boolean).map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
    + row(no('S. No.') + cell('Particulars / Description', COLS[1], { align: 'center', color: RED }) + cell('Amount (₹)', COLS[2], { align: 'center', color: RED }), true)
    + s.items.map((it, i) => row(no(i + 1) + cell(it.text, COLS[1]) + cell(it.amount, COLS[2], { align: 'right', color: RED }))).join('')
    + (s.total ? row(cell(s.totalLabel, COLS[0] + COLS[1], { align: 'right', color: RED, span: serial ? 2 : 1 }) + cell(s.total, COLS[2], { align: 'right', color: RED })) : '') + '</w:tbl>';
}
function picture({ w, h }, id, maxW, maxH, corner = false) {
  const k = Math.min(maxW / w, maxH / h) * 12700, cx = Math.round(w * k), cy = Math.round(h * k);
  const name = corner ? 'Logo' : 'Signature';
  // The logo floats in the top left corner so the centred heading keeps its place.
  const [start, end] = corner
    ? ['<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="margin"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="margin"><wp:posOffset>0</wp:posOffset></wp:positionV>', '</wp:anchor>']
    : ['<wp:inline>', '</wp:inline>'];
  return `<w:r><w:drawing>${start}<wp:extent cx="${cx}" cy="${cy}"/>${corner ? '<wp:wrapNone/>' : ''}<wp:docPr id="${id}" name="${name}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>${end}</w:drawing></w:r>`;
}

const image = p => Uint8Array.from(atob(p.data.split(',')[1]), c => c.charCodeAt(0));
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), out = [], central = []; let at = 0, dir = 0;
  const bytes = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); for (const [o, n, x] of fields) n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); return new Uint8Array(v.buffer); };
  for (const [name, content] of files) {
    const n = enc.encode(name), data = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(data);
    const DATE = 0x21; // 1 January 1980, the earliest date a zip can hold
    central.push(bytes(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [14, 2, DATE], [16, 4, crc], [20, 4, data.length], [24, 4, data.length], [28, 2, n.length], [42, 4, at]]), n);
    out.push(bytes(30, [[0, 4, 0x04034b50], [4, 2, 20], [12, 2, DATE], [14, 4, crc], [18, 4, data.length], [22, 4, data.length], [26, 2, n.length]]), n, data);
    at += 30 + n.length + data.length; dir += 46 + n.length;
  }
  return new Blob([...out, ...central, bytes(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, dir], [16, 4, at]])], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/** b: the bill with typeName, a printable date, and per section total / totalLabel / words already worked out. */
export function makeDocx(b) {
  const mid = { align: 'center' };
  const body = [
    para(picture(b.logo, 3, 70, 80, true) + run(b.heading, { size: 14, color: RED, line: true }), mid),
    para(run(b.address, { size: 10.5, color: NAVY }), mid),
    para(run(`Cell: ${b.cell}   E.mail: `, { size: 11, color: NAVY }) + run(b.email, { size: 11, color: NAVY, line: true }), mid),
    b.owner && para(run('Proprietorship: ', { size: 11, color: RED }) + run(b.owner, { size: 11, color: NAVY }), mid),
    para(run(b.typeName, { size: 16, color: NAVY, line: true }), { ...mid, before: 160, after: 160 }),
    para(run(`Date: ${b.date}`, { size: 12.5, color: NAVY }) + (b.no ? '<w:r><w:tab/></w:r>' + run(`Bill No: ${b.no}`, { size: 12.5, color: NAVY }) : ''), { tab: true }),
    para(run(`To: ${b.to}`, { size: 12.5, color: NAVY }), { after: 160 }),
    ...b.sections.flatMap(s => [
      s.title && para(run(s.title, { size: 13, color: RED, line: true }), { before: 160, after: 100, next: true }),
      table(s, b.serial !== false), para(s.words ? run(`Amount in words: ${s.words}`, { color: NAVY }) : '', { before: 100 })]),
    ...(b.notes.length ? [para(run('IMPORTANT NOTES', { size: 13, color: RED }), { before: 160, after: 100, next: true }), ...b.notes.map((n, i) => para(run(`${i + 1}.  ${n}`, { bold: false }), { indent: true }))] : []),
    b.seal && para(picture(b.seal, 1, 120, 64), { align: 'right', before: 200, next: true }), b.seal && para(run('Authorised Signature', { size: 10.5, color: NAVY }), { align: 'right' }),
    para(run('Thank you!', { size: 16, color: RED }), { ...mid, before: 480 }),
    para(run('Thank you for choosing Sivam Decoration & Events. We look forward to serving you again!', { size: 10.5 }), mid),
  ].filter(Boolean).join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="${PKG}/relationships">${b.seal ? `<Relationship Id="rId1" Type="${REL}/image" Target="media/seal.png"/>` : ''}<Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${REL}/image" Target="media/logo.png"/></Relationships>`],
    ['word/styles.xml', `${X}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:lang w:val="en-IN"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`],
    ['word/document.xml', `${X}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${REL}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/media/logo.png', image(b.logo)], ...(b.seal ? [['word/media/seal.png', image(b.seal)]] : []),
  ]);
}
