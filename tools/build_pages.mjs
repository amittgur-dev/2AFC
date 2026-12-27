// Assembles everything GitHub Pages serves for this repository into one
// folder: study 1 at /1/, study 2 at /2/, study 3 at /3/, the colleagues' preview at
// /preview/, the colleagues' copy of study 2 at /2-try/ (with the shared runner at /shared/), a blank root page and
// .nojekyll. Each study is the same build as tools/build_site.mjs makes for
// a single-site host, so a study works the same wherever it is served.
//
// Usage: node tools/build_pages.mjs [outDir]   (default dist-pages/)
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist-pages'));
if (out === ROOT || out === path.join(ROOT, 'site')) throw new Error('refusing to build into the source tree');
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
for (const study of ['1', '2', '3', '4']) execFileSync('node', [path.join(ROOT, 'tools/build_site.mjs'), study, path.join(out, study)], {stdio: 'inherit'});
fs.rmSync(path.join(out, '2', 'preview'), {recursive: true, force: true}); // served at /preview/ instead
fs.cpSync(path.join(ROOT, 'site', 'preview'), path.join(out, 'preview'), {recursive: true});
fs.cpSync(path.join(ROOT, 'site', '2-try'), path.join(out, '2-try'), {recursive: true}); // study 2 for colleagues; reads /2/ and /shared/
fs.cpSync(path.join(ROOT, 'site', 'shared'), path.join(out, 'shared'), {recursive: true});
// Browsers keep each file for ten minutes (GitHub Pages sends max-age=600) and
// a reload asks again only for the page itself. So the pages of study 2 and of
// its copy load their scripts and styles as file.js?v=<hash of all of them>:
// after a change a reload brings all the new files together, never old texts or
// a mix of old and new. The Lines studies are served as they are.
const stamped = ['2', '2/shared', '2-try'].flatMap(d => fs.readdirSync(path.join(out, d)).filter(f => /\.(html|js|css)$/.test(f)).map(f => path.join(out, d, f)));
const version = createHash('sha256').update(stamped.map(f => fs.readFileSync(f, 'utf8')).join('\0')).digest('hex').slice(0, 10);
for (const f of stamped.filter(f => !f.endsWith('.css'))) {
  let text = fs.readFileSync(f, 'utf8');
  if (f.startsWith(path.join(out, '2-try'))) text = text.replaceAll('../shared/', '../2/shared/');
  text = f.endsWith('.html') ? text.replace(/((?:src|href)="[^":?]+\.(?:js|css))"/g, `$1?v=${version}"`)
    : text.replace(/(from '\.[^'?]+\.js)'/g, `$1?v=${version}'`).replaceAll("'../2/index.html'", `'../2/index.html?v=${version}'`);
  if (/(?:from '\.[^'?]+|(?:src|href)="[^":?]+\.(?:js|css))['"]/.test(text)) throw new Error('a file is loaded without its version in ' + f);
  fs.writeFileSync(f, text);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Studies</title></head><body></body></html>\n');
const count = dir => fs.readdirSync(dir, {withFileTypes: true}).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
for (const f of ['1/index.html', '1/shared/app.js', '2/index.html', '2/shared/app.js', '3/index.html', '3/shared/app.js', 'preview/index.html', 'preview/main.js', '2-try/index.html', '2-try/main.js', 'shared/app.js', 'shared/style.css', '.nojekyll']) if (!fs.existsSync(path.join(out, f))) throw new Error('missing ' + f);
console.log(`Built the Pages site into ${out} (${count(out)} files): /1/, /2/, /2-try/, /3/, /4/, /preview/`);
