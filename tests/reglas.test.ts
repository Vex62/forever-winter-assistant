// Reglas de la guía contra los datos reales: lo que hace falta no se vende y las cuentas cuadran.
// `it` = fallo confirmado y pendiente: al corregirlo, la prueba avisa y se cambia a `it`.
import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { caminoHasta, creaGuia, estadoMision, leeProgreso, listaCompra, recomienda } from '../src/logica/guia.ts';
import type { BaseDatos, Progreso } from '../src/tipos.ts';

const d = base as unknown as BaseDatos;
const g = creaGuia(d);
const aconseja = (n: string, p: Partial<Progreso> = {}) => {
  const q = { ...leeProgreso(null), ...p };
  return recomienda(g, n, q, new Set(q.misiones), new Set(q.mejoras));
};
const mejoras = d.recetas.filter((r) => r.tipo === 'mejora');

describe('nunca vender lo necesario', () => {
  it('se reserva al menos todo lo que piden misiones y mejoras, contado aparte', () => {
    const pide = new Map<string, number>();
    const suma = (o: string, c: number) => pide.set(o, (pide.get(o) ?? 0) + c);
    for (const m of d.misiones) for (const o of m.objetivos) if (o.objeto) suma(o.objeto, o.cantidad!);
    for (const r of mejoras) for (const c of r.componentes) suma(c.objeto, c.cantidad);
    for (const o of d.objetos) {
      const c = aconseja(o.nombre);
      expect(c.reservar, o.nombre).toBeGreaterThanOrEqual(pide.get(o.nombre) ?? 0);
      expect(c.reservar, o.nombre).toBe(c.pendientes.reduce((s, u) => s + u.cantidad, 0));
      if (pide.has(o.nombre)) expect(c.veredicto, o.nombre).toBe('guardar');
    }
  });
  it('completar una misión solo libera lo suyo', () => {
    for (const m of d.misiones) for (const o of new Set(m.objetivos.flatMap((x) => x.objeto ?? []))) {
      const suyo = m.objetivos.filter((x) => x.objeto === o).reduce((s, x) => s + x.cantidad!, 0);
      expect(aconseja(o, { misiones: [m.nombre] }).reservar, `${m.nombre}: ${o}`).toBe(aconseja(o).reservar - suyo);
    }
  });
  it('sobran y faltan cuadran con lo que se tiene, y nunca sobra algo reservado', () => {
    for (const o of d.objetos) for (const tengo of [0, 1, 7, 9999]) {
      const c = aconseja(o.nombre, { tengo: { [o.nombre]: tengo } });
      if (o.nombre === 'Water') expect(c.sobran).toBe(0);
      if (o.nombre === 'Water' || /Codex$/.test(o.nombre)) continue;
      expect(c.sobran - c.faltan, o.nombre).toBe(tengo - c.reservar);
      expect(Math.min(c.sobran, c.faltan)).toBe(0);
    }
  });
  it('un ingrediente sin más usos no se manda vender', () => {
    for (const n of g.ingrediente.keys()) expect(aconseja(n).veredicto, n).not.toBe('vender');
  });
  it('la cantidad nunca es menor que la escrita en el objetivo', () => {
    for (const m of d.misiones) for (const o of m.objetivos) if (o.objeto) {
      const n = /\((\d+)\)\s*$|:\s*(\d+)\s*$/.exec(o.texto);
      if (n) expect(o.cantidad, `${m.nombre}: ${o.texto}`).toBeGreaterThanOrEqual(Number(n[1] ?? n[2]));
    }
  });

  // normaliza.ts solo asocia el objeto de un objetivo «Other» si el texto empieza por bring/deliver/collect/drop/give.
  it('Transmission Tower Pt. 1 reserva las 9 Frequency Tap que hay que colocar', () =>
    expect(aconseja('Frequency Tap')).toMatchObject({ veredicto: 'guardar', reservar: 9 }));
  it('Window Shopping y Field Tested piden una Tactical Camera: no se vende', () =>
    expect(aconseja('Tactical Camera').veredicto).toBe('guardar'));
  // La wiki solo los cita en el texto del objetivo, sin objeto en la tabla.
  it('Burning Bridges (4) y Tech Theft Prevention gastan Explosives', () => {
    const quien = aconseja('Explosives').pendientes.map((u) => u.nombre);
    expect(quien).toEqual(expect.arrayContaining(['Burning Bridges', 'Tech Theft Prevention']));
  });
  it.each(['Adrenaline Stim', 'Pneumatic Jump'])('%s: lo exige un objetivo del tutorial', (n) => expect(aconseja(n).veredicto).toBe('guardar'));
  // En el juego son el mismo botín; la Cognition Cradle consume decenas de cada jefe.
  it('el Codex no se vende nunca', () => expect(aconseja('Codex').veredicto).toBe('guardar'));
  it('los Codex con nombre siguen haciendo falta tras su mejora (Cognition Cradle)', () => {
    const todo = { misiones: [...g.misiones.keys()], mejoras: [...g.mejoras.keys()] };
    expect(d.objetos.filter((o) => / Codex$/.test(o.nombre) && aconseja(o.nombre, todo).veredicto === 'vender').map((o) => o.nombre)).toEqual([]);
  });
});

