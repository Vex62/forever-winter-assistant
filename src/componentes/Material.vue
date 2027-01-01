<script setup lang="ts">
import { abrir, estado, guia } from '../estado.ts';
import { n } from '../i18n/index.ts';
import Icono from './Icono.vue';
defineProps<{ objeto: string; cantidad: number }>();
</script>

<template>
  <button v-if="guia.objetos.has(objeto)" class="ficha-material" :class="{ listo: (estado.progreso.tengo[objeto] ?? 0) >= cantidad }" @click="abrir('objeto', objeto)">
    <Icono v-if="(estado.progreso.tengo[objeto] ?? 0) >= cantidad" n="marca" /> <b>{{ n(cantidad) }}</b> {{ objeto }}<span v-if="estado.progreso.tengo[objeto]" class="dato"> ({{ estado.progreso.tengo[objeto] }})</span>
  </button>
  <span v-else class="ficha-material fija"><b>{{ n(cantidad) }}</b> {{ objeto }}</span>
</template>
