// Montaje real de la app en jsdom: todas las pestañas y fichas, en los dos idiomas, sin excepciones ni avisos de Vue.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, shallowRef, type Component } from 'vue';
import type { BaseDatos } from '../src/tipos.ts';

const oyentes = new Map<string, () => void>();
const salir = vi.fn();
vi.mock('@capacitor/app', () => ({ App: { addListener: (n: string, f: () => void) => { oyentes.set(n, f); return Promise.resolve({ remove() {} }); }, exitApp: () => salir() } }));
const pide = vi.fn();
vi.mock('@capacitor/core', async (o) => ({ ...(await o<object>()), CapacitorHttp: { get: (x: unknown) => pide(x) } }));

import App from '../src/App.vue';
import Contador from '../src/componentes/Contador.vue';
import { LEGAL } from '../src/i18n/legal.ts';
import { creaGuia } from '../src/logica/guia.ts';
import * as e from '../src/estado.ts';
import FichaArticulo from '../src/vistas/FichaArticulo.vue';
import FichaMision from '../src/vistas/FichaMision.vue';
import FichaNoticia from '../src/vistas/FichaNoticia.vue';
import FichaObjeto from '../src/vistas/FichaObjeto.vue';
import FichaRuta from '../src/vistas/FichaRuta.vue';

