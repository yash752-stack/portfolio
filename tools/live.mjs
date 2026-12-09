// Real-time check of the player: opens the page in headless Chrome, waits real seconds, screenshots.
//   node tools/live.mjs "index.html?s=voicekb" 1440x900 name 6 14     -> shots/name-6s.png, shots/name-14s.png
// Also prints console errors and the current slide id at each shot.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const [page, size = '1440x900', name = 'live', ...secs] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number), port = 9333 + Math.floor(process.pid % 500);
const [file, query] = page.split('?');
const url = pathToFileURL(join(root, file)).href + (query ? '?' + query : '');
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars', '--no-first-run',
  '--allow-file-access-from-files', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pflive-'))}`, `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const wait = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m.result); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') console.log('  PAGE ERROR: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('  console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300)); });
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await send('Page.navigate', { url });
  let at = 0;
  for (const s of (secs.length ? secs : ['5']).map(Number)) {
    await sleep((s - at) * 1000); at = s;
    const cur = await send('Runtime.evaluate', { expression: `(document.querySelector('.slide.on')||{dataset:{}}).dataset.id + ' | films: ' + [...document.querySelectorAll('.slide.on [data-scene],.slide.on [data-gl]')].map(h => (h._m||h._g||{}).t).map(t => t==null?'?':t.toFixed(1)).join(',')`, returnByValue: true });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const out = join(root, 'shots', `${name}-${s}s.png`); writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log(`wrote ${out}   slide: ${cur.result.value}`);
  }
  ws.close();
} finally { proc.kill(); }
