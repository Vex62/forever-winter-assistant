<script setup lang="ts">
import Selector from '../componentes/Selector.vue';
import Imagen from '../componentes/Imagen.vue';
import { computed, ref, watch } from 'vue';
import { abrir, alPrincipio, buscarEnWiki, consejos, estado, guia } from '../estado.ts';
import { n, t, type Clave } from '../i18n/index.ts';
import { buscar } from '../logica/buscar.ts';
import type { Veredicto } from '../logica/guia.ts';
import type { Objeto } from '../tipos.ts';

type Filtro = 'todo' | Veredicto | 'tengo';
const FILTROS: [Filtro, Clave][] = [['todo', 'fTodo'], ['guardar', 'fGuardar'], ['vender', 'fVender'], ['fabricar', 'fFabricar'], ['tengo', 'fTengo']];
const q = ref('');
const filtro = ref<Filtro>('todo');
const orden = ref<'valor' | 'densidad' | 'nombre'>('valor');
const categoria = ref('');
const tope = ref(50);
watch([q, filtro, orden, categoria], () => { tope.value = 50; alPrincipio(); });

const categorias = computed(() => [...new Set(guia.value.datos.objetos.flatMap((o) => o.categorias))].sort());
const densidad = (o: Objeto) => (o.valor !== null && o.volumen ? o.valor / o.volumen : -1);

const lista = computed(() => {
  const l = guia.value.datos.objetos.filter((o) => {
    if (categoria.value && !o.categorias.includes(categoria.value)) return false;
    if (filtro.value === 'todo') return true;
    if (filtro.value === 'tengo') return !!estado.progreso.tengo[o.nombre];
    return consejos.value.get(o.nombre)!.veredicto === filtro.value;
  });
  if (q.value.trim()) return buscar(l, q.value, (o) => o.nombre);
  return l.sort(orden.value === 'nombre' ? (a, b) => a.nombre.localeCompare(b.nombre, 'en') : orden.value === 'densidad' ? (a, b) => densidad(b) - densidad(a) : (a, b) => (b.valor ?? -1) - (a.valor ?? -1));
});
const venta = computed(() => Object.keys(estado.progreso.tengo).reduce((s, k) => s + (guia.value.ingrediente.has(k) ? 0 : (consejos.value.get(k)?.sobran ?? 0)) * (guia.value.objetos.get(k)?.valor ?? 0), 0));

function etiqueta(o: Objeto) {
  const c = consejos.value.get(o.nombre)!;
  if (c.veredicto === 'vender') return t('vende');
  if (c.veredicto === 'fabricar') return t('fabrica');
  return c.reservar ? t('guardaN', { n: n(c.reservar) }) : t('guarda');
}
</script>

<template>
  <section>
    <header class="cabecera">
      <input v-model="q" class="buscador" type="search" enterkeyhint="search" autocomplete="off" :placeholder="t('buscaObjeto')" :aria-label="t('buscaObjeto')" />
      <div class="filtros"><button v-for="[f, k] in FILTROS" :key="f" :aria-pressed="filtro === f" @click="filtro = f">{{ t(k) }}</button></div>
    </header>
    <div class="selectores">
      <Selector v-model="orden" :etiqueta="t('ordenar')" :desactivado="!!q.trim()" :opciones="[['valor', t('oValor')], ['densidad', t('oDensidad')], ['nombre', t('oNombre')]]" />
      <Selector v-model="categoria" :etiqueta="t('categoria')" :opciones="[['', t('todas')], ...categorias.map((c): [string, string] => [c, c])]" />
    </div>
    <p v-if="filtro === 'tengo' && lista.length" class="aviso">{{ t('sobraVale', { n: n(venta) }) }}</p>

    <ul class="lista">
      <li v-for="o in lista.slice(0, tope)" :key="o.nombre">
        <button class="fila" @click="abrir('objeto', o.nombre)">
          <Imagen class="mini" :archivo="o.imagen" :ancho="96" />
          <span class="cuerpo">
            <b>{{ o.nombre }}</b>
            <span class="dato">{{ o.valor === null ? t('sinValor') : orden === 'densidad' && o.volumen ? `${n(Math.round(densidad(o)))} ${t('densidad')}` : `${n(o.valor)} CR` }}<template v-if="estado.progreso.tengo[o.nombre]"> · {{ t('tienes', { n: n(estado.progreso.tengo[o.nombre]) }) }}</template></span>
          </span>
          <span class="etiqueta" :class="consejos.get(o.nombre)!.veredicto">{{ etiqueta(o) }}</span>
        </button>
      </li>
    </ul>
    <button v-if="lista.length > tope" class="boton ancho" @click="tope += 100">{{ t('verMas', { n: lista.length - tope }) }}</button>

    <div v-if="!lista.length" class="vacio">
      <p>{{ filtro === 'tengo' && !q.trim() ? t('nadaTengo') : t('nadaObjeto') }}</p>
      <div v-if="q.trim()" class="grupo">
        <button v-if="filtro !== 'todo' || categoria" class="boton" @click="filtro = 'todo'; categoria = ''">{{ t('quitarFiltro') }}</button>
        <button class="boton" @click="buscarEnWiki(q)">{{ t('buscarEnWiki') }}</button>
      </div>
    </div>
  </section>
</template>
