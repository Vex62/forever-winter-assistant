import { computed, nextTick, reactive, shallowRef, watch } from 'vue';
import { Browser } from '@capacitor/browser';
import { ESQUEMA } from './datos/normaliza.ts';
import { idioma, IDIOMAS, t, type Clave, type Idioma } from './i18n/index.ts';
import { caminoHasta, creaGuia, leeProgreso, recomienda, type Consejo, type Guia } from './logica/guia.ts';
import { borrarDatos, guardar, guardarDatos, leer, leerDatos } from './servicios/almacen.ts';
import { bajaDatos, bajaNoticias, ErrorRed } from './servicios/red.ts';
import { versionDe } from './datos/noticias.ts';
import type { BaseDatos, Noticia } from './tipos.ts';

export type Pestana = 'objetos' | 'misiones' | 'innards' | 'intel';
export type Detalle = { tipo: 'objeto' | 'mision' | 'ruta' | 'articulo' | 'noticia' | 'legal'; id: string };

const HORA = 3_600_000;
export const AVISO_LEGAL = 2;

export const guia = shallowRef<Guia>(null as unknown as Guia);
export const noticias = shallowRef<Noticia[]>([]);
export const estado = reactive({
  pestana: 'objetos' as Pestana,
  pila: [] as Detalle[],
  progreso: leeProgreso(null),
  ajustes: { idioma: 'en' as Idioma, auto: true, imagenes: true, legal: 0, revisado: 0, fallo: 0 },
  incluidos: true,
  /** Texto que debe buscar la pestaña Intel en la wiki. */
  buscarWiki: '',
  sinc: { activo: false, paso: 0, mensaje: '', error: false },
});

export const hechas = computed(() => new Set(estado.progreso.misiones));
export const construidas = computed(() => new Set(estado.progreso.mejoras));
export const consejos = computed(() => {
  const r = new Map<string, Consejo>();
  for (const o of guia.value.datos.objetos) r.set(o.nombre, recomienda(guia.value, o.nombre, estado.progreso, hechas.value, construidas.value));
  return r;
});
export const version = computed(() => noticias.value.map(versionDe).find(Boolean) ?? null);
/** Último parche publicado después de leer la wiki. */
export const parchePendiente = computed(() => noticias.value.some((x) => x.fecha > guia.value.datos.fecha && versionDe(x)));

const valida = (d: BaseDatos | undefined): d is BaseDatos => !!d && d.esquema === ESQUEMA && Array.isArray(d.objetos) && d.objetos.length > 0;
let incluidos: BaseDatos;

export async function iniciar() {
  const [base, notas, d, nn, p, a] = await Promise.all([
    import('./datos/base.json').then((m) => m.default as unknown as BaseDatos),
    import('./datos/noticias.json').then((m) => m.default as Noticia[]),
    leerDatos<BaseDatos>('base'), leerDatos<Noticia[]>('noticias'), leer('progreso'), leer<Partial<typeof estado.ajustes>>('ajustes'),
  ]);
  incluidos = base;
  // Si una versión nueva de la app trae datos más recientes que los descargados, ganan los nuevos.
  let g: Guia | null = null;
  if (valida(d) && d.fecha > base.fecha) try { g = creaGuia(d); } catch { void borrarDatos('base'); }
  estado.incluidos = !g;
  guia.value = g ?? creaGuia(base);
  const sanas = (Array.isArray(nn) ? nn : []).filter((x) => x?.id && x.fecha && typeof x.titulo === 'string' && typeof x.texto === 'string');
  noticias.value = sanas.length && sanas[0].fecha >= (notas[0]?.fecha ?? '') ? sanas : notas;
  estado.progreso = leeProgreso(p);
  if (a) {
    if (IDIOMAS.some(([i]) => i === a.idioma)) estado.ajustes.idioma = a.idioma!;
    estado.ajustes.auto = a.auto !== false;
    estado.ajustes.imagenes = a.imagenes !== false;
    estado.ajustes.legal = Number(a.legal) || 0;
    estado.ajustes.revisado = Number(a.revisado) || 0;
    estado.ajustes.fallo = Number(a.fallo) || 0;
  }
  watch(() => estado.progreso, (v) => void guardar('progreso', v), { deep: true });
  watch(() => estado.ajustes, (v) => void guardar('ajustes', v), { deep: true });
  watch(() => estado.ajustes.idioma, (v) => { idioma.value = v; document.documentElement.lang = v; }, { immediate: true });
}

/** Revisión automática: noticias como mucho cada 6 h y la wiki si hay parche nuevo (una vez al día) o pasada una semana. */
let revisando = false;
export async function revisar() {
  if (revisando || !estado.ajustes.auto || Math.abs(Date.now() - estado.ajustes.revisado) < 6 * HORA) return;
  revisando = true;
  try { await refrescaNoticias(); } catch { return; } finally { revisando = false; }
  estado.ajustes.revisado = Date.now();
  // Tras un fallo, un día de espera: no se repite la descarga completa cada 6 h
  if (Math.abs(Date.now() - estado.ajustes.fallo) < 24 * HORA) return;
  const edad = Date.now() - Date.parse(guia.value.datos.fecha);
  if (edad > 168 * HORA || (parchePendiente.value && edad > 24 * HORA)) await actualizar(true);
}

