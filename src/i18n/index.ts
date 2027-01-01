import { computed, ref } from 'vue';
import { en, type Clave } from './en.ts';
import { es } from './es.ts';
import { objetivoEs, notaEs } from './objetivos-es.ts';

export type { Clave };
export type Idioma = 'en' | 'es';
export const IDIOMAS: [Idioma, string][] = [['en', 'English'], ['es', 'Castellano']];
export const idioma = ref<Idioma>('en');
const textos = computed(() => (idioma.value === 'es' ? es : en));
const region = computed(() => (idioma.value === 'es' ? 'es-ES' : 'en-GB'));

export function t(k: Clave, v?: Record<string, string | number>): string {
  const s = textos.value[k];
  return v ? s.replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? '')) : s;
}
const numeros = computed(() => new Intl.NumberFormat(region.value, { maximumFractionDigits: 2, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions));
const fechas = computed(() => new Intl.DateTimeFormat(region.value, { day: 'numeric', month: 'short', year: 'numeric' }));
export const n = (x: number | null) => (x === null ? '?' : numeros.value.format(x));
export const fecha = (iso: string) => fechas.value.format(new Date(iso));
/** Objetivos y notas: la wiki solo está en inglés; en castellano se traducen los conocidos y el resto queda en inglés. */
export const objetivo = (o: Parameters<typeof objetivoEs>[0]) => (idioma.value === 'es' ? objetivoEs(o) : o.texto);
export const nota = (s: string) => (idioma.value === 'es' ? notaEs(s) : s);