vi.setConfig({ testTimeout: 30_000, hookTimeout: 60_000 }); // equipo ocupado (Gradle, emulador)
const avisos: string[] = [];
const app = (c: Component) => {
  const a = createApp(c);
  a.config.warnHandler = (m, _, t) => void avisos.push(m + t);
  a.config.errorHandler = (x) => void avisos.push(String(x));
  const d = document.body.appendChild(document.createElement('div'));
  a.mount(d);
  return { d, fin: () => { a.unmount(); d.remove(); } };
};
const asienta = async () => { for (let i = 0; i < 6; i++) { await nextTick(); await new Promise((r) => setTimeout(r, 0)); } };
const boton = (d: Element, t: string) => {
  const b = [...d.querySelectorAll('button')].filter((x) => !x.closest('[style*="display: none"]')).find((x) => x.textContent!.trim() === t || x.textContent!.trim().startsWith(t));
  if (!b) throw new Error(`No encuentro «${t}» en: ${d.textContent!.slice(0, 300)}`);
  return b;
};
const escribe = async (i: HTMLInputElement | HTMLSelectElement, v: string, ev = 'input') => { i.value = v; i.dispatchEvent(new Event(ev, { bubbles: true })); await nextTick(); };
const limpio = (t: string) => expect(/undefined|NaN|\[object|\{\w\}|null/.exec(t)?.[0], t.slice(0, 200)).toBeUndefined();

beforeAll(async () => {
  Object.assign(Element.prototype, { scrollTo() {} });
  Object.assign(HTMLDialogElement.prototype, { showModal(this: HTMLDialogElement) { this.open = true; }, close(this: HTMLDialogElement) { this.open = false; } });
  await e.iniciar();
  // Los componentes asíncronos, ya cargados: las pruebas no dependen de la velocidad del equipo
  await Promise.all([import('../src/vistas/VistaMisiones.vue'), import('../src/vistas/VistaInnards.vue'), import('../src/vistas/VistaIntel.vue')]);
});
let guia0: typeof e.guia.value;
beforeEach(() => {
  guia0 ??= e.guia.value;
  e.guia.value = guia0;
  e.borrarProgreso(); e.ir('objetos');
  Object.assign(e.estado.ajustes, { idioma: 'en', auto: false, legal: e.AVISO_LEGAL });
  avisos.length = 0; salir.mockReset(); pide.mockReset().mockRejectedValue(new Error('sin red'));
});

describe.each(['en', 'es'] as const)('todas las fichas (%s)', (idioma) => {
  const recorre = async (ficha: Component, ids: string[], mira: (t: string, id: string) => void = () => {}) => {
    e.estado.ajustes.idioma = idioma;
    const id = shallowRef(ids[0]);
    const { d, fin } = app({ render: () => h(ficha as any, { id: id.value, key: id.value }) });
    for (const x of ids) {
      id.value = x;
      await nextTick();
      const t = d.textContent!;
      expect(t, x).toContain(x[0] === '~' ? x.slice(1) : x);
      limpio(t); mira(t, x);
    }
    fin();
    expect(avisos).toEqual([]);
  };
  it('objetos', () => recorre(FichaObjeto, [...guia0.objetos.keys()]));
  it('misiones', () => recorre(FichaMision, [...guia0.misiones.keys()]));
  it('rutas', () => recorre(FichaRuta, [...guia0.rutas.keys()]));
  it('con todo hecho, construido y guardado', async () => {
    e.estado.progreso.misiones = [...guia0.misiones.keys()];
    e.estado.progreso.mejoras = [...guia0.mejoras.keys()];
    for (const o of guia0.objetos.keys()) e.estado.progreso.tengo[o] = 50;
    await recorre(FichaObjeto, [...guia0.objetos.keys()].filter((o) => guia0.usos.has(o)));
    await recorre(FichaMision, [...guia0.misiones.keys()].filter((_, i) => i % 5 === 0));
  });
  it('noticias', async () => {
    e.estado.ajustes.idioma = idioma;
    for (const x of e.noticias.value) { const { d, fin } = app({ render: () => h(FichaNoticia, { id: x.id }) }); expect(d.textContent).toContain(x.titulo); fin(); }
    expect(avisos).toEqual([]);
  });
});

describe('pestañas', () => {
  it.each(['en', 'es'] as const)('las cuatro con sus modos (%s)', async (idioma) => {
    e.estado.ajustes.idioma = idioma;
    const { d, fin } = app(App);
    for (const [p, modos] of [['objetos', 5], ['misiones', 3], ['innards', 2], ['intel', 0]] as const) {
      e.ir(p); await asienta();
      const vista = () => d.querySelector('main section')!;
      expect(vista(), p).toBeTruthy();
      for (let i = 0; i < modos; i++) { vista().querySelectorAll<HTMLElement>('.cabecera .filtros button')[i].click(); await nextTick(); limpio(vista().textContent!); }
      for (const s of vista().querySelectorAll<HTMLElement>('.selector')) {
        s.click(); await nextTick();
        for (let i = 0, n = vista().querySelectorAll('[role=option]').length; i < n; i++) {
          if (!vista().querySelector('[role=option]')) { s.click(); await nextTick(); }
          vista().querySelectorAll<HTMLElement>('[role=option]')[i].click(); await nextTick(); limpio(vista().textContent!);
          expect(vista().querySelector('[role=option]')).toBeNull();
        }
      }
      expect(vista().querySelector('select')).toBeNull();
    }
    expect(avisos).toEqual([]);
    fin();
  });
  it('objetos: buscar, abrir, apuntar cantidad y volver', async () => {
    const { d, fin } = app(App);
    await escribe(d.querySelector('input[type=search]')!, 'screws');
    boton(d, 'Screws').click(); await nextTick();
    const f = d.querySelector('main.ficha')!;
    expect(f.querySelector('h1')!.textContent).toBe('Screws');
    await escribe(f.querySelector<HTMLInputElement>('input[type=number]')!, '9999', 'change');
    expect(e.estado.progreso.tengo.Screws).toBe(9999);
    expect(f.querySelector('.sello')!.textContent).toMatch(/You can sell [\d,]+ for/);
    boton(f, 'Back').click(); await nextTick();
    expect(d.querySelector('main.ficha')).toBeNull();
    expect(d.querySelector<HTMLInputElement>('input[type=search]')!.value).toBe('screws');
    expect(avisos).toEqual([]); fin();
  });
  it('misiones: marcar hecha desde la lista abre las siguientes', async () => {
    e.ir('misiones');
    const { d, fin } = app(App); await asienta();
    const fila = (n: string) => [...d.querySelectorAll('section li.fila')].find((x) => x.querySelector('b')?.textContent === n);
    expect(fila('Guts and All')).toBeUndefined();
    fila('Training')!.querySelector('input')!.click(); await nextTick();
    expect(fila('Training')).toBeUndefined();
    expect(fila('Guts and All')).toBeTruthy();
    fin();
  });
  it('innards: construir vacía la lista de la compra', async () => {
    e.ir('innards');
    const { d, fin } = app(App); await asienta();
    for (const c of [...d.querySelectorAll<HTMLInputElement>('section input[type=checkbox]')]) c.click();
    await nextTick();
    expect(e.estado.progreso.mejoras).toHaveLength(guia0.mejoras.size);
    boton(d, 'Shopping list').click(); await nextTick();
    expect(d.querySelector('section')!.textContent).toContain('Everything is built.');
    fin();
  });
  it('intel: búsqueda sin red, sin resultados y con resultados', async () => {
    e.ir('intel');
    const { d, fin } = app(App); await asienta();
    const busca = async (q: string) => { await escribe(d.querySelector('input[type=search]')!, q); d.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); await asienta(); };
    await busca('mech'); expect(d.textContent).toContain('No connection');
    pide.mockResolvedValue({ status: 200, data: { query: { search: [] } } });
    await busca('zzz'); expect(d.textContent).toContain('The wiki found nothing');
    pide.mockResolvedValue({ status: 200, data: '{"query":{"search":[{"title":"Europan Mech"}]}}' });
    await busca('mech'); expect(boton(d, 'Europan Mech')).toBeTruthy();
    pide.mockResolvedValue({ status: 503, data: '<html>' });
    await busca('mech'); expect(d.textContent).toContain('refused');
    expect(avisos).toEqual([]); fin();
  });
  it('intel: buscar sube al principio; vaciar el buscador quita resultados, error y búsqueda en curso', async () => {
    e.ir('intel');
    const { d, fin } = app(App); await asienta();
    const q = d.querySelector<HTMLInputElement>('input[type=search]')!;
    const envia = () => d.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const sube = vi.spyOn(d.querySelector('main')!, 'scrollTo');
    pide.mockResolvedValue({ status: 200, data: { query: { search: [{ title: 'Europan Mech' }] } } });
    q.focus(); await escribe(q, 'mech'); expect(sube).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(q);
    envia(); await asienta();
    expect(document.activeElement).not.toBe(q); // teclado cerrado
    expect(sube).toHaveBeenCalledWith(0, 0);
    expect(boton(d, 'Europan Mech')).toBeTruthy();
    await escribe(q, 'mec'); expect(boton(d, 'Europan Mech')).toBeTruthy();
    q.focus(); await escribe(q, ''); await asienta(); expect(() => boton(d, 'Europan Mech')).toThrow();
    expect(document.activeElement).toBe(q); // al vaciar se sigue escribiendo
    pide.mockResolvedValue({ status: 503, data: '' });
    await escribe(q, 'mech'); envia(); await asienta(); expect(d.querySelector('.error')).toBeTruthy();
    await escribe(q, ''); await asienta(); expect(d.querySelector('.error')).toBeNull();
    let llega!: (x: unknown) => void;
    pide.mockReturnValue(new Promise((r) => (llega = r)));
    await escribe(q, 'mech'); envia(); await nextTick();
    await escribe(q, '');
    llega({ status: 200, data: { query: { search: [{ title: 'Europan Mech' }] } } }); await asienta();
    expect(() => boton(d, 'Europan Mech')).toThrow();
    expect(d.textContent).not.toContain('Searching');
    expect(avisos).toEqual([]); fin();
  });
  it.each(['objetos', 'misiones'] as const)('%s: buscar o filtrar sube al principio', async (p) => {
    e.ir(p);
    const { d, fin } = app(App); await asienta();
    const sube = vi.spyOn(d.querySelector('main')!, 'scrollTo');
    await escribe(d.querySelector('input[type=search]')!, 'a');
    expect(sube).toHaveBeenCalledWith(0, 0);
    sube.mockClear();
    d.querySelectorAll<HTMLElement>('.cabecera .filtros button')[1].click(); await nextTick();
    expect(sube).toHaveBeenCalledWith(0, 0);
    fin();
  });
});

