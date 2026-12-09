// Generates original line art inspired by the Brihadeeswarar (Big Temple) vimana, Thanjavur.
// Output: src/assets/svg/big-temple.svg (stroke-only, every path uses pathLength=1 for draw-on animations)
import { writeFileSync } from 'node:fs';
const P = []; const r = n => Math.round(n * 10) / 10;
const add = (d, cls = '') => P.push(`<path pathLength="1"${cls ? ` class="${cls}"` : ''} d="${d}"/>`);
const line = (x1, y1, x2, y2, c) => add(`M${r(x1)} ${r(y1)}H${r(x2)}`.replace(`H${r(x2)}`, y1 === y2 ? `H${r(x2)}` : `L${r(x2)} ${r(y2)}`), c);
const rect = (x, y, w, h, c) => add(`M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`, c);
const kudu = (cx, by, w, h, c) => { // small arched niche / miniature shrine
  const x = cx - w / 2, sh = h * 0.55;
  add(`M${r(x)} ${r(by)}V${r(by - sh)}C${r(x)} ${r(by - h)} ${r(x + w)} ${r(by - h)} ${r(x + w)} ${r(by - sh)}V${r(by)}`, c);
};
const W = 1200, G = 640; // ground
// ground + steps
add(`M0 ${G}H${W}`, 'g'); add(`M40 ${G + 14}H1160`, 'g t'); add(`M110 ${G + 26}H1090`, 'g t');

/* ---------- Main vimana ---------- */
const cx = 760;
// plinth with mouldings
[[440, 0], [432, 10], [436, 20], [428, 30]].forEach(([w, d]) => line(cx - w / 2, G - d, cx + w / 2, G - d));
add(`M${cx - 214} ${G - 30}V${G}M${cx + 214} ${G - 30}V${G}`);
// two storey base wall with pilasters and koshta niches
const bw = 380, b1 = G - 30, storey = 70;
for (let s = 0; s < 2; s++) {
  const top = b1 - storey * (s + 1), bot = b1 - storey * s;
  rect(cx - bw / 2, top, bw, storey);
  line(cx - bw / 2 - 8, top, cx + bw / 2 + 8, top); line(cx - bw / 2 - 8, top + 6, cx + bw / 2 + 8, top + 6, 't');
  for (let i = 0; i <= 10; i++) { const x = cx - bw / 2 + i * bw / 10; line(x, top + 6, x, bot, 't'); }
  for (let i = 0; i < 10; i += 2) { const x = cx - bw / 2 + (i + 1) * bw / 10; kudu(x, bot - 6, 18, 44, 't'); }
}
// pyramidal tower: 13 talas
const tBase = b1 - storey * 2, tTop = 168, n = 13; const w0 = 360, w1 = 92;
for (let i = 0; i < n; i++) {
  const y = tBase - (tBase - tTop) * i / n, y2 = tBase - (tBase - tTop) * (i + 1) / n;
  const wa = w0 - (w0 - w1) * i / n, wb = w0 - (w0 - w1) * (i + 1) / n;
  add(`M${r(cx - wa / 2)} ${r(y)}L${r(cx - wb / 2)} ${r(y2)}M${r(cx + wa / 2)} ${r(y)}L${r(cx + wb / 2)} ${r(y2)}`);
  line(cx - wb / 2 - 6, y2, cx + wb / 2 + 6, y2); // cornice
  const h = (y - y2) * 0.78, count = Math.max(3, Math.floor(wb / 24)); const step = wb / count;
  for (let k = 0; k < count; k++) kudu(cx - wb / 2 + step * (k + 0.5), y, step * 0.62, h, 't');
}
// griva (neck) + octagonal dome + kalasha
const gy = tTop; rect(cx - 34, gy - 16, 68, 16);
for (let i = -1; i <= 1; i++) line(cx + i * 22, gy - 16, cx + i * 22, gy, 't');
add(`M${cx - 54} ${gy - 16}C${cx - 60} ${gy - 58} ${cx - 26} ${gy - 80} ${cx} ${gy - 82}C${cx + 26} ${gy - 80} ${cx + 60} ${gy - 58} ${cx + 54} ${gy - 16}Z`);
add(`M${cx - 30} ${gy - 16}C${cx - 32} ${gy - 54} ${cx - 14} ${gy - 78} ${cx} ${gy - 82}M${cx + 30} ${gy - 16}C${cx + 32} ${gy - 54} ${cx + 14} ${gy - 78} ${cx} ${gy - 82}`, 't');
kudu(cx, gy - 22, 22, 30, 't');
add(`M${cx - 9} ${gy - 82}C${cx - 16} ${gy - 92} ${cx - 8} ${gy - 104} ${cx} ${gy - 104}C${cx + 8} ${gy - 104} ${cx + 16} ${gy - 92} ${cx + 9} ${gy - 82}Z`);
add(`M${cx} ${gy - 104}V${gy - 126}M${cx - 5} ${gy - 112}H${cx + 5}`);

