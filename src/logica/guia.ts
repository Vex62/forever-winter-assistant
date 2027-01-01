// Índices y reglas de la guía. Puro: sin Vue ni red.
import type { BaseDatos, Mision, Objeto, Progreso, Receta, Venta } from '../tipos.ts';

export interface Uso { tipo: 'mision' | 'mejora'; nombre: string; cantidad: number }
export interface Guia {
  datos: BaseDatos;
  objetos: Map<string, Objeto>;
  misiones: Map<string, Mision>;
  /** Por producto. */
  mejoras: Map<string, Receta>;
  /** Cómo se fabrica cada objeto. */
  recetas: Map<string, Receta[]>;
  /** En qué fabricaciones se gasta cada objeto. */
  ingrediente: Map<string, Receta[]>;
  usos: Map<string, Uso[]>;
  premio: Map<string, { mision: string; cantidad: number }[]>;
  ventas: Map<string, Venta[]>;
  siguientes: Map<string, string[]>;
  rutas: Map<string, Mision[]>;
}

/** Material que gastan o exigen objetivos en los que la tabla de la wiki no cita el objeto. */
const NECESITA: Record<string, Record<string, number>> = {
  'Burning Bridges': { Explosives: 4 }, 'Tech Theft Prevention': { Explosives: 1 }, 'Altitude Adjustment': { Explosives: 1 },
  'Violence of Action': { 'Adrenaline Stim': 1 }, 'All Tooled Up': { 'Pneumatic Jump': 1 },
  "Build Mother Courage's Upper Torso": { 'Special Units DetPack': 3, 'Item Extraction Beacon': 1 },
};
/** Misiones que exigen TODAS sus previas (la wiki lo indica en el texto). */
const TODAS = new Set(['Transmission Tower Pt. 3']);
/** Misiones que exigen una mejora construida, y mejoras que exigen una misión hecha. */
export const MEJORA_PREVIA: Record<string, string> = { 'Doctor Morrow Pt. 1': 'Transmission Tower', 'Transmission Tower Pt. 1': 'Bar V3', 'Transmission Tower Pt. 2': 'Transmission Tower' };
export const MISION_PREVIA: Record<string, string> = { 'The Bar': 'Fetch Bar Supplies', 'Transmission Tower': 'Transmission Tower Pt. 1', 'Cognition Cradle': 'A Cost Will Be Paid Pt. 4' };

const mete = <T>(m: Map<string, T[]>, k: string, v: T) => {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
};

export function creaGuia(datos: BaseDatos): Guia {
  const g: Guia = {
    datos, objetos: new Map(datos.objetos.map((o) => [o.nombre, o])), misiones: new Map(datos.misiones.map((m) => [m.nombre, m])),
    mejoras: new Map(), recetas: new Map(), ingrediente: new Map(), usos: new Map(), premio: new Map(), ventas: new Map(), siguientes: new Map(), rutas: new Map(),
  };
  for (const m of datos.misiones) {
    const suma = new Map<string, number>();
    for (const o of m.objetivos) if (o.objeto) suma.set(o.objeto, (suma.get(o.objeto) ?? 0) + (o.cantidad ?? 1));
    for (const [o, n] of Object.entries(NECESITA[m.nombre] ?? {})) suma.set(o, Math.max(suma.get(o) ?? 0, n));
    for (const [objeto, cantidad] of suma) mete(g.usos, objeto, { tipo: 'mision', nombre: m.nombre, cantidad });
    for (const p of m.premios) mete(g.premio, p.objeto, { mision: m.nombre, cantidad: p.cantidad });
    for (const p of m.previas) mete(g.siguientes, p, m.nombre);
  }
  for (const r of datos.recetas) {
    if (r.tipo === 'mejora') g.mejoras.set(r.producto, r);
    else mete(g.recetas, r.producto, r);
    for (const c of r.componentes) {
      if (r.tipo === 'mejora') mete(g.usos, c.objeto, { tipo: 'mejora', nombre: r.producto, cantidad: c.cantidad });
      else mete(g.ingrediente, c.objeto, r);
    }
  }
  for (const v of datos.ventas) mete(g.ventas, v.objeto, v);
  for (const m of ordena(datos.misiones)) mete(g.rutas, m.ruta || `~${m.faccion}`, m);
  return g;
}

/** Orden topológico estable: cada misión detrás de sus previas (tolera ciclos). */
export function ordena(misiones: Mision[]): Mision[] {
  const por = new Map(misiones.map((m) => [m.nombre, m]));
  const visto = new Set<string>();
  const r: Mision[] = [];
  const visita = (m: Mision) => {
    if (visto.has(m.nombre)) return;
    visto.add(m.nombre);
    for (const p of m.previas) {
      const q = por.get(p);
      if (q) visita(q);
    }
    r.push(m);
  };
  const natural = [...misiones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'en', { numeric: true }));
  natural.forEach(visita);
  return r;
}

