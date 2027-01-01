// Prueba de humo en Edge/Chrome sin ventana, a tamaño de móvil: recorre la app, guarda capturas y sale con 1 si hay errores.
// Uso: node scripts/capturas.mjs [url] [carpeta]   (por defecto http://localhost:5199 y .capturas/)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:5199';
const destino = process.argv[3] ?? '.capturas';
const navegador = [process.env.NAVEGADOR, `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`, `${process.env.ProgramFiles}/Microsoft/Edge/Application/msedge.exe`, `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`].find((x) => x && existsSync(x));
if (!navegador) throw new Error('No encuentro Edge ni Chrome (NAVEGADOR=ruta).');
mkdirSync(destino, { recursive: true });
const perfil = mkdtempSync(join(tmpdir(), 'fwa-'));
const p = spawn(navegador, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok, mal) => {
  let s = '';
  p.stderr.on('data', (d) => { const m = /ws:\/\/\S+/.exec((s += d)); if (m) ok(m[0]); });
  setTimeout(() => mal(new Error('El navegador no arranca')), 15_000).unref();
}));
await new Promise((ok) => (ws.onopen = ok));
let id = 0;
const espera = new Map();
const errores = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { espera.get(m.id)?.(m); espera.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errores.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errores.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
};
let sesion;
const cdp = (method, params = {}) => new Promise((ok) => { const n = ++id; espera.set(n, ok); ws.send(JSON.stringify({ id: n, method, params, sessionId: sesion })); });
const { result: { targetId } } = await cdp('Target.createTarget', { url: 'about:blank' });
sesion = (await cdp('Target.attachToTarget', { targetId, flatten: true })).result.sessionId;
await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map((m) => cdp(m)));
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1.5, mobile: true });
const js = async (expression) => {
  const r = (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result;
  if (r.exceptionDetails) errores.push(`${expression}: ${r.exceptionDetails.exception?.description}`);
  return r.result?.value;
};
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const foto = async (n) => { await pausa(250); writeFileSync(join(destino, `${n}.png`), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
/** Pulsa el primer elemento visible cuyo texto empieza así. */
const pulsa = async (t) => { if (!(await js(`(()=>{const t=${JSON.stringify(t)},l=[...document.querySelectorAll('button')].filter(e=>e.offsetParent),x=e=>e.textContent.trim();const e=l.find(e=>x(e)===t)??l.find(e=>x(e).startsWith(t));e?.click();return !!e})()`))) errores.push(`No encuentro «${t}»`); await pausa(200); };
const escribe = (t) => js(`(()=>{const e=[...document.querySelectorAll('input[type=search]')].find(e=>e.offsetParent);e.value=${JSON.stringify(t)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);

try {
  await cdp('Page.navigate', { url });
  for (let i = 0; i < 60 && !(await js('!!document.querySelector("dialog[open]")')); i++) await pausa(150);
  await foto('01-aviso');
  await pulsa('Understood'); await foto('02-objetos'); await pulsa('Category'); await foto('02b-selector'); await pulsa('Ammo');
  await pulsa('Ammo'); await pulsa('Category'); await escribe('bolts'); await pausa(150); await pulsa('Bolts'); await foto('03-objeto');
  await pulsa('Quests'); await foto('04-misiones');
  await pulsa('Routes'); await foto('05-rutas'); await pulsa('Railgun'); await foto('06-ruta');
  await pulsa('Trial by Extraction Pt. 1'); await foto('07-mision');
  await pulsa('Innards'); await foto('08-innards'); await pulsa('Shopping list'); await foto('09-compra');
  await pulsa('Intel'); await foto('10-intel'); await pulsa('Hot-Fix'); await foto('11-noticia');
  await pulsa('Back'); await pulsa('Castellano'); await js(`document.querySelector('main').scrollTo(0,99999)`); await foto('12-ajustes-es');
  await pulsa('Legal'); await foto('13-legal-es');
  const ancho = await js('document.documentElement.scrollWidth'); if (ancho > 390) errores.push(`Desborda a lo ancho: ${ancho}px`);
} finally {
  await cdp('Browser.close'); p.kill();
  await pausa(300); try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
console.log(errores.length ? `✗ ${errores.length} errores:\n${[...new Set(errores)].join('\n')}` : `✓ Sin errores. Capturas en ${destino}/`);
process.exit(errores.length ? 1 : 0);
