<script lang="ts">
import { ref } from 'vue';
/** Cambia al recuperar la red: las imágenes que fallaron se vuelven a pedir. */
const vuelta = ref(0);
addEventListener('online', () => vuelta.value++);
</script>
<script setup lang="ts">
import { computed, watch } from 'vue';
import { AVISO_LEGAL, estado } from '../estado.ts';
import { urlImagen } from '../servicios/imagen.ts';
import Icono from './Icono.vue';

/** Imagen del juego servida por la wiki (no va en la app). Mientras carga, o si falla, queda un icono propio. */
const props = defineProps<{ archivo?: string; ancho: 96 | 192 | 480 }>();
// La wiki no amplía: si el original es menor que lo pedido da error y se prueba el tamaño siguiente
const tamanos = computed(() => [480, 192, 96].filter((x) => x <= props.ancho));
const intento = ref(0);
const lista = ref(false);
watch([() => props.archivo, vuelta], () => { intento.value = 0; });
const src = computed(() => (props.archivo && estado.ajustes.legal >= AVISO_LEGAL && intento.value < tamanos.value.length ? urlImagen(props.archivo, tamanos.value[intento.value]) : ''));
watch(src, () => (lista.value = false));
</script>

<template>
  <span v-if="estado.ajustes.imagenes" class="foto" :class="{ cargada: lista }">
    <Icono v-if="!lista" n="objetos" />
    <img v-if="src" :key="src" :src="src" alt="" loading="lazy" decoding="async" draggable="false" referrerpolicy="no-referrer" @load="lista = true" @error="intento++" />
  </span>
</template>
