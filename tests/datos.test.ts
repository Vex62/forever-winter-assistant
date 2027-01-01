import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { cantidadTexto, clave, ESQUEMA, normaliza, notasMision, plano, type Crudo } from '../src/datos/normaliza.ts';
import { CLAVES, objetivoEs } from '../src/i18n/objetivos-es.ts';
import type { BaseDatos } from '../src/tipos.ts';

const d = base as unknown as BaseDatos;

describe('datos incluidos', () => {
  const misiones = new Map(d.misiones.map((m) => [m.nombre, m]));
  const objetos = new Set(d.objetos.map((o) => o.nombre));
  it('esquema y tamaños', () => {
    expect(d.esquema).toBe(ESQUEMA);
    expect(d.objetos.length).toBeGreaterThan(700);
    expect(d.misiones.length).toBeGreaterThan(200);
    expect(d.recetas.filter((r) => r.tipo === 'mejora').length).toBeGreaterThan(30);
  });
  it('sin nombres repetidos', () => {
    expect(objetos.size).toBe(d.objetos.length);
    expect(misiones.size).toBe(d.misiones.length);
  });
  it('todo lo que se cita existe y toda cantidad es un entero positivo', () => {
    for (const m of d.misiones) {
      for (const p of m.previas) expect(misiones.has(p), `${m.nombre} <- ${p}`).toBe(true);
      for (const o of m.objetivos) if (o.objeto) { expect(objetos.has(o.objeto), o.objeto).toBe(true); expect(o.cantidad).toBeGreaterThan(0); }
    }
    for (const r of d.recetas) for (const c of r.componentes) { expect(objetos.has(c.objeto), c.objeto).toBe(true); expect(Number.isInteger(c.cantidad) && c.cantidad > 0).toBe(true); }
    for (const l of Object.values(d.lugares)) for (const [, , , m] of l) for (const i of m) expect(d.mapas[i]).toBeTruthy();
  });
  it('sin restos de wikitexto ni entidades', () => {
    const t = JSON.stringify({ a: d.misiones, b: d.recetas, c: d.objetos });
    expect(/\[\[\w|\w\]\]|\{\{|&#\d+;|&quot;|<br/.exec(t)?.[0]).toBeUndefined();
  });
  it('las traducciones siguen correspondiendo a textos de la wiki', () => {
    const textos = new Set(d.misiones.flatMap((m) => m.objetivos.map((o) => o.texto)));
    const notas = new Set(d.misiones.flatMap((m) => [...(m.desbloquea ?? []), ...(m.condiciones ?? [])]));
    expect(CLAVES.objetivos.filter((k) => !textos.has(k))).toEqual([]);
    expect([...notas].filter((k) => !CLAVES.notas.includes(k))).toEqual([]);
  });
  it('todos los objetivos están en castellano', () =>
    expect([...new Set(d.misiones.flatMap((m) => m.objetivos).filter((o) => objetivoEs(o) === o.texto).map((o) => o.texto))]).toEqual([]));
});

describe('normaliza', () => {
  it.each([['Collect Nuts (40)', 40], ['Deliver 2 Screws', 2], ['Bring me this many packs of Basic Cigs: 20', 20], ['Retrieve 1 Broken P90', 1], ['Collect Water from X', null]])('cantidadTexto(%s)', (t, n) => expect(cantidadTexto(t)).toBe(n));
  it('plano', () => expect(plano("'''A''' [[Ashen_Mesa|Mesa]] [[File:x.png|30px]]<br>&#39;b&#39; {{x|y}}")).toBe("A Mesa ; 'b'"));
  it('clave ignora «Pt.» y artículos', () => expect(clave('Tobacco Journey Pt 1')).toBe(clave('Tobacco Journey Pt. 1')));
  it('notas: línea, desbloqueos y condiciones', () => {
    const w = "It is part of the '''Transmission Tower''' questline.\n\n== Rewards ==\n{{Quest Rewards |\n  1 XP\n}}\n* [[Octogirl]] appears in the Innards\n* None\n\n== Guide ==\nThis quest becomes available after constructing the [[Transmission Tower]].\n* no es premio\n";
    expect(notasMision(w)).toEqual({ ruta: 'Transmission Tower', desbloquea: ['Octogirl appears in the Innards'], condiciones: ['This quest becomes available after constructing the Transmission Tower.'] });
  });

  const crudo = (): Crudo => {
    const filas = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
    return {
      Items: filas(300, (i) => ({ Page: `O${i}`, Name: `O${i}`, Value: '10', Volume: '2', Category: 'A,B' })),
      Quests: filas(100, (i) => ({ Page: `Q Pt. ${i}`, Faction: '[[Scavengers]] ([[Bunco]])', Location: '[[Babel]] / [[Ashen Mesa]]', Replayable: '0', Previous: i ? `Q Pt ${i - 1}` : '' })),
      Quest_Related: filas(400, (i) => ({ Page: `Q Pt. ${i % 100}`, Type: 'Collect', Object: `O${i % 300}`, Amount: '1', Text: `Deliver 3 [[O${i % 300}]]` })),
      CraftingRecipes: filas(50, (i) => ({ Page: 'Bar', RecipeId: `R${i}`, RecipeType: 'Building', Product: `M${i}`, Prerequisite: i ? `M${i - 1}` : 'None', MinimumWater: '5' })),
      CraftingComponents: filas(150, (i) => ({ RecipeId: `R${i % 50}`, Item: i < 50 ? 'Credits' : 'Cosa nueva', Amount: '7' })),
      Vendors: [], Locations: [{ Page: 'O1', Object: 'O1', Container: 'Caja', ContainerType: 'Crate', Maps: 'Babel,Tunnel A', Chance: '85' }], textos: {},
    };
  };
  it('tablas mínimas', () => {
    const r = normaliza(crudo(), '2027-01-01T00:00:00Z');
    expect(r.misiones[1]).toMatchObject({ faccion: 'Scavengers', contacto: 'Bunco', mapas: ['Babel', 'Ashen Mesa'], previas: ['Q Pt. 0'] });
    expect(r.misiones[1].objetivos[0]).toMatchObject({ objeto: 'O1', cantidad: 3 });
    expect(r.recetas[1]).toMatchObject({ creditos: 7, previa: 'M0', agua: 5 });
    expect(r.objetos.find((o) => o.nombre === 'Cosa nueva')?.valor).toBeNull();
    expect(r.lugares.O1).toEqual([['Caja', 'Crate', 85, [0, 1]]]);
  });
  it('rechaza una respuesta vacía o recortada', () => expect(() => normaliza({ ...crudo(), Quests: [] }, 'x')).toThrow());
});