async function refrescaNoticias() {
  const l = await bajaNoticias();
  if (!l.length) return;
  noticias.value = l;
  await guardarDatos('noticias', l).catch(() => {});
}

const ERRORES: Record<string, Clave> = { sinRed: 'eSinRed', rechazada: 'eRechazada', formato: 'eFormato', noExiste: 'eNoExiste' };
export const mensajeError = (e: unknown) => t(e instanceof ErrorRed ? ERRORES[e.codigo] : 'eFormato');

/** Una tabla a medias en la wiki no debe sustituir a la guía: se compara con los datos incluidos. */
const medidas = (d: BaseDatos) => [d.objetos.length, d.misiones.length, d.recetas.length, d.recetas.filter((r) => r.tipo === 'mejora').length, d.ventas.length, Object.keys(d.lugares).length,
  d.misiones.reduce((s, m) => s + m.objetivos.length, 0), d.recetas.reduce((s, r) => s + r.componentes.length, 0), d.misiones.filter((m) => m.ruta).length];
const recortada = (d: BaseDatos) => { const b = medidas(incluidos); return medidas(d).some((x, i) => x < b[i] * 0.9); };

export async function actualizar(callado = false) {
  if (estado.sinc.activo) return;
  estado.sinc = { activo: true, paso: 0, mensaje: '', error: false };
  // Se apunta antes de empezar: si algo colgara la app, no se repetiría en cada arranque
  if (callado) estado.ajustes.fallo = Date.now();
  try {
    const [d] = await Promise.all([bajaDatos((x) => (estado.sinc.paso = x)), callado ? null : refrescaNoticias().catch(() => {})]);
    if (recortada(d)) throw new ErrorRed('formato');
    guia.value = creaGuia(d);
    estado.incluidos = false;
    estado.ajustes.fallo = 0;
    const guardado = await guardarDatos('base', d).then(() => true, () => false);
    estado.sinc = { activo: false, paso: 0, mensaje: guardado ? t('actualizado', { o: d.objetos.length, m: d.misiones.length }) : t('eGuardar'), error: !guardado };
  } catch (e) {
    estado.sinc = { activo: false, paso: 0, mensaje: callado ? '' : mensajeError(e), error: !callado };
  }
}

export async function restaurarDatos() {
  await borrarDatos('base');
  guia.value = creaGuia(incluidos);
  estado.incluidos = true;
  estado.sinc = { activo: false, paso: 0, mensaje: '', error: false };
}

export function alternar(campo: 'misiones' | 'mejoras' | 'seguidas', nombre: string) {
  const l = estado.progreso[campo];
  const i = l.indexOf(nombre);
  if (i >= 0) { l.splice(i, 1); return; }
  l.push(nombre);
  // Una misión terminada deja de seguirse
  const s = estado.progreso.seguidas.indexOf(nombre);
  if (campo === 'misiones' && s >= 0) estado.progreso.seguidas.splice(s, 1);
}

/** Marca una misión y las pendientes que llevan hasta ella. */
export function marcaRuta(nombre: string) {
  for (const m of [...caminoHasta(guia.value, nombre, hechas.value), nombre]) if (!estado.progreso.misiones.includes(m)) alternar('misiones', m);
}

export function ponCantidad(campo: 'tengo' | 'reserva', nombre: string, valor: number) {
  const v = Math.max(0, Math.min(9999, Math.floor(valor) || 0));
  if (v) estado.progreso[campo][nombre] = v;
  else delete estado.progreso[campo][nombre];
}

export function importar(texto: string): boolean {
  try {
    const v = JSON.parse(texto);
    if (v?.app !== 'fw-assistant' || !v.progreso || typeof v.progreso !== 'object' || Array.isArray(v.progreso)) return false;
    estado.progreso = leeProgreso(v.progreso);
    return true;
  } catch {
    return false;
  }
}
export const exportar = () => JSON.stringify({ app: 'fw-assistant', version: 1, progreso: estado.progreso });
export const borrarProgreso = () => { estado.progreso = leeProgreso(null); };

// Hoja de opciones abierta (Selector): el botón atrás de Android la cierra antes que nada
let hoja: (() => void) | null = null;
export const abreHoja = (cierra: () => void) => { hoja = cierra; };
export const cierraHoja = () => { hoja = null; };
export function atrasHoja(): boolean { const h = hoja; hoja = null; h?.(); return !!h; }

// Navegación: cada pestaña con una pila de fichas encima
export const abrir = (tipo: Detalle['tipo'], id = '') => { estado.pila.push({ tipo, id }); };
export const atras = () => { estado.pila.pop(); };
export function ir(p: Pestana) {
  estado.pila = [];
  estado.pestana = p;
}
/** Sube la pestaña al principio: al buscar o filtrar, los resultados nuevos empiezan arriba. */
export const alPrincipio = () => document.querySelector('main.vista:not(.ficha)')?.scrollTo(0, 0);
export async function buscarEnWiki(q: string) {
  ir('intel');
  await nextTick();
  estado.buscarWiki = q;
}
/** Abre fuera de la app; solo enlaces https. */
export const fuera = (url: string) => { if (/^https:\/\//.test(url)) void Browser.open({ url, toolbarColor: '#12100e' }); };
