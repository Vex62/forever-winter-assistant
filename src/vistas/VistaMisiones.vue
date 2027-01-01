<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import MarcaFaccion from '../componentes/Faccion.vue';
import Selector from '../componentes/Selector.vue';
import FilaMision from '../componentes/FilaMision.vue';
import { abrir, alPrincipio, construidas, estado, guia, hechas } from '../estado.ts';
import { t, type Clave } from '../i18n/index.ts';
import { buscar } from '../logica/buscar.ts';
import { estadoMision } from '../logica/guia.ts';
import type { Faccion } from '../tipos.ts';

type Modo = 'ahora' | 'rutas' | 'todas';
const MODOS: [Modo, Clave][] = [['ahora', 'sAhora'], ['rutas', 'sRutas'], ['todas', 'sTodas']];
const FACCIONES: Faccion[] = ['Scavengers', 'Europa', 'Eurasia', 'Euruska'];
const q = ref('');
const modo = ref<Modo>('ahora');
const faccion = ref<Faccion | ''>('');
const tope = ref(50);
watch([q, modo, faccion], () => { tope.value = 50; alPrincipio(); });

const todas = computed(() => {
  const l = guia.value.datos.misiones.filter((m) => !faccion.value || m.faccion === faccion.value);
  return q.value.trim() ? buscar(l, q.value, (m) => `${m.nombre} ${m.contacto ?? ''} ${m.ruta} ${m.mapas.join(' ')}`) : l;
});
const seguidas = computed(() => estado.progreso.seguidas.filter((x) => guia.value.misiones.has(x)));
const disponibles = computed(() => todas.value.filter((m) => estadoMision(m, hechas.value, construidas.value) === 'disponible' && !seguidas.value.includes(m.nombre)));
const rutas = computed(() => [...guia.value.rutas]
  .filter(([, l]) => !faccion.value || l.some((m) => m.faccion === faccion.value))
  .map(([id, l]) => ({ id, nombre: id[0] === '~' ? t('encargosDe', { n: id.slice(1) }) : id, suelta: id[0] === '~', facciones: [...new Set(l.map((m) => m.faccion))], total: l.length, hechas: l.filter((m) => hechas.value.has(m.nombre)).length }))
  .sort((a, b) => Number(a.suelta) - Number(b.suelta) || b.total - a.total));
const buscando = computed(() => !!q.value.trim());
</script>

<template>
  <section>
    <header class="cabecera">
      <input v-model="q" class="buscador" type="search" enterkeyhint="search" autocomplete="off" :placeholder="t('buscaMision')" :aria-label="t('buscaMision')" />
      <div class="filtros"><button v-for="[m, k] in MODOS" :key="m" :aria-pressed="!buscando && modo === m" @click="modo = m; q = ''">{{ t(k) }}</button></div>
    </header>
    <div class="selectores"><Selector v-model="faccion" :etiqueta="t('faccion')" :opciones="[['', t('todasFacciones')], ...FACCIONES.map((f): [string, string] => [f, f])]" /></div>

    <template v-if="buscando || modo === 'todas'">
      <ul class="lista"><FilaMision v-for="m in todas.slice(0, tope)" :key="m.nombre" :nombre="m.nombre" /></ul>
      <button v-if="todas.length > tope" class="boton ancho" @click="tope += 100">{{ t('verMas', { n: todas.length - tope }) }}</button>
      <p v-if="!todas.length" class="vacio">{{ t('nadaMision') }}</p>
    </template>

    <template v-else-if="modo === 'ahora'">
      <div v-if="seguidas.length" class="seccion"><h2>{{ t('siguiendo') }}</h2><ul class="lista"><FilaMision v-for="m in seguidas" :key="m" :nombre="m" /></ul></div>
      <div class="seccion">
        <h2>{{ t('disponibles') }}</h2><p class="dato">{{ t('disponiblesAviso') }}</p>
        <ul class="lista"><FilaMision v-for="m in disponibles" :key="m.nombre" :nombre="m.nombre" /></ul>
        <p v-if="!disponibles.length" class="vacio">{{ t('nadaAhora') }}</p>
      </div>
    </template>

    <ul v-else class="lista">
      <li v-for="r in rutas" :key="r.id">
        <button class="fila" @click="abrir('ruta', r.id)">
          <span class="cuerpo"><b><MarcaFaccion v-for="f in r.facciones" :key="f" :f="f" />{{ r.nombre }}</b><progress :value="r.hechas" :max="r.total" :aria-label="r.nombre" /></span>
          <span class="cuenta" :class="{ listo: r.hechas === r.total }">{{ r.hechas }}/{{ r.total }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>
