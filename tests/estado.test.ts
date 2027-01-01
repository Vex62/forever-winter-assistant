// Estado de la app: arranque con almacén dañado, actualización, concurrencia, copias de seguridad.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import real from '../src/datos/base.json';
import type { BaseDatos, Noticia } from '../src/tipos.ts';

vi.setConfig({ testTimeout: 30_000 });
const cajon = new Map<string, unknown>();
const prefs = new Map<string, unknown>();
const red = { bajaDatos: vi.fn(), bajaNoticias: vi.fn() };
let fallaGuardar = false;
vi.mock('../src/servicios/almacen.ts', () => ({
  leer: async (k: string) => prefs.get(k) ?? null,
  guardar: async (k: string, v: unknown) => void prefs.set(k, JSON.parse(JSON.stringify(v))),
  leerDatos: async (k: string) => cajon.get(k),
  guardarDatos: async (k: string, v: unknown) => { if (fallaGuardar) throw new Error('lleno'); cajon.set(k, v); },
  borrarDatos: async (k: string) => void cajon.delete(k),
}));
vi.mock('../src/servicios/red.ts', () => {
  class ErrorRed extends Error { codigo: string; constructor(c: string) { super(c); this.codigo = c; } }
  return { ErrorRed, bajaDatos: (f: (n: number) => void) => red.bajaDatos(f), bajaNoticias: () => red.bajaNoticias() };
});

const HORA = 3_600_000;
const AHORA = Date.parse('2027-02-01T12:00:00Z');
const mision = (nombre: string) => ({ nombre, faccion: 'Europa' as const, ruta: '', mapas: [], previas: [], objetivos: [{ tipo: 'recoger' as const, texto: '', objeto: 'Bolts', cantidad: 2 }], premios: [] });
/** Los datos reales con una misión más: lo que llega en una actualización normal. */
const datos = (fecha: string, extra: Partial<BaseDatos> = {}): BaseDatos => {
  const r = real as unknown as BaseDatos;
  return { ...r, fecha, misiones: [...r.misiones, mision('Nueva')], ...extra };
};
const noticia = (fecha: string, titulo = 'Hot-Fix 9.9.9 Release Notes'): Noticia => ({ id: fecha, titulo, fecha, url: 'https://x', texto: '' });
/** Módulo recién cargado, como al abrir la app. */
const abre = async () => {
  vi.resetModules();
  const e = await import('../src/estado.ts');
  await e.iniciar();
  return e;
};

beforeEach(() => {
  cajon.clear(); prefs.clear(); fallaGuardar = false;
  red.bajaDatos.mockReset().mockResolvedValue(datos('2027-02-01T12:00:00Z'));
  red.bajaNoticias.mockReset().mockResolvedValue([]);
  vi.spyOn(Date, 'now').mockReturnValue(AHORA);
});

describe('arranque', () => {
  it('vacío: datos incluidos, inglés y sin progreso', async () => {
    const e = await abre();
    expect(e.estado.incluidos).toBe(true);
    expect(e.guia.value.datos.objetos.length).toBeGreaterThan(700);
    expect(e.noticias.value.length).toBeGreaterThan(0);
    expect(e.estado.ajustes).toMatchObject({ idioma: 'en', auto: true, legal: 0 });
    expect(document.documentElement.lang).toBe('en');
  });
  it.each([
    ['de otro esquema', datos('2030-01-01', { esquema: 0 })], ['sin objetos', datos('2030-01-01', { objetos: [] })],
    ['más antiguos que los incluidos', datos('2020-01-01')], ['texto', 'x'], ['null', null],
  ])('datos descargados %s: se ignoran', async (_, v) => {
    cajon.set('base', v);
    expect((await abre()).estado.incluidos).toBe(true);
  });
  it('datos descargados más recientes: se usan', async () => {
    cajon.set('base', datos('2030-01-01'));
    const e = await abre();
    expect(e.estado.incluidos).toBe(false);
    expect(e.guia.value.misiones.has('Nueva')).toBe(true);
  });
  it('progreso y ajustes dañados no impiden abrir', async () => {
    prefs.set('progreso', { misiones: 'x', tengo: [1], reserva: { Bolts: -1 } });
    prefs.set('ajustes', { idioma: 'klingon', legal: 'x', revisado: null, auto: 'x' });
    const e = await abre();
    expect(e.estado.progreso).toEqual({ misiones: [], mejoras: [], seguidas: [], tengo: {}, reserva: {} });
    expect(e.estado.ajustes).toEqual({ idioma: 'en', auto: true, imagenes: true, legal: 0, revisado: 0, fallo: 0 });
  });
  it('el progreso sobrevive a cerrar y abrir', async () => {
    const e = await abre();
    e.alternar('misiones', 'That Guy'); e.ponCantidad('tengo', 'Bolts', 7); e.estado.ajustes.idioma = 'es';
    await vi.waitFor(() => expect(prefs.get('ajustes')).toMatchObject({ idioma: 'es' }));
    const f = await abre();
    expect(f.estado.progreso).toMatchObject({ misiones: ['That Guy'], tengo: { Bolts: 7 } });
    expect(f.estado.ajustes.idioma).toBe('es');
  });
  // `valida` solo mira esquema y objetos; creaGuia lanza y main.ts no llega a montar: pantalla en blanco permanente.
  it('datos descargados incompletos (sin misiones): arranca con los incluidos', async () => {
    cajon.set('base', { ...datos('2030-01-01'), misiones: undefined });
    expect((await abre()).estado.incluidos).toBe(true);
  });
  it('noticias dañadas: arranca con las incluidas', async () => {
    cajon.set('noticias', [null]);
    expect((await abre()).noticias.value.length).toBeGreaterThan(1);
  });
});

