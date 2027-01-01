import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { caminoHasta, citados, creaGuia, estadoMision, leeProgreso, listaCompra, ordena, recomienda } from '../src/logica/guia.ts';
import { buscar } from '../src/logica/buscar.ts';
import type { BaseDatos, Mision, Progreso } from '../src/tipos.ts';

const g = creaGuia(base as unknown as BaseDatos);
const aconseja = (n: string, p: Partial<Progreso> = {}) => {
  const q = { ...leeProgreso(null), ...p };
  return recomienda(g, n, q, new Set(q.misiones), new Set(q.mejoras));
};
const mision = (nombre: string, previas: string[] = []): Mision => ({ nombre, previas, faccion: 'Europa', ruta: '', mapas: [], objetivos: [], premios: [] });
const mini = (m: Mision[]) => creaGuia({ esquema: 1, fecha: '', objetos: [], misiones: m, recetas: [], ventas: [], mapas: [], lugares: {} });

describe('consejo', () => {
  it('reserva la suma de lo pendiente', () => {
    const c = aconseja('Bolts');
    expect(c.veredicto).toBe('guardar');
    expect(c.reservar).toBe(c.pendientes.reduce((s, u) => s + u.cantidad, 0));
    expect(c.pendientes).toContainEqual({ tipo: 'mision', nombre: "Build Mother Courage's Body Rack", cantidad: 40 });
  });
  it('lo entregado deja de reservarse y lo que sobra se puede vender', () => {
    const r = aconseja('Bolts').reservar;
    expect(aconseja('Bolts', { misiones: ["Build Mother Courage's Body Rack"] }).reservar).toBe(r - 40);
    expect(aconseja('Bolts', { tengo: { Bolts: r + 5 } })).toMatchObject({ sobran: 5, faltan: 0 });
    expect(aconseja('Bolts', { tengo: { Bolts: 1 } })).toMatchObject({ sobran: 0, faltan: r - 1 });
  });
  it('sin usos se vende; con reserva propia se guarda; el agua nunca', () => {
    expect(aconseja('Crowbar').veredicto).toBe('vender');
    expect(aconseja('Crowbar', { reserva: { Crowbar: 2 }, tengo: { Crowbar: 3 } })).toMatchObject({ veredicto: 'guardar', sobran: 1 });
    expect(aconseja('Water', { tengo: { Water: 99 }, misiones: [...g.misiones.keys()], mejoras: [...g.mejoras.keys()] })).toMatchObject({ veredicto: 'guardar', sobran: 0 });
  });
  it('objeto inexistente no rompe', () => expect(aconseja('???').veredicto).toBe('vender'));
});

describe('misiones', () => {
  it('basta una previa', () => {
    const m = mision('C', ['A', 'B']);
    expect(estadoMision(m, new Set())).toBe('bloqueada');
    expect(estadoMision(m, new Set(['B']))).toBe('disponible');
  });
  it('camino más corto, desde lo ya hecho y en orden', () => {
    const h = mini([mision('1'), mision('2', ['1']), mision('3', ['2']), mision('X'), mision('F', ['3', 'X'])]);
    expect(caminoHasta(h, 'F', new Set())).toEqual(['X']);
    expect(caminoHasta(h, '3', new Set())).toEqual(['1', '2']);
    expect(caminoHasta(h, '3', new Set(['1']))).toEqual(['2']);
    expect(caminoHasta(h, '1', new Set())).toEqual([]);
  });
  it('tolera ciclos', () => {
    const h = mini([mision('A', ['B']), mision('B', ['A'])]);
    expect(caminoHasta(h, 'A', new Set())).toEqual([]);
    expect(h.rutas.get('~Europa')).toHaveLength(2);
  });
  it('toda misión real es alcanzable y su camino respeta las previas', () => {
    for (const m of g.datos.misiones) {
      const hechas = new Set<string>();
      for (const x of caminoHasta(g, m.nombre, hechas)) { expect(estadoMision(g.misiones.get(x)!, hechas)).toBe('disponible'); hechas.add(x); }
      expect(estadoMision(m, hechas), m.nombre).toBe('disponible');
    }
  });
  it('ordena detrás de las previas', () => expect(ordena([mision('B', ['A']), mision('A')]).map((m) => m.nombre)).toEqual(['A', 'B']));
});

it('lista de la compra descuenta lo que hay y lo construido', () => {
  const todo = listaCompra(g, new Set(), {});
  expect(todo.creditos).toBeGreaterThan(5_000_000);
  expect(listaCompra(g, new Set(['The Bar']), {}).creditos).toBe(todo.creditos - 250_000);
  expect(listaCompra(g, new Set(g.mejoras.keys()), {})).toEqual({ creditos: 0, objetos: [] });
});
it('citados en las notas', () => {
  const r = citados(g, 'The Precision Tool Set drop rate. Keep It Down: fixed.').map((x) => x.nombre);
  expect(r).toEqual(expect.arrayContaining(['Precision Tool Set', 'Keep It Down']));
});
it('progreso importado: descarta lo que no vale', () =>
  expect(leeProgreso({ misiones: ['A', 'A', 3, null], mejoras: 'x', tengo: { a: 2, b: -1, c: 1.5, d: '9', e: 1e9 } })).toEqual({ misiones: ['A'], mejoras: [], seguidas: [], tengo: { a: 2 }, reserva: {} }));
it.each([['super glue', 'Super Glue'], ['suoer glue', 'Super Glue'], ['tornillos', 'Screws'], ['water', 'Water'], ['cyborgs head', "Cyborg's Head"], ['pérno', 'Bolts']])('buscar %s', (q, n) =>
  expect(buscar(g.datos.objetos, q, (o) => o.nombre)[0]?.nombre).toBe(n));
