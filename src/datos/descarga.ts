// Descarga de la wiki (API de MediaWiki + Cargo), independiente de cómo se haga la petición.
import { TABLAS, type Crudo, type Fila } from './normaliza.ts';

export type Pide = (params: Record<string, string>) => Promise<any>;
const PAGINA = 500;
const TITULOS = 50;
/** Peticiones simultáneas: pocas, para no cargar la wiki. */
const A_LA_VEZ = 3;

export async function descarga(pide: Pide, avance: (hechas: number) => void = () => {}): Promise<Crudo> {
  let libres = A_LA_VEZ;
  let hechas = 0;
  const cola: (() => void)[] = [];
  const turno: Pide = async (p) => {
    if (libres > 0) libres--;
    else await new Promise<void>((r) => cola.push(r));
    try {
      const r = await pide(p);
      avance(++hechas);
      return r;
    } finally {
      const s = cola.shift();
      if (s) s();
      else libres++;
    }
  };

  const tabla = async (nombre: string, campos: string) => {
    const filas: Fila[] = [];
    for (let desde = 0; desde < 20_000; desde += PAGINA) {
      const d = await turno({ action: 'cargoquery', tables: nombre, fields: `_pageName=Page,${campos}`, limit: String(PAGINA), offset: String(desde), order_by: '_pageName,_ID' });
      const lote = d?.cargoquery as { title: Fila }[] | undefined;
      if (!Array.isArray(lote)) throw new Error(`Cargo ${nombre}: respuesta no válida`);
      for (const x of lote) filas.push(x.title);
      if (lote.length < PAGINA) break;
    }
    return filas;
  };

  const entradas = await Promise.all(Object.entries(TABLAS).map(async ([n, c]) => [n, await tabla(n, c)] as const));
  const crudo = { ...Object.fromEntries(entradas), textos: {} } as Crudo;

  const paginas = crudo.Quests.map((q) => q.Page);
  const tandas: string[][] = [];
  for (let i = 0; i < paginas.length; i += TITULOS) tandas.push(paginas.slice(i, i + TITULOS));
  await Promise.all(tandas.map(async (t) => {
    const d = await turno({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: t.join('|') });
    for (const p of d?.query?.pages ?? []) crudo.textos[p.title] = String(p.revisions?.[0]?.slots?.main?.content ?? '').slice(0, 50_000);
  }));
  return crudo;
}