describe('navegación y avisos', () => {
  const atras = async () => { oyentes.get('backButton')!(); await asienta(); };
  it('atrás: ficha a ficha, luego Items y luego sale', async () => {
    const { d, fin } = app(App);
    e.ir('misiones'); e.abrir('mision', 'That Guy'); e.abrir('objeto', 'Bolts'); await asienta();
    await atras(); expect(d.querySelector('main.ficha h1')!.textContent).toBe('That Guy');
    await atras(); expect(d.querySelector('main.ficha')).toBeNull(); expect(e.estado.pestana).toBe('misiones');
    await atras(); expect(e.estado.pestana).toBe('objetos'); expect(salir).not.toHaveBeenCalled();
    await atras(); expect(salir).toHaveBeenCalledTimes(1);
    fin();
  });
  it('el aviso legal tapa la app hasta aceptarlo y no vuelve a salir', async () => {
    e.estado.ajustes.legal = 0;
    const a = app(App); await nextTick();
    const dialogo = a.d.querySelector('dialog')!;
    expect(dialogo.open).toBe(true);
    for (const p of LEGAL.en.breve) expect(dialogo.textContent).toContain(p);
    boton(dialogo, 'Castellano').click(); await nextTick();
    for (const p of LEGAL.es.breve) expect(dialogo.textContent).toContain(p);
    await atras(); expect(salir).toHaveBeenCalledTimes(1); expect(e.estado.ajustes.legal).toBe(0);
    boton(dialogo, 'Entendido').click(); await nextTick();
    expect(dialogo.open).toBe(false);
    a.fin();
    const b = app(App); await nextTick();
    expect(b.d.querySelector('dialog')!.open).toBe(false);
    e.abrir('legal'); await nextTick();
    for (const [t] of LEGAL.es.completo) expect(b.d.querySelector('main.ficha')!.textContent).toContain(t);
    expect(avisos).toEqual([]); b.fin();
  });
  it('elementos que desaparecen al actualizar con su ficha abierta: se ofrece la wiki', async () => {
    const { d, fin } = app(App);
    const vacia = creaGuia({ ...guia0.datos, objetos: guia0.datos.objetos.slice(0, 5), misiones: [], recetas: [], ventas: [], lugares: {} } as BaseDatos);
    e.alternar('seguidas', 'That Guy'); e.alternar('misiones', 'Training'); e.ponCantidad('tengo', 'Bolts', 3);
    for (const [tipo, id] of [['objeto', 'Bolts'], ['mision', 'That Guy'], ['ruta', 'Lordoss'], ['noticia', 'nada']] as const) {
      e.guia.value = guia0; e.ir('misiones'); e.abrir(tipo, id); await asienta();
      e.guia.value = vacia; await asienta();
      if (tipo === 'objeto' || tipo === 'mision') expect(d.querySelector('main.ficha h1')!.textContent).toBe(id);
      e.atras(); await asienta();
      e.ir('objetos'); await asienta();
    }
    expect(avisos).toEqual([]); fin();
  });
  it('artículo de la wiki: error, reintento y enlaces internos', async () => {
    const { d, fin } = app({ render: () => h(FichaArticulo, { id: 'Bolts' }) }); await asienta();
    expect(d.querySelector('[role=alert]')!.textContent).toContain('No connection');
    pide.mockResolvedValue({ status: 200, data: { parse: { title: 'Bolts', text: '<p>Hola <a href="/wiki/Nuts">Nuts</a> <a href="/wiki/Otra_cosa">otra</a></p>' } } });
    boton(d, 'Retry').click(); await asienta();
    const [a, b] = d.querySelectorAll<HTMLElement>('.articulo a');
    a.click(); expect(e.estado.pila.at(-1)).toEqual({ tipo: 'objeto', id: 'Nuts' });
    b.click(); expect(e.estado.pila.at(-1)).toEqual({ tipo: 'articulo', id: 'Otra cosa' });
    fin();
  });
});

