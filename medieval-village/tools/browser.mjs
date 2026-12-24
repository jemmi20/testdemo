// Drives a headless Chrome over its debugging port. No packages needed (Node 22+).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME || { win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe', darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }[process.platform] || 'google-chrome';
export const PAGE = pathToFileURL(resolve(import.meta.dirname, '../index.html')).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function open({ url = PAGE, width = 1400, height = 788, flags = [], profile = null, still = false } = {}) {
  profile = profile || mkdtempSync(join(tmpdir(), 'village-')); const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars', `--window-size=${width},${height}`, `--user-data-dir=${profile}`, ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); chrome.on('error', no); setTimeout(() => no(Error('Chrome did not start')), 20000); });
  let tab; while (!(tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'))) await sleep(100);
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const waiting = new Map(), errors = [], warnings = [], requests = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) { const text = m.params.args.map(a => a.value || a.description).join(' '); (m.params.type === 'error' ? errors : warnings).push(text); } else if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url); };
  const send = async (method, params = {}) => { const m = await new Promise(r => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }); if (m.error) throw Error(method + ': ' + m.error.message); return m.result; };
  const run = async code => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (const d of ['Runtime', 'Page', 'Network']) await send(d + '.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  // still: hold the page's own frames from the start, so only the test moves time.
  if (still) await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => typeof Village !== "undefined" && Village.app ? 0 : raf(t => { if (typeof Village === "undefined" || !Village.app) f(t); });' });
  // Wait for the village to be ready, after opening or reloading.
  const settle = async () => { for (let i = 0; i < 300 && !errors.length; i++) { if (await run('return typeof Village !== "undefined" && !!Village.app').catch(() => false)) break; await sleep(100); } }; await send('Page.navigate', { url }); await settle();
  // Reload, and wait until the old page has really gone: on a busy computer it can still answer for a while.
  const reload = async () => { await run('window.leaving = true; return 0'); await send('Page.reload'); for (let i = 0; i < 600; i++) { await sleep(100); if (await run('return !window.leaving').catch(() => false)) { if (process.env.VILLAGE_RELOADS) console.log('old page answered for', (i + 1) * 100, 'ms'); return settle(); } } throw Error('the page did not reload'); };
  return {
    send, run, settle, reload, errors, warnings, requests, sleep,
    async shot(quality) { const r = await send('Page.captureScreenshot', quality ? { format: 'jpeg', quality } : { format: 'png' }); return Buffer.from(r.data, 'base64'); },
    // gently: let Chrome shut down by itself, as a person would. keep: leave the profile for next time.
    async close({ gently = false, keep = false } = {}) { const gone = new Promise(r => chrome.on('exit', r)); if (gently) { ws.send(JSON.stringify({ id: ++id, method: 'Browser.close' })); await Promise.race([gone, sleep(8000)]); } ws.close(); chrome.kill(); await Promise.race([gone, sleep(4000)]); await sleep(300); if (keep) return; try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome may hold it a little longer */ } },
  };
}
