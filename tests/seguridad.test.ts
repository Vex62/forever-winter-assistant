import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { notasMision, plano } from '../src/datos/normaliza.ts';
import { creaGuia, estadoMision, MEJORA_PREVIA, MISION_PREVIA } from '../src/logica/guia.ts';
import { textoSteam } from '../src/datos/noticias.ts';
import { leeProgreso } from '../src/logica/guia.ts';
import { limpiarArticulo } from '../src/servicios/articulo.ts';
import type { BaseDatos } from '../src/tipos.ts';

const g = creaGuia(base as unknown as BaseDatos);

describe('texto hostil de la wiki', () => {
  it.each(['<', '[[File:', '{{', "'", '[https://a '])('«%s» repetido no bloquea', (s) => {
    const t = s.repeat(Math.ceil(50_000 / s.length));
    const antes = performance.now();
    plano(t);
    notasMision(`== Rewards ==\n* ${t}\n`);
    expect(performance.now() - antes).toBeLessThan(1500);
  });
  it('la línea de misiones, las noticias y los artículos tampoco bloquean', () => {
    const antes = performance.now();
    notasMision(`part of the '''${' '.repeat(49_000)}x`);
    textoSteam('[a='.repeat(17_000));
    expect(limpiarArticulo('<b>'.repeat(60_000))).toBe('');
    expect(performance.now() - antes).toBeLessThan(3000);
  });
  it('una cantidad de un objeto «constructor» no se hereda', () => { expect(leeProgreso({}).tengo.constructor).toBeUndefined(); });
  it('los enlaces especiales codificados no pasan', () => { expect(limpiarArticulo('<a href="/wiki/Special%3AUserLogin">x</a>')).not.toContain('data-pagina'); });
  it('plano da lo mismo por el atajo que por el camino largo', () => {
    for (const s of ['Nuts', ' a ', 'a  b', 'a\tb', 'a_b', 'a&amp;b', "l'eau"]) expect(plano(s)).toBe(plano(`${s}''`).trim());
  });
});

it('las dependencias entre misiones y mejoras existen en los datos', () => {
  for (const [m, r] of Object.entries(MEJORA_PREVIA)) { expect(g.misiones.has(m), m).toBe(true); expect(g.mejoras.has(r), r).toBe(true); }
  for (const [r, m] of Object.entries(MISION_PREVIA)) { expect(g.misiones.has(m), m).toBe(true); expect(g.mejoras.has(r), r).toBe(true); }
});
it('una misión que exige una mejora espera a que se construya', () => {
  const m = g.misiones.get('Doctor Morrow Pt. 1')!;
  expect(estadoMision(m, new Set(), new Set())).toBe('bloqueada');
  expect(estadoMision(m, new Set(), new Set(['Transmission Tower']))).toBe('disponible');
});