describe('actualizar', () => {
  it('cambia la guía, la guarda y conserva el progreso', async () => {
    const e = await abre();
    e.alternar('misiones', 'That Guy');
    await e.actualizar();
    expect(e.guia.value.misiones.has('Nueva')).toBe(true);
    expect(e.estado).toMatchObject({ incluidos: false, sinc: { activo: false, error: false } });
    expect(cajon.get('base')).toBeTruthy();
    expect(e.estado.progreso.misiones).toEqual(['That Guy']);
  });
  it('si falla a medias no toca nada y avisa (o calla si es automática)', async () => {
    const e = await abre();
    const antes = e.guia.value;
    const { ErrorRed } = await import('../src/servicios/red.ts');
    red.bajaDatos.mockImplementation(async (f: (n: number) => void) => { f(12); throw new ErrorRed('sinRed'); });
    await e.actualizar();
    expect(e.guia.value).toBe(antes);
    expect(cajon.size).toBe(0);
    expect(e.estado.sinc).toMatchObject({ activo: false, error: true });
    expect(e.estado.sinc.mensaje).toMatch(/No connection/);
    await e.actualizar(true);
    expect(e.estado.sinc).toMatchObject({ activo: false, error: false, mensaje: '' });
  });
  it('sin espacio para guardar: se usa en memoria y se avisa', async () => {
    const e = await abre();
    fallaGuardar = true;
    await e.actualizar();
    expect(e.guia.value.misiones.has('Nueva')).toBe(true);
    expect(e.estado.sinc.error).toBe(true);
  });
  // normaliza solo exige mínimos fijos (400 de 1266 objetivos): con la tabla a medias, 44 objetos necesarios pasan a «Sell».
  it('una descarga recortada no sustituye a la guía buena', async () => {
    const e = await abre();
    red.bajaDatos.mockResolvedValue(datos('2027-02-01', { misiones: (real as unknown as BaseDatos).misiones.map((m, i) => (i % 3 ? { ...m, objetivos: [] } : m)) }));
    await e.actualizar();
    expect(e.estado.incluidos).toBe(true);
  });
  it('dos a la vez: una sola descarga', async () => {
    const e = await abre();
    await Promise.all([e.actualizar(), e.actualizar(true), e.actualizar()]);
    expect(red.bajaDatos).toHaveBeenCalledTimes(1);
  });
  it('restaurar vuelve a los incluidos y borra lo descargado', async () => {
    const e = await abre();
    await e.actualizar();
    await e.restaurarDatos();
    expect(e.estado.incluidos).toBe(true);
    expect(e.guia.value.objetos.size).toBeGreaterThan(700);
    expect(cajon.has('base')).toBe(false);
  });
});

describe('revisión automática', () => {
  const hace = (h: number) => new Date(AHORA - h * HORA).toISOString();
  it('desactivada o reciente: ni una petición', async () => {
    const e = await abre();
    e.estado.ajustes.auto = false; await e.revisar();
    e.estado.ajustes.auto = true; e.estado.ajustes.revisado = AHORA - 5 * HORA; await e.revisar();
    expect(red.bajaNoticias).not.toHaveBeenCalled();
  });
  it.each([['datos de una semana', 200, [], 1], ['datos de dos días sin parche', 48, [], 0], ['parche posterior', 48, [noticia(hace(1))], 1], ['parche anterior a los datos', 48, [noticia(hace(60))], 0], ['noticia sin versión', 48, [noticia(hace(1), 'Hola')], 0], ['parche, pero ya bajada hoy', 5, [noticia(hace(1))], 0]])('%s', async (_, h, notas, veces) => {
    cajon.set('base', datos(hace(h)));
    red.bajaNoticias.mockResolvedValue(notas);
    const e = await abre();
    await e.revisar();
    expect(red.bajaDatos).toHaveBeenCalledTimes(veces);
  });
  it('sin red no cuenta como revisada', async () => {
    const e = await abre();
    red.bajaNoticias.mockRejectedValue(new Error('x'));
    await e.revisar();
    expect(e.estado.ajustes.revisado).toBe(0);
    expect(red.bajaDatos).not.toHaveBeenCalled();
  });
  it('a la vez que una actualización manual: una sola descarga de la wiki', async () => {
    const e = await abre();
    await Promise.all([e.actualizar(), e.revisar()]);
    expect(red.bajaDatos).toHaveBeenCalledTimes(1);
  });
  // onMounted y el evento `resume` la llaman casi a la vez al abrir la app.
  it('dos revisiones a la vez: una sola petición a Steam', async () => {
    const e = await abre();
    await Promise.all([e.revisar(), e.revisar()]);
    expect(red.bajaNoticias).toHaveBeenCalledTimes(1);
  });
  it('reloj adelantado y corregido después: vuelve a revisar', async () => {
    const e = await abre();
    e.estado.ajustes.revisado = AHORA + 400 * 24 * HORA;
    await e.revisar();
    expect(red.bajaNoticias).toHaveBeenCalled();
  });
});

