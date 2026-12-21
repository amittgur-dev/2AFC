// Checks the drawn stimuli of study 3 (site/3/assets, drawn from
// measurements by tools/build_lines_stimuli.py) against the researcher's
// handoff SVGs (data/lines-with-edges-2/handoff/stimuli/svg): both are
// rendered at 20 px/mm and compared by bounding box (must agree to 0.05 mm)
// and by overlap of black ink (Jaccard index; must be >= 0.98 except for the
// snake families, whose head outline is study 1's hand-drawn one rather than
// the handoff's traced one, and is reported but not enforced).
// Run: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tools/compare_stimuli.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const {assets} = await import(path.join(ROOT, 'site/3/stimuli.js'));
const SCALE = 20;
const size = text => { const m = /viewBox="([\d. ]+)"/.exec(text); const [, , w, h] = m[1].split(' ').map(Number); return {w, h}; };
const browser = await chromium.launch();
const page = await browser.newPage();
let failures = 0;
const rows = [];
for (const id of Object.keys(assets)) {
  const drawn = fs.readFileSync(path.join(ROOT, 'site/3', assets[id].src), 'utf8');
  const given = fs.readFileSync(path.join(ROOT, 'data/lines-with-edges-2/handoff/stimuli/svg', id + '.svg'), 'utf8');
  const a = size(drawn), b = size(given);
  const boxDiff = Math.max(Math.abs(a.w - b.w), Math.abs(a.h - b.h));
  const W = Math.ceil(Math.max(a.w, b.w) * SCALE), H = Math.ceil(Math.max(a.h, b.h) * SCALE);
  const masks = await page.evaluate(async ([svgA, svgB, W, H, SCALE]) => {
    const mask = async svg => {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); });
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      const m = /viewBox="([\d. ]+)"/.exec(svg)[1].split(' ').map(Number);
      ctx.drawImage(img, 0, 0, m[2] * SCALE, m[3] * SCALE);
      const d = ctx.getImageData(0, 0, W, H).data; const out = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) out[i] = d[i * 4] < 128 ? 1 : 0;
      return Array.from(out);
    };
    return [await mask(svgA), await mask(svgB)];
  }, [drawn, given, W, H, SCALE]);
  let inter = 0, union = 0;
  for (let i = 0; i < masks[0].length; i++) { const x = masks[0][i], y = masks[1][i]; inter += x & y; union += x | y; }
  const jaccard = union ? inter / union : 1;
  const snake = /^1[57]-/.test(id);
  const ok = boxDiff <= 0.05 && (snake || jaccard >= 0.98);
  if (!ok) failures++;
  rows.push(`${id.padEnd(5)} box ${a.w} x ${a.h} vs ${b.w} x ${b.h} (diff ${boxDiff.toFixed(3)} mm)  ink overlap ${(jaccard * 100).toFixed(1)}%${snake ? ' (snake head: study 1 outline)' : ''}${ok ? '' : '  <-- MISMATCH'}`);
}
await browser.close();
console.log(rows.join('\n'));
console.log(failures ? `${failures} mismatches` : `all ${rows.length} drawings match the handoff (boxes within 0.05 mm; ink overlap >= 98% outside the snake families)`);
process.exit(failures ? 1 : 0);
