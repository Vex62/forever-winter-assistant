import type { Noticia } from '../tipos.ts';
import { sinEntidades } from './normaliza.ts';

export const STEAM = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2828860&count=12&maxlength=0&feeds=steam_community_announcements&format=json';
const MAX_TEXTO = 12_000;

/** BBCode de Steam → texto plano con saltos de línea y viñetas. */
export function textoSteam(s: string): string {
  return sinEntidades(s.slice(0, 40_000))
    .replace(/\[(img|previewyoutube|video)[^\]]*\][\s\S]*?\[\/\1\]/gi, '')
    .replace(/\[\*\]/g, '\n• ')
    .replace(/\[\/?(?:p|h\d|list|olist|\*|tr|table|quote)[^\]]*\]/gi, '\n')
    .replace(/\[\/?[a-z][^\]]*\]/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n\s*•\s*\n+\s*/g, '\n• ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(\n•[^\n]*)\n+(?=•)/g, '$1\n')
    .trim()
    .slice(0, MAX_TEXTO);
}

export function leeNoticias(json: any): Noticia[] {
  const l = json?.appnews?.newsitems;
  if (!Array.isArray(l)) throw new Error('Steam: respuesta no válida');
  return l
    .filter((n) => n?.gid && n.title && Number.isFinite(n.date))
    .map((n) => ({
      id: String(n.gid), titulo: sinEntidades(String(n.title)), fecha: new Date(n.date * 1000).toISOString(),
      url: `https://store.steampowered.com/news/app/2828860/view/${encodeURIComponent(String(n.gid))}`, texto: textoSteam(String(n.contents ?? '')),
    }));
}

/** Versión del juego («0.9.8.1») citada en la noticia, si la hay. */
export const versionDe = (n: Noticia) => /\b(\d+\.\d+(?:\.\d+){1,2})\b/.exec(n.titulo)?.[1] ?? null;