describe('progreso', () => {
  it('exportar e importar es ida y vuelta', async () => {
    const e = await abre();
    e.marcaRuta('That Guy'); e.ponCantidad('tengo', "Cyborg's Head", 3); e.ponCantidad('reserva', 'Water Thief\'s Mask "Oni"', 1); e.alternar('mejoras', 'The Bar'); e.alternar('seguidas', 'Gun Nutty');
    const copia = e.exportar();
    const antes = JSON.stringify(e.estado.progreso);
    e.borrarProgreso();
    expect(e.estado.progreso.misiones).toEqual([]);
    expect(e.importar(`\n ${copia} \n`)).toBe(true);
    expect(JSON.stringify(e.estado.progreso)).toBe(antes);
  });
  it.each(['', 'hola', '{}', 'null', '[]', '{"app":"otra","progreso":{}}', '{"app":"fw-assistant"}'])('importar %j se rechaza sin tocar nada', async (x) => {
    const e = await abre();
    e.alternar('misiones', 'Training');
    expect(e.importar(x)).toBe(false);
    expect(e.estado.progreso.misiones).toEqual(['Training']);
  });
  it.each(['"x"', '[]', '7'])('importar un progreso sin forma (%s) no borra el actual', async (x) => {
    const e = await abre();
    e.alternar('misiones', 'Training');
    e.importar(`{"app":"fw-assistant","progreso":${x}}`);
    expect(e.estado.progreso.misiones).toEqual(['Training']);
  });
  it('cantidades: acota, trunca y borra el cero', async () => {
    const e = await abre();
    for (const [v, r] of [[5, 5], [1e9, 9999], [2.9, 2], [-4, undefined], [NaN, undefined], [Infinity, 9999]] as const) {
      e.ponCantidad('tengo', 'Bolts', v);
      expect(e.estado.progreso.tengo.Bolts, String(v)).toBe(r);
    }
  });
  it('marcar la ruta marca solo el camino y deja de seguir lo hecho', async () => {
    const e = await abre();
    e.alternar('seguidas', 'That Guy');
    e.marcaRuta('That Guy');
    expect(e.estado.progreso.misiones.at(-1)).toBe('That Guy');
    expect(e.estado.progreso.seguidas).toEqual([]);
    expect(new Set(e.estado.progreso.misiones).size).toBe(e.estado.progreso.misiones.length);
    const n = e.estado.progreso.misiones.length;
    e.marcaRuta('That Guy');
    expect(e.estado.progreso.misiones.length).toBe(n);
  });
  it('solo abre enlaces https', async () => {
    const e = await abre();
    const abierto = vi.spyOn(window, 'open').mockReturnValue(null);
    for (const u of ['javascript:alert(1)', 'http://x', 'intent://x', ' https://x']) e.fuera(u);
    expect(abierto).not.toHaveBeenCalled();
  });
});

describe('almacén real', () => {
  it('JSON dañado, clave ausente o sin IndexedDB: devuelve vacío sin lanzar', async () => {
    const a = await vi.importActual<typeof import('../src/servicios/almacen.ts')>('../src/servicios/almacen.ts');
    localStorage.setItem('CapacitorStorage.roto', '{"misiones":[');
    expect(await a.leer('roto')).toBeNull();
    expect(await a.leer('nada')).toBeNull();
    await a.guardar('bien', { a: 1 });
    expect(await a.leer('bien')).toEqual({ a: 1 });
    expect(await a.leerDatos('base')).toBeUndefined();
    await expect(a.guardarDatos('base', {})).rejects.toBeTruthy();
    await expect(a.borrarDatos('base')).resolves.toBeUndefined();
  });
});
