<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { cierraHoja, abreHoja } from '../estado.ts';
import { t } from '../i18n/index.ts';
import Icono from './Icono.vue';

/** Desplegable propio: botón + hoja inferior con la lista. Sustituye a <select>, cuyo menú dibuja Android. */
const props = defineProps<{ etiqueta: string; opciones: [string, string][]; desactivado?: boolean }>();
const valor = defineModel<string>({ required: true });
const hoja = ref<HTMLDialogElement>();
const actual = computed(() => props.opciones.find(([v]) => v === valor.value)?.[1] ?? '');
const botones = () => [...(hoja.value?.querySelectorAll<HTMLElement>('[role=option]') ?? [])];
const abierta = ref(false);

async function abrir() {
  abierta.value = true;
  await nextTick();
  hoja.value?.showModal();
  abreHoja(() => hoja.value?.close());
  const b = botones().find((x) => x.getAttribute('aria-selected') === 'true') ?? botones()[0];
  b?.focus(); b?.scrollIntoView?.({ block: 'center' });
}
function elige(v: string) { valor.value = v; hoja.value?.close(); alCerrar(); }
function alCerrar() { abierta.value = false; cierraHoja(); }
function tecla(e: KeyboardEvent) {
  const l = botones(), i = l.indexOf(document.activeElement as HTMLElement);
  const j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
  if (j === undefined) {
    if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey) return;
    [...l.slice(i + 1), ...l.slice(0, i + 1)].find((x) => x.textContent!.trim().toLowerCase().startsWith(e.key.toLowerCase()))?.focus();
    return;
  }
  e.preventDefault();
  l[Math.max(0, Math.min(l.length - 1, j))]?.focus();
}
</script>

<template>
  <button type="button" class="selector" aria-haspopup="dialog" :aria-label="`${etiqueta}: ${actual}`" :disabled="desactivado" @click="abrir"><span class="rotulo">{{ etiqueta }}</span><span class="elegido">{{ actual }}</span><Icono n="abajo" /></button>
  <dialog v-if="abierta" ref="hoja" class="hoja" :aria-label="etiqueta" @close="alCerrar" @click.self="hoja?.close()">
    <div class="hoja-tope"><h2>{{ etiqueta }}</h2><button type="button" class="boton" @click="hoja?.close()">{{ t('cerrar') }}</button></div>
    <div role="listbox" :aria-label="etiqueta" class="opciones" @keydown="tecla">
      <button v-for="[v, x] in opciones" :key="v" type="button" role="option" :aria-selected="v === valor" :tabindex="v === valor ? 0 : -1" @click="elige(v)"><span>{{ x }}</span><Icono v-if="v === valor" n="marca" /></button>
    </div>
  </dialog>
</template>
