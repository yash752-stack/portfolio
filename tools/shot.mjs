// Screenshot a scene at fixed times, or any page of the site.
//   node tools/shot.mjs scene <id> 2 8 14 20      -> shots/<id>-t2.png ...
//   node tools/shot.mjs page index.html 1440x900 [name] [virtualTimeMs]  -> shots/<name>.png
// Also prints any "JSERR" text found in the page (dumped DOM).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const out = join(root, 'shots'); mkdirSync(out, { recursive: true });
const prof = mkdtempSync(join(tmpdir(), 'pfshot-'));
const base = ['--headless=new', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--user-data-dir=${prof}`];

function shoot(url, file, size, vt = 2500) {
  const r = spawnSync(chrome, [...base, `--window-size=${size}`, `--virtual-time-budget=${vt}`, `--screenshot=${file}`, url], { encoding: 'utf8', timeout: 90000 });
  const d = spawnSync(chrome, [...base, `--window-size=${size}`, `--virtual-time-budget=${vt}`, '--dump-dom', url], { encoding: 'utf8', timeout: 90000, maxBuffer: 1 << 28 });
  const m = (d.stdout || '').match(/JSERR: [^<]*/g);
  console.log((existsSync(file) ? 'wrote ' : 'FAILED ') + file + (m ? '\n  ' + m.join('\n  ') : ''));
  return r.status;
}

const [mode, a, ...rest] = process.argv.slice(2);
if (mode === 'scene') {
  const times = rest.length ? rest : ['3', '10', '18'];
  for (const t of times) shoot(pathToFileURL(join(root, 'scene.html')).href + `?scene=${a}&t=${t}`, join(out, `${a}-t${t}.png`), '1200,760');
} else if (mode === 'page') {
  const size = (rest[0] || '1440x900').replace('x', ',');
  const name = rest[1] || a.replace(/\W+/g, '_');
  shoot(pathToFileURL(join(root, a.split('?')[0])).href + (a.includes('?') ? '?' + a.split('?')[1] : ''), join(out, `${name}.png`), size, parseInt(rest[2] || '4000', 10));
} else {
  console.log('usage: node tools/shot.mjs scene <id> <t...> | page <file> <WxH> [name] [virtualTimeMs]');
}
