<script setup lang="ts">
import { computed } from 'vue';
import { abrir, fuera, guia, noticias } from '../estado.ts';
import { fecha, t } from '../i18n/index.ts';
import { citados } from '../logica/guia.ts';
const props = defineProps<{ id: string }>();
const x = computed(() => noticias.value.find((y) => y.id === props.id));
const menciones = computed(() => (x.value ? citados(guia.value, x.value.texto) : []));
</script>

<template>
  <template v-if="x">
    <p class="dato">{{ fecha(x.fecha) }} · Fun Dog Studios</p><h1>{{ x.titulo }}</h1>
    <div v-if="menciones.length" class="seccion"><h2>{{ t('citados') }}</h2><div class="chips"><button v-for="c in menciones" :key="c.tipo + c.nombre" class="ficha-material" @click="abrir(c.tipo, c.nombre)">{{ c.nombre }}</button></div></div>
    <p class="seccion noticia" lang="en">{{ x.texto }}</p>
    <button class="boton ancho" @click="fuera(x.url)">{{ t('leerSteam') }}</button>
  </template>
</template>
