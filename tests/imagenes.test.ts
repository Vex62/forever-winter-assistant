import { describe, expect, it } from 'vitest';
import base from '../src/datos/base.json';
import { urlImagen } from '../src/servicios/imagen.ts';
import type { BaseDatos } from '../src/tipos.ts';

const d = base as unknown as BaseDatos;
describe('imágenes', () => {
  it('casi todos los objetos y misiones tienen', () => {
    expect(d.objetos.filter((o) => o.imagen).length / d.objetos.length).toBeGreaterThan(0.9);
    expect(d.misiones.filter((m) => m.imagen).length / d.misiones.length).toBeGreaterThan(0.9);
  });
  it('la dirección nunca sale de la carpeta de miniaturas de la wiki', () => {
    for (const x of [...d.objetos, ...d.misiones]) if (x.imagen) expect(urlImagen(x.imagen, 96)).toMatch(/^https:\/\/theforeverwinter\.wiki\.gg\/images\/thumb\/[^/?#]+\/96px-[^/?#]+$/);
    expect(urlImagen("../a b?(1)'.png", 96)).toBe('https://theforeverwinter.wiki.gg/images/thumb/..%2Fa_b%3F%281%29%27.png/96px-..%2Fa_b%3F%281%29%27.png');
  });
});
