<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue';
import { App as Nativa } from '@capacitor/app';
import Icono from './componentes/Icono.vue';
import Legal from './componentes/Legal.vue';
import { atras, atrasHoja, AVISO_LEGAL, estado, guia, ir, revisar, type Pestana } from './estado.ts';
import { t, type Clave } from './i18n/index.ts';
import VistaObjetos from './vistas/VistaObjetos.vue';
import FichaObjeto from './vistas/FichaObjeto.vue';
import FichaMision from './vistas/FichaMision.vue';
import FichaRuta from './vistas/FichaRuta.vue';
const VistaMisiones = defineAsyncComponent(() => import('./vistas/VistaMisiones.vue'));
const VistaInnards = defineAsyncComponent(() => import('./vistas/VistaInnards.vue'));
const VistaIntel = defineAsyncComponent(() => import('./vistas/VistaIntel.vue'));
const FichaNoticia = defineAsyncComponent(() => import('./vistas/FichaNoticia.vue'));
const FichaArticulo = defineAsyncComponent(() => import('./vistas/FichaArticulo.vue'));

const PESTANAS: [Pestana, Clave][] = [['objetos', 'tabObjetos'], ['misiones', 'tabMisiones'], ['innards', 'tabInnards'], ['intel', 'tabIntel']];
const VISTAS = { objetos: VistaObjetos, misiones: VistaMisiones, innards: VistaInnards, intel: VistaIntel };
const FICHAS = { objeto: FichaObjeto, mision: FichaMision, ruta: FichaRuta, noticia: FichaNoticia, articulo: FichaArticulo, legal: Legal };

const ficha = computed(() => {
  const d = estado.pila.at(-1);
  if (!d) return null;
  // Tras actualizar los datos, una ficha abierta puede haber dejado de existir
  if ((d.tipo === 'objeto' && !guia.value.objetos.has(d.id)) || (d.tipo === 'mision' && !guia.value.misiones.has(d.id))) return { tipo: 'articulo' as const, id: d.id };
  return d;
});
const aviso = computed(() => estado.ajustes.legal < AVISO_LEGAL);
const lienzo = ref<HTMLElement>();
const panel = ref<HTMLElement>();
const dialogo = ref<HTMLDialogElement>();

watch(() => estado.pestana, async () => { await nextTick(); lienzo.value?.scrollTo(0, 0); });
// Al cerrar la última ficha, el foco vuelve al botón que la abrió
let origen: HTMLElement | null = null;
watch(() => estado.pila.length, async (ahora, antes) => {
  if (!antes) origen = document.activeElement as HTMLElement | null;
  else if (!ahora) { await nextTick(); origen?.focus({ preventScroll: true }); }
});
watch(() => [estado.pila.length, ficha.value?.id], async () => { await nextTick(); panel.value?.scrollTo(0, 0); panel.value?.focus({ preventScroll: true }); });

onMounted(() => {
  if (aviso.value) dialogo.value?.showModal();
  void Nativa.addListener('backButton', () => {
    if (aviso.value) void Nativa.exitApp();
    else if (atrasHoja()) return;
    else if (estado.pila.length) atras();
    else if (estado.pestana !== 'objetos') ir('objetos');
    else void Nativa.exitApp();
  });
  void Nativa.addListener('resume', () => { if (!aviso.value) void revisar(); });
  if (!aviso.value) void revisar();
});
function acepta() { estado.ajustes.legal = AVISO_LEGAL; dialogo.value?.close(); void revisar(); }
</script>

<template>
  <div class="app">
    <main v-if="ficha" ref="panel" class="vista ficha" tabindex="-1">
      <div class="tope"><button class="boton atras" @click="atras"><Icono n="atras" />{{ t('volver') }}</button></div>
      <component :is="FICHAS[ficha.tipo]" :key="ficha.tipo + ficha.id" v-bind="ficha.tipo === 'legal' ? { completo: true } : { id: ficha.id }" />
    </main>
    <main v-show="!ficha" ref="lienzo" class="vista"><h1 class="oculto">{{ t(PESTANAS.find(([p]) => p === estado.pestana)![1]) }}</h1><KeepAlive><component :is="VISTAS[estado.pestana]" /></KeepAlive></main>
    <nav class="barra"><button v-for="[p, k] in PESTANAS" :key="p" :aria-current="estado.pestana === p ? 'page' : undefined" @click="ir(p)"><Icono :n="p" />{{ t(k) }}</button></nav>
    <dialog ref="dialogo" aria-labelledby="legal-titulo" @cancel.prevent @close="aviso && dialogo?.showModal()"><Legal /><button class="boton fuerte ancho" @click="acepta">{{ t('entendido') }}</button></dialog>
  </div>
</template>