describe('fallos confirmados', () => {
  const textoDe = async (id: string) => { const { d, fin } = app({ render: () => h(FichaObjeto, { id }) }); await nextTick(); const t = d.querySelector('.sello')!.textContent!; const todo = d.textContent!; fin(); return { t, todo }; };
  // La wiki usa 9999 (fijo) y valores >100 (media de unidades): la ficha muestra «9999%».
  it('ninguna ficha muestra una probabilidad mayor del 100 %', async () => {
    const malas = Object.entries(guia0.datos.lugares).filter(([o, l]) => guia0.objetos.has(o) && l.some((x) => (x[2] ?? 0) > 100)).map(([o]) => o);
    for (const o of malas.slice(0, 3)) for (const [, x] of (await textoDe(o)).todo.matchAll(/(\d+)%/g)) expect(Number(x), o).toBeLessThanOrEqual(100);
  });
  // Con 0 reservado dice «es ingrediente»; en cuanto hay reserva cumplida, anima a vender el mismo ingrediente.
  it('no anima a vender lo que sobra de un ingrediente de algo pendiente', async () => {
    e.ponCantidad('tengo', 'Military Power Cell', 9999); // fabrica Construction Drone, que piden 9 mejoras
    expect((await textoDe('Military Power Cell')).t).not.toMatch(/can sell/);
  });
  it('buscar «constructor» no rompe la lista', async () => {
    const { d, fin } = app(App);
    await escribe(d.querySelector('input[type=search]')!, 'constructor'); await nextTick();
    fin();
    expect(avisos).toEqual([]);
  });
  it('un contador rechaza lo no válido también en pantalla', async () => {
    const { d, fin } = app({ render: () => h(Contador, { etiqueta: 'x', valor: e.estado.progreso.tengo.Bolts ?? 0, onCambia: (n: number) => e.ponCantidad('tengo', 'Bolts', n) }) });
    const i = d.querySelector('input')!;
    await escribe(i, '-5', 'change');
    const v = i.value; fin();
    expect(v).toBe('0');
  });
  it('borrar la búsqueda de la wiki descarta la respuesta en camino', async () => {
    e.ir('intel');
    const { d, fin } = app(App); await asienta();
    let llega = (_: unknown) => {};
    pide.mockReturnValue(new Promise((r) => (llega = r)));
    const i = d.querySelector<HTMLInputElement>('input[type=search]')!, f = d.querySelector('form')!;
    const envia = () => f.dispatchEvent(new Event('submit', { cancelable: true }));
    await escribe(i, 'mech'); envia(); await escribe(i, ''); envia();
    llega({ status: 200, data: { query: { search: [{ title: 'Resultado tardío' }] } } }); await asienta();
    const t = d.textContent; fin();
    expect(t).not.toContain('Resultado tardío');
  });
});
