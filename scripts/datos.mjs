// Regenera los datos precargados (src/datos/base.json y noticias.json) desde la wiki y el feed oficial de Steam.
// Uso: npm run datos   (Node 24: importa TypeScript directamente)
import { readFileSync, writeFileSync } from 'node:fs';
import { descarga } from '../src/datos/descarga.ts';
import { normaliza } from '../src/datos/normaliza.ts';
import { leeNoticias, STEAM } from '../src/datos/noticias.ts';

const H = { 'User-Agent': 'wiki-data-builder/1.0' };
const json = async (url) => {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(30_000) });
    if (r.ok) return r.json();
    if (i >= 2 || (r.status !== 429 && r.status < 500)) throw new Error(`HTTP ${r.status}`);
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
};
const pide = (p) => json(`https://theforeverwinter.wiki.gg/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...p })}`);

const fichero = (n) => new URL(`../src/datos/${n}`, import.meta.url);
const [crudo, steam] = await Promise.all([descarga(pide), json(STEAM)]);
const base = normaliza(crudo, new Date().toISOString());
const antes = (() => { try { return JSON.parse(readFileSync(fichero('base.json'), 'utf8')); } catch { return null; } })();
writeFileSync(fichero('base.json'), JSON.stringify(base));
writeFileSync(fichero('noticias.json'), JSON.stringify(leeNoticias(steam).slice(0, 6)));
const cuenta = (b) => b && `${b.objetos.length} objetos, ${b.misiones.length} misiones, ${b.recetas.length} recetas`;
console.log(`Antes: ${cuenta(antes) ?? '—'}\nAhora: ${cuenta(base)} · ${Math.round(JSON.stringify(base).length / 1024)} KB`);