/* ---------- Gopuram (gateway) ---------- */
const gx = 255, gbw = 230, gb = G - 18, gh = 96;
line(gx - gbw / 2 - 14, G - 18, gx + gbw / 2 + 14, G - 18); add(`M${gx - gbw / 2 - 14} ${G - 18}V${G}M${gx + gbw / 2 + 14} ${G - 18}V${G}`);
rect(gx - gbw / 2, gb - gh, gbw, gh);
add(`M${gx - 22} ${gb}V${gb - 58}C${gx - 22} ${gb - 74} ${gx + 22} ${gb - 74} ${gx + 22} ${gb - 58}V${gb}`); // doorway
for (let i = 1; i < 6; i++) { const x = gx - gbw / 2 + i * gbw / 6; if (Math.abs(x - gx) > 30) line(x, gb - gh, x, gb, 't'); }
const gt = 5, gTop = 330; let wPrev = gbw;
for (let i = 0; i < gt; i++) {
  const y = gb - gh - (gb - gh - gTop) * i / gt, y2 = gb - gh - (gb - gh - gTop) * (i + 1) / gt;
  const wb = gbw - (gbw - 132) * (i + 1) / gt;
  add(`M${r(gx - wPrev / 2)} ${r(y)}L${r(gx - wb / 2)} ${r(y2)}M${r(gx + wPrev / 2)} ${r(y)}L${r(gx + wb / 2)} ${r(y2)}`);
  line(gx - wb / 2 - 5, y2, gx + wb / 2 + 5, y2);
  const count = Math.floor(wb / 26), step = wb / count;
  for (let k = 0; k < count; k++) kudu(gx - wb / 2 + step * (k + 0.5), y, step * 0.6, (y - y2) * 0.75, 't');
  wPrev = wb;
}
// barrel vault (sala) crown with finials
add(`M${gx - 78} ${gTop}C${gx - 86} ${gTop - 34} ${gx - 60} ${gTop - 48} ${gx - 40} ${gTop - 48}H${gx + 40}C${gx + 60} ${gTop - 48} ${gx + 86} ${gTop - 34} ${gx + 78} ${gTop}`);
kudu(gx - 70, gTop - 6, 16, 30, 't'); kudu(gx + 70, gTop - 6, 16, 30, 't');
for (let i = -2; i <= 2; i++) { const x = gx + i * 22; add(`M${x - 5} ${gTop - 48}C${x - 8} ${gTop - 56} ${x - 3} ${gTop - 62} ${x} ${gTop - 62}C${x + 3} ${gTop - 62} ${x + 8} ${gTop - 56} ${x + 5} ${gTop - 48}M${x} ${gTop - 62}V${gTop - 72}`, 't'); }

/* ---------- Nandi mandapam ---------- */
const nx = 488, nb = G - 10;
line(nx - 64, nb, nx + 64, nb); add(`M${nx - 64} ${nb}V${G}M${nx + 64} ${nb}V${G}`);
for (let i = 0; i < 5; i++) { const x = nx - 52 + i * 26; add(`M${x} ${nb}V${nb - 70}M${x - 5} ${nb - 70}H${x + 5}`, 't'); }
add(`M${nx - 74} ${nb - 70}H${nx + 74}L${nx + 66} ${nb - 82}H${nx - 66}Z`);
add(`M${nx - 40} ${nb - 82}L${nx - 30} ${nb - 104}H${nx + 30}L${nx + 40} ${nb - 82}`);
add(`M${nx - 22} ${nb - 104}C${nx - 24} ${nb - 124} ${nx + 24} ${nb - 124} ${nx + 22} ${nb - 104}M${nx} ${nb - 121}V${nb - 132}`, 't');
// Nandi silhouette (resting bull)
add(`M${nx - 30} ${nb}C${nx - 30} ${nb - 18} ${nx - 14} ${nb - 26} ${nx + 6} ${nb - 24}C${nx + 14} ${nb - 34} ${nx + 26} ${nb - 34} ${nx + 28} ${nb - 26}C${nx + 34} ${nb - 22} ${nx + 32} ${nb - 12} ${nx + 26} ${nb - 10}C${nx + 26} ${nb - 4} ${nx + 30} ${nb} ${nx + 30} ${nb}`, 't');

/* ---------- Prakara wall + palms ---------- */
add(`M110 ${G - 8}H${gx - gbw / 2 - 14}M${gx + gbw / 2 + 14} ${G - 8}H${nx - 64}M${nx + 64} ${G - 8}H${cx - 220}M${cx + 220} ${G - 8}H1100`, 't');
const palm = (x, h, lean) => {
  const tx = x + lean, ty = G - h;
  add(`M${x} ${G}C${x + lean * 0.2} ${G - h * 0.4} ${tx - lean * 0.1} ${G - h * 0.8} ${tx} ${ty}`);
  [[-60, 10], [-44, -18], [-14, -30], [20, -28], [50, -14], [64, 14]].forEach(([dx, dy]) =>
    add(`M${tx} ${ty}Q${tx + dx * 0.5} ${ty + dy - 18} ${tx + dx} ${ty + dy + 16}`, 't'));
};
palm(52, 210, 12); palm(92, 150, -8); palm(1110, 230, -16);
// birds
[[940, 190], [968, 172], [1000, 200]].forEach(([x, y]) => add(`M${x - 9} ${y}Q${x - 4} ${y - 6} ${x} ${y}Q${x + 4} ${y - 6} ${x + 9} ${y}`, 't'));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 680" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" role="img" aria-labelledby="bt-title"><title id="bt-title">Line drawing of the Big Temple, Thanjavur</title>${P.join('')}</svg>`;
writeFileSync(new URL('../src/assets/svg/big-temple.svg', import.meta.url), svg);
console.log('paths', P.length, 'bytes', svg.length);
