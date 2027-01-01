<script setup lang="ts">
import { computed } from 'vue';
import FilaMision from '../componentes/FilaMision.vue';
import { guia, hechas } from '../estado.ts';
import { nota, t } from '../i18n/index.ts';

const props = defineProps<{ id: string }>();
const misiones = computed(() => guia.value.rutas.get(props.id) ?? []);
const titulo = computed(() => (props.id[0] === '~' ? t('encargosDe', { n: props.id.slice(1) }) : props.id));
const claves = computed(() => misiones.value.flatMap((m) => [
  ...(m.desbloquea ?? []).map((x) => ({ m: m.nombre, x: nota(x) })),
  ...m.premios.filter((p) => /^Recruit /.test(p.objeto)).map((p) => ({ m: m.nombre, x: `${p.cantidad} × ${p.objeto}` })),
]));
</script>

<template>
  <h1>{{ titulo }}</h1>
  <p class="dato">{{ t('progreso', { a: misiones.filter((m) => hechas.has(m.nombre)).length, b: misiones.length }) }}</p>
  <progress :value="misiones.filter((m) => hechas.has(m.nombre)).length" :max="misiones.length" :aria-label="titulo" />
  <ol class="lista" :class="{ linea: id[0] !== '~' }"><FilaMision v-for="m in misiones" :key="m.nombre" :nombre="m.nombre" /></ol>
  <div v-if="claves.length" class="seccion"><h2>{{ t('recompRuta') }}</h2><p v-for="(c, i) in claves" :key="i" class="clave"><b>{{ c.x }}</b><span class="dato">{{ c.m }}</span></p></div>
</template>
