<script setup lang="ts">
import { estado } from '../estado.ts';
import { IDIOMAS, t } from '../i18n/index.ts';
import { LEGAL } from '../i18n/legal.ts';
import { computed } from 'vue';
defineProps<{ completo?: boolean }>();
const l = computed(() => LEGAL[estado.ajustes.idioma]);
</script>

<template>
  <h1 id="legal-titulo">{{ l.titulo }}</h1>
  <template v-if="completo">
    <div v-for="[a, b] in l.completo" :key="a" class="seccion"><h2>{{ a }}</h2><p>{{ b }}</p></div>
  </template>
  <template v-else>
    <div class="filtros" role="group" :aria-label="t('idioma')"><button v-for="[i, x] in IDIOMAS" :key="i" :lang="i" :aria-pressed="estado.ajustes.idioma === i" @click="estado.ajustes.idioma = i">{{ x }}</button></div>
    <p v-for="p in l.breve" :key="p">{{ p }}</p>
  </template>
</template>