export type EstadoMision = 'hecha' | 'disponible' | 'bloqueada';
export function estadoMision(m: Mision, hechas: Set<string>, construidas?: Set<string>): EstadoMision {
  if (hechas.has(m.nombre)) return 'hecha';
  const mejora = MEJORA_PREVIA[m.nombre];
  if (construidas && mejora && !construidas.has(mejora)) return 'bloqueada';
  return !m.previas.length || (TODAS.has(m.nombre) ? m.previas.every((p) => hechas.has(p)) : m.previas.some((p) => hechas.has(p))) ? 'disponible' : 'bloqueada';
}

/** Misiones pendientes que llevan hasta `nombre` (sin incluirla), por el camino más corto. */
export function caminoHasta(g: Guia, nombre: string, hechas: Set<string>): string[] {
  const listo = new Map<string, string[] | null>();
  /** null = ciclo sin salida. */
  const hasta = (n: string): string[] | null => {
    if (listo.has(n)) return listo.get(n)!;
    listo.set(n, null);
    const previas = (g.misiones.get(n)?.previas ?? []).filter((p) => g.misiones.has(p));
    const faltan = previas.filter((p) => !hechas.has(p));
    let r: string[] | null = [];
    if (TODAS.has(n)) r = [...new Set(faltan.flatMap((p) => [...(hasta(p) ?? []), p]))];
    else if (faltan.length && faltan.length === previas.length) {
      r = null;
      for (const p of faltan) { const c = hasta(p); if (c && (!r || c.length + 1 < r.length)) r = [...c, p]; }
    }
    listo.set(n, r);
    return r;
  };
  return hasta(nombre) ?? [];
}

export type Veredicto = 'guardar' | 'fabricar' | 'vender';
export interface Consejo {
  veredicto: Veredicto;
  reservar: number;
  sobran: number;
  faltan: number;
  pendientes: Uso[];
  hechos: Uso[];
}

/** El agua es la moneda de supervivencia del Innards: nunca se aconseja venderla. */
export const nuncaVender = (n: string) => n === 'Water' || /(^| )Codex$/.test(n);

/** Regla única: lo que piden misiones y mejoras sin hacer se guarda; lo demás sobra. */
export function recomienda(g: Guia, nombre: string, p: Progreso, hechas: Set<string>, construidas: Set<string>): Consejo {
  const pendientes: Uso[] = [];
  const hechos: Uso[] = [];
  for (const u of g.usos.get(nombre) ?? []) ((u.tipo === 'mision' ? hechas : construidas).has(u.nombre) ? hechos : pendientes).push(u);
  const reservar = pendientes.reduce((s, u) => s + u.cantidad, 0) + (p.reserva[nombre] ?? 0);
  const tengo = p.tengo[nombre] ?? 0;
  const fijo = nuncaVender(nombre);
  return {
    veredicto: fijo || reservar > 0 ? 'guardar' : g.ingrediente.has(nombre) ? 'fabricar' : 'vender',
    reservar, sobran: fijo ? 0 : Math.max(0, tengo - reservar), faltan: Math.max(0, reservar - tengo), pendientes, hechos,
  };
}

/** Todo lo que falta por reunir para lo no construido, ya descontado lo que hay. */
export function listaCompra(g: Guia, construidas: Set<string>, tengo: Record<string, number>) {
  const suma = new Map<string, number>();
  let creditos = 0;
  for (const r of g.mejoras.values()) {
    if (construidas.has(r.producto)) continue;
    creditos += r.creditos;
    for (const c of r.componentes) suma.set(c.objeto, (suma.get(c.objeto) ?? 0) + c.cantidad);
  }
  const objetos = [...suma].map(([objeto, total]) => ({ objeto, total, tengo: Math.min(total, tengo[objeto] ?? 0) })).filter((x) => x.tengo < x.total)
    .sort((a, b) => b.total - b.tengo - (a.total - a.tengo));
  return { creditos, objetos };
}

/** Objetos y misiones de la guía citados en un texto (notas del parche). */
export function citados(g: Guia, texto: string): { tipo: 'objeto' | 'mision'; nombre: string }[] {
  const r: { tipo: 'objeto' | 'mision'; nombre: string }[] = [];
  const mira = (tipo: 'objeto' | 'mision', nombre: string) => {
    if (nombre.length < 6 || !/[ -]/.test(nombre)) return;
    const i = texto.indexOf(nombre);
    if (i >= 0 && !/[\p{L}\d]/u.test(texto[i - 1] ?? ' ')) r.push({ tipo, nombre });
  };
  for (const m of g.datos.misiones) mira('mision', m.nombre);
  for (const o of g.datos.objetos) mira('objeto', o.nombre);
  return r;
}

const textos = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length < 200))].slice(0, max) : []);
const cantidades = (v: unknown) => {
  const r: Record<string, number> = Object.create(null);
  if (v && typeof v === 'object' && !Array.isArray(v))
    for (const [k, n] of Object.entries(v).slice(0, 5000)) if (k.length < 200 && k !== '__proto__' && Number.isInteger(n) && n > 0 && n <= 9999) r[k] = n;
  return r;
};
/** Valida un progreso leído del almacén o importado por el usuario. */
export function leeProgreso(v: any): Progreso {
  return { misiones: textos(v?.misiones, 5000), mejoras: textos(v?.mejoras, 1000), seguidas: textos(v?.seguidas, 500), tengo: cantidades(v?.tengo), reserva: cantidades(v?.reserva) };
}
