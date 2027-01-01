<script setup lang="ts">
import { computed } from 'vue';
import { abrir, alternar, estado, guia, hechas, construidas } from '../estado.ts';
import { t } from '../i18n/index.ts';
import { estadoMision } from '../logica/guia.ts';
import Faccion from './Faccion.vue';
import Icono from './Icono.vue';

const props = defineProps<{ nombre: string }>();
const m = computed(() => guia.value.misiones.get(props.nombre));
const e = computed(() => (m.value ? estadoMision(m.value, hechas.value, construidas.value) : 'bloqueada'));
const total = computed(() => {
  const s = new Map<string, number>();
  for (const o of m.value?.objetivos ?? []) if (o.objeto) s.set(o.objeto, (s.get(o.objeto) ?? 0) + (o.cantidad ?? 1));
  return s;
});
const pide = computed(() => total.value.size);
const falta = computed(() => [...total.value].filter(([o, c]) => (estado.progreso.tengo[o] ?? 0) < c).length);
</script>

<template>
  <li v-if="m" class="fila" :class="e">
    <label class="casilla"><input type="checkbox" :checked="e === 'hecha'" :aria-label="`${nombre}: ${t('hecha')}`" @change="alternar('misiones', nombre)" /></label>
    <button class="cuerpo" @click="abrir('mision', nombre)">
      <b>{{ nombre }}</b>
      <span class="dato"><Faccion :f="m.faccion" />{{ m.contacto ?? m.faccion }} · {{ m.mapas.join(', ') || t('cualquierMapa') }}<span v-if="e === 'bloqueada'" class="oculto"> · {{ t('estBloqueada') }}</span></span>
    </button>
    <span v-if="pide && e !== 'hecha'" class="cuenta" :class="{ listo: !falta }">{{ pide - falta }}/{{ pide }}</span>
    <Icono v-if="e === 'bloqueada'" n="candado" />
  </li>
</template>