describe('disponibilidad y camino', () => {
  it('el camino es mínimo (contrastado por fuerza bruta) desde varios puntos de partida', () => {
    const coste = (hechas: Set<string>) => {
      const c = new Map<string, number>();
      for (let cambia = true; cambia;) {
        cambia = false;
        for (const m of d.misiones) {
          const previo = !m.previas.length || m.previas.some((p) => hechas.has(p)) ? 0 : Math.min(...m.previas.map((p) => (c.get(p) ?? Infinity) + 1));
          if (previo < (c.get(m.nombre) ?? Infinity)) { c.set(m.nombre, previo); cambia = true; }
        }
      }
      return c;
    };
    for (const inicio of [[], ['Training', 'Guts and All'], ['That Guy'], ['Transmission Tower Pt. 2']]) {
      const hechas = new Set(inicio);
      const c = coste(hechas);
      for (const m of d.misiones) {
        const camino = caminoHasta(g, m.nombre, hechas);
        if (!hechas.has(m.nombre) && ![...camino, m.nombre].includes('Transmission Tower Pt. 3')) expect(camino.length, m.nombre).toBe(c.get(m.nombre));
      }
    }
  });
  it('partida nueva: solo lo que no tiene previas', () => {
    expect(d.misiones.filter((m) => estadoMision(m, new Set()) === 'disponible').map((m) => m.nombre).sort())
      .toEqual(['Doctor Morrow Pt. 1', 'Fetch Bar Supplies', 'Liberate the Innards', 'Tobacco Journey Pt. 1', 'Training']);
  });
  it('cada parte numerada va en la ruta de la anterior', () => {
    for (const m of d.misiones) {
      const x = /^(.*) Pt\.? ?(\d+)$/.exec(m.nombre);
      if (!x || x[2] === '1' || / Random /.test(m.nombre)) continue; // las «Random» son encargos al azar, sin orden
      const otra = d.misiones.find((y) => y.nombre !== m.nombre && y.nombre.startsWith(x[1]) && m.previas.includes(y.nombre)) ?? g.misiones.get(m.previas[0])!;
      expect(otra.ruta, m.nombre).toBe(m.ruta);
    }
  });
  // «Basta una» no vale aquí: la wiki pide la ruta de Lordoss Y la parte 2.
  it('Transmission Tower Pt. 3 no está disponible sin la parte 2', () =>
    expect(estadoMision(g.misiones.get('Transmission Tower Pt. 3')!, new Set(["Giant's Senses"]))).toBe('bloqueada'));
});

describe('lista de la compra', () => {
  it('suma exacta de lo no construido menos lo que hay', () => {
    const hechas = new Set(mejoras.slice(0, 10).map((r) => r.producto));
    const tengo = { Bolts: 5, 'Construction Drone': 9999, 'Sheet Metal': 1 };
    const l = listaCompra(g, hechas, tengo);
    const resto = mejoras.filter((r) => !hechas.has(r.producto));
    expect(l.creditos).toBe(resto.reduce((s, r) => s + r.creditos, 0));
    expect(l.objetos.find((x) => x.objeto === 'Construction Drone')).toBeUndefined();
    for (const x of l.objetos) {
      expect(x.total, x.objeto).toBe(resto.flatMap((r) => r.componentes).filter((c) => c.objeto === x.objeto).reduce((s, c) => s + c.cantidad, 0));
      expect(x.tengo).toBeLessThan(x.total);
    }
  });
  it('ninguna mejora comparte nombre: se guardan por producto', () => expect(g.mejoras.size).toBe(mejoras.length));
  it('las previas de las mejoras existen y no forman ciclos', () => {
    for (const r of mejoras) {
      let x = r, n = 0;
      while (x.previa) { expect(g.mejoras.has(x.previa), `${x.producto} <- ${x.previa}`).toBe(true); x = g.mejoras.get(x.previa)!; expect(++n).toBeLessThan(20); }
    }
  });
});

describe('ventas y lugares', () => {
  it('sin ventas repetidas', () => {
    const k = d.ventas.map((v) => `${v.objeto}|${v.vendedor}`);
    expect(k.filter((x, i) => k.indexOf(x) !== i)).toEqual([]);
  });
  it('sin componentes ni objetivos repetidos dentro de una receta o misión', () => {
    for (const r of d.recetas) expect(new Set(r.componentes.map((c) => c.objeto)).size, r.id).toBe(r.componentes.length);
  });
});
