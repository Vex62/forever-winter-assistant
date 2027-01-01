import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { descarga } from '../datos/descarga.ts';
import { ErrorFormato, normaliza } from '../datos/normaliza.ts';
import { leeNoticias, STEAM } from '../datos/noticias.ts';
import type { BaseDatos, Noticia } from '../tipos.ts';
import { limpiarArticulo } from './articulo.ts';

export const WIKI = 'https://theforeverwinter.wiki.gg';
export const urlPagina = (titulo: string) => `${WIKI}/wiki/${encodeURIComponent(titulo.replace(/ /g, '_')).replace(/%2F/g, '/')}`;

export type CodigoError = 'sinRed' | 'rechazada' | 'formato' | 'noExiste';
export class ErrorRed extends Error {
  codigo: CodigoError;
  constructor(codigo: CodigoError) { super(codigo); this.codigo = codigo; }
}
const nativa = Capacitor.isNativePlatform();

/** En Android va por HTTP nativo (sin CORS). Solo se conecta a la wiki y a Steam; lo único que sale es lo que se busca o abre en la wiki. */
async function json(url: string): Promise<any> {
  let r;
  try {
    r = await CapacitorHttp.get({ url, headers: nativa ? { 'User-Agent': 'FanGuideApp/1.0 (unofficial, non-commercial)' } : {}, disableRedirects: true, connectTimeout: 15_000, readTimeout: 30_000 });
  } catch {
    throw new ErrorRed('sinRed');
  }
  if (r.status !== 200) throw new ErrorRed('rechazada');
  if (typeof r.data !== 'string') return r.data;
  try { return JSON.parse(r.data); } catch { throw new ErrorRed('formato'); }
}

async function wiki(params: Record<string, string>): Promise<any> {
  const q = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  if (!nativa) q.set('origin', '*');
  const d = await json(`${WIKI}/api.php?${q}`);
  if (d?.error) throw new ErrorRed(d.error.code === 'missingtitle' ? 'noExiste' : 'rechazada');
  return d;
}

export async function bajaDatos(avance: (n: number) => void): Promise<BaseDatos> {
  try {
    return normaliza(await descarga(wiki, avance), new Date().toISOString());
  } catch (e) {
    throw e instanceof ErrorRed ? e : e instanceof ErrorFormato ? new ErrorRed('formato') : new ErrorRed('formato');
  }
}

export async function bajaNoticias(): Promise<Noticia[]> {
  // En desarrollo, Steam no permite CORS: pasa por el proxy de Vite.
  const d = await json(nativa ? STEAM : STEAM.replace('https://api.steampowered.com', `${location.origin}/steam`));
  try { return leeNoticias(d); } catch { throw new ErrorRed('formato'); }
}

export async function buscaPaginas(consulta: string): Promise<string[]> {
  const d = await wiki({ action: 'query', list: 'search', srsearch: consulta, srlimit: '20' });
  return (d?.query?.search ?? []).map((s: { title: string }) => s.title);
}

export async function leeArticulo(titulo: string) {
  const d = await wiki({ action: 'parse', page: titulo, prop: 'text', redirects: '1', disablelimitreport: '1', disableeditsection: '1' });
  return { titulo: String(d?.parse?.title ?? titulo), html: limpiarArticulo(String(d?.parse?.text ?? '')) };
}
