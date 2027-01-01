import { ALIAS } from '../datos/alias.ts';

export const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’"().]/g, '').replace(/[^a-z0-9+\u0400-\u04ff]+/g, ' ').trim();

/** Distancia de edición con corte: devuelve max+1 en cuanto se pasa. */
function distancia(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let antes: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(prev[j] + 1, fila[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) fila[j] = Math.min(fila[j], antes[j - 2] + 1);
    }
    if (Math.min(...fila) > max) return max + 1;
    antes = prev;
    prev = fila;
  }
  return prev[b.length];
}

function puntosPalabra(q: string, palabras: string[]): number {
  let mejor = 0;
  for (const w of palabras) {
    if (w === q) return 10;
    if (w.startsWith(q)) mejor = Math.max(mejor, 8);
    else if (q.length >= 3 && w.includes(q)) mejor = Math.max(mejor, 5);
    else if (q.length >= 4 && distancia(q, w, q.length >= 7 ? 2 : 1) <= (q.length >= 7 ? 2 : 1)) mejor = Math.max(mejor, 3);
  }
  return mejor;
}

const ENLACES = new Set(['de', 'del', 'la', 'el', 'las', 'los', 'para', 'con']);
/** 0 = no coincide. Acepta erratas y palabras en español. */
export function puntuar(consulta: string, nombre: string): number {
  const n = normalizar(nombre);
  const q = normalizar(consulta);
  if (!q) return 1;
  if (n === q) return 100;
  const palabras = n.split(' ');
  let total = n.startsWith(q) ? 20 : 0;
  const utiles = q.split(' ').filter((t) => !ENLACES.has(t));
  for (const t of utiles.length ? utiles : q.split(' ')) {
    let p = puntosPalabra(t, palabras);
    for (const a of Object.hasOwn(ALIAS, t) ? ALIAS[t].split(' ') : []) p = Math.max(p, puntosPalabra(a, palabras));
    if (!p) return 0;
    total += p;
  }
  return total - n.length / 100;
}

export function buscar<T>(lista: T[], consulta: string, nombre: (x: T) => string): T[] {
  return lista
    .map((x) => ({ x, p: puntuar(consulta, nombre(x)) }))
    .filter((r) => r.p > 0)
    .sort((a, b) => b.p - a.p)
    .map((r) => r.x);
}
