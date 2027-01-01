<script setup lang="ts">
import { ref, watch } from 'vue';
import { abrir, fuera, guia, mensajeError } from '../estado.ts';
import { t } from '../i18n/index.ts';
import { leeArticulo, urlPagina } from '../servicios/red.ts';
const props = defineProps<{ id: string }>();
const a = ref<{ titulo: string; html: string } | null>(null);
const error = ref('');
async function carga() {
  const id = props.id;
  a.value = null; error.value = '';
  try { const r = await leeArticulo(id); if (id === props.id) a.value = r; } catch (e) { if (id === props.id) error.value = mensajeError(e); }
}
watch(() => props.id, carga, { immediate: true });
function enlace(e: MouseEvent) {
  const x = (e.target as HTMLElement).closest('a');
  if (!x) return;
  e.preventDefault();
  const p = x.dataset.pagina;
  if (p) abrir(guia.value.misiones.has(p) ? 'mision' : guia.value.objetos.has(p) ? 'objeto' : 'articulo', p);
}
</script>

<template>
  <h1>{{ a?.titulo ?? id }}</h1>
  <p v-if="!a && !error" role="status" class="dato">{{ t('cargando') }}</p>
  <template v-if="error"><p class="error" role="alert">{{ error }}</p><button class="boton" @click="carga">{{ t('reintentar') }}</button></template>
  <!-- limpiarArticulo() deja solo etiquetas de texto, sin atributos ni scripts -->
  <div v-if="a" class="articulo" lang="en" @click="enlace" v-html="a.html" />
  <p v-if="a" class="dato">The Forever Winter Wiki · CC BY-SA 4.0</p>
  <button class="boton ancho" @click="fuera(urlPagina(a?.titulo ?? id))">{{ t('navegador') }}</button>
</template>
