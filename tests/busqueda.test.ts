import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { ALIAS } from '../src/datos/alias.ts';
import { buscar, normalizar, puntuar } from '../src/logica/buscar.ts';
import type { BaseDatos } from '../src/tipos.ts';

const d = base as unknown as BaseDatos;
const nombres = d.objetos.map((o) => o.nombre);
const busca = (q: string, l = nombres) => buscar(l, q, (x) => x);

describe('nombres reales', () => {
  it('cada objeto y misión sale el primero al escribirlo tal cual, sin signos o en mayúsculas', () => {
    for (const l of [nombres, d.misiones.map((m) => m.nombre)]) for (const n of l) {
      expect(busca(n, l)[0], n).toBe(n);
    }
    for (const n of nombres.filter((_, i) => i % 4 === 0)) expect(normalizar(busca(normalizar(n).toUpperCase())[0]), n).toBe(normalizar(n));
  }, 30_000);
  it('con una letra cambiada, de más o de menos sigue entre los resultados', () => {
    const fallan: string[] = [];
    for (const n of nombres.filter((_, i) => i % 4 === 1)) {
      const p = normalizar(n).split(' ').find((x) => x.length >= 6 && /^[a-z]+$/.test(x));
      if (!p) continue;
      for (const q of [`${p.slice(0, 2)}q${p.slice(3)}`, `${p.slice(0, 3)}${p[2]}${p.slice(3)}`, p.slice(0, 2) + p.slice(3)]) if (!busca(q).includes(n)) fallan.push(`${q} -> ${n}`);
    }
    expect(fallan).toEqual([]);
  }, 30_000);
});

describe('castellano', () => {
  it.each(Object.keys(ALIAS))('alias «%s» encuentra algo', (a) => expect(busca(a).length).toBeGreaterThan(0));
  it.each([['batería', 'Battery'], ['CÁMARA', 'Camera'], ['hormigón', 'Concrete Mixer'], ['jeringuilla', 'Syringe'], ['  tuercas ', 'Nuts'], ['tornillos', 'Screws']])('%s', (q, n) => expect(busca(q)[0]).toBe(n));
  it('las palabras de enlace no estorban: «caja de herramientas», «mapa de agua»', () => expect(busca('mapa de agua')).toContain('Water Map'));
});

describe('consultas raras', () => {
  it.each(['', '   ', '???', '¿¡', '"', '\\', '(.*)+$', '%', '🦖', '\u0000'])('%j no rompe', (q) => expect(() => busca(q)).not.toThrow());
  it('solo signos equivale a no buscar', () => expect(busca('¿?')).toHaveLength(nombres.length));
  it('cirílico', () => expect(puntuar('спецназ', 'СПЕЦНАЗ Commission')).toBeGreaterThan(0));
  it('sin coincidencias, lista vacía', () => expect(busca('xyzzyqwerty')).toEqual([]));
  it.each([['palabra enorme', 'a'.repeat(50_000)], ['miles de palabras', 'bolts '.repeat(5000)], ['miles de erratas', 'bolst '.repeat(5000)]])('%s no se atasca', (_, q) => {
    const t = performance.now();
    busca(q);
    expect(performance.now() - t).toBeLessThan(3000);
  });
  // ALIAS es un objeto normal: ALIAS['constructor'] es la función Object y `.split` no existe.
  it('«constructor» no lanza', () => expect(() => busca('constructor')).not.toThrow());
  it('dos letras cambiadas de sitio: «wtaer» encuentra Water', () => expect(busca('wtaer')).toContain('Water'));
});
