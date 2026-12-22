// Renders every 2AFC question at physical size to a PDF (A4 landscape),
// grouped by reference in canonical order.
// Run: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tools/build_questions_pdf.mjs [experiment] [out.pdf]
//   experiment: '1' (Lines with edges, default), '2' (Similarity with rotation), '3' (Lines with edges 2) or '4' (Lines with edges 3): the folder under site/
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exp = process.argv[2] ?? '1';
const DATA = {'1': 'data', '2': 'data/preview/squares-diamonds', '3': 'data/lines-with-edges-2', '4': 'data/lines-with-edges-3'}[exp];
if (!DATA) throw new Error('experiment must be 1, 2, 3 or 4');
const SITE = path.join(ROOT, 'site', exp);
const {assets, trials} = await import(path.join(SITE, 'stimuli.js'));
const {STAGE, LABEL, placeObjects} = await import(path.join(ROOT, 'site/shared/geometry.js'));
const {config} = await import(path.join(SITE, 'config.js'));
const POS = {...STAGE.positions, ...(config.layout?.positions ?? {})};
const SIZE = {width: config.layout?.stage?.width ?? STAGE.width, height: config.layout?.stage?.height ?? STAGE.height};
let notation, dims;
const linesStudy = exp !== '2'; // the line studies share the notation files
if (linesStudy) {
  const rows = fs.readFileSync(path.join(ROOT, DATA, 'stimuli-notation.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.match(/("[^"]*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, ''))); // quoted names may contain commas
  notation = Object.fromEntries(rows.map(c => [c[0], c[5]]));
  const measure = Object.fromEntries(rows.map(c => [c[0], c]));
  const mm = v => (v === '' ? null : String(+v));
  dims = id => { const c = measure[id]; const body = c[10] ? `body ${mm(c[10])} × ${mm(c[11])} mm (length × thickness)` : 'no line'; const what = exp === '1' ? 'edges' : 'objects'; const edges = c[13] ? `${what} ${mm(c[13])} × ${mm(c[14])} mm` : `no ${what}`; return `${body}, ${edges}`; };
} else {
  // Other experiments carry a description and a dimensions string on each asset.
  notation = Object.fromEntries(Object.entries(assets).map(([id, a]) => [id, a.description ?? id]));
  dims = id => assets[id].dimensions ?? `${assets[id].widthMm} × ${assets[id].heightMm} mm`;
}
const out = process.argv[3] ?? path.join(ROOT, DATA, 'questions-by-reference.pdf');
const svg = id => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(SITE, assets[id].src)).toString('base64');
// Centres as the app places them (geometry.js placeObjects: fixed positions, the oversize-pair and ground-line rules).
let at = POS;
const obj = (id, label) => { const a = assets[id]; const [x, y] = at[label]; return `<div class="o" style="left:${x - a.widthMm / 2}mm;top:${y - a.heightMm / 2}mm;width:${a.widthMm}mm;height:${a.heightMm}mm"><span style="top:-${LABEL.offsetAboveMm}mm;font-size:${LABEL.fontSizeMm}mm">${label}</span><img src="${svg(id)}"></div>`; };
// Caption under a comparison object (other experiments): what it is, minimal.
const caption = (id, label) => { const a = assets[id]; const [x, y] = at[label]; return `<div class="c" style="left:${x}mm;top:${y + a.heightMm / 2 + 3}mm">${notation[id]}</div>`; };
const pages = trials.map((t, i) => { const A = `${t.family}-A`, B = `${t.family}-${t.left}`, C = `${t.family}-${t.right}`; return linesStudy ? `<section>
<header><div class="q">Question ${i + 1} of ${trials.length} &middot; trial ${t.id}</div><div class="t">${t.name} (${t.group})</div><div class="n"><b>Object A</b> = ${notation[A]} &nbsp;&middot;&nbsp; <b>Object B</b> = ${notation[B]} &nbsp;&middot;&nbsp; <b>Object C</b> = ${notation[C]}</div></header>
<h1>Which is more similar to A?</h1>
${(at = placeObjects({A: assets[A], B: assets[B], C: assets[C]}, {...config.layout, stage: SIZE, positions: POS}), '')}<div class="stage">${obj(A, 'A')}${obj(B, 'B')}${obj(C, 'C')}</div>
<footer>When printed at 100% on A4. <b>Object A</b>: ${dims(A)}. <b>Object B</b>: ${dims(B)}. <b>Object C</b>: ${dims(C)}.</footer></section>` : `<section>
<header><div class="q">Question ${i + 1} of ${trials.length} &middot; trial ${t.id}</div><div class="t">${t.name}</div></header>
<h1>Which is more similar to A?</h1>
${(at = placeObjects({A: assets[A], B: assets[B], C: assets[C]}, {...config.layout, stage: SIZE, positions: POS}), '')}<div class="stage">${obj(A, 'A')}${obj(B, 'B')}${obj(C, 'C')}${caption(B, 'B')}${caption(C, 'C')}</div></section>`; }).join('');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:A4 landscape;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Optima,"Segoe UI",Arial,sans-serif;color:#000;background:#fff}
section{width:297mm;height:210mm;page-break-after:always;position:relative;padding:12mm 0 0}
header{position:absolute;top:6mm;left:12mm;right:12mm}
header .q{font-size:3mm;color:#444}header .t{font-size:5.5mm;margin-top:1.5mm}header .n{font-size:4.5mm;margin-top:1.5mm}
h1{font-size:6mm;font-weight:500;text-align:center;margin:22mm 0 6mm}
.stage{position:relative;width:${SIZE.width}mm;height:${SIZE.height}mm;margin:0 auto}
.o{position:absolute}.o span{position:absolute;left:50%;transform:translateX(-50%);line-height:1}.o img{display:block;width:100%;height:100%}
.c{position:absolute;transform:translateX(-50%);font-size:4mm;white-space:nowrap}
footer{position:absolute;bottom:6mm;left:12mm;right:12mm;font-size:3.6mm;line-height:1.5}
</style></head><body>${pages}</body></html>`;
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent(html, {waitUntil: 'load'});
await page.pdf({path: out, format: 'A4', landscape: true, printBackground: true, preferCSSPageSize: true});
await browser.close();
console.log(`Wrote ${trials.length} pages to ${out}`);
