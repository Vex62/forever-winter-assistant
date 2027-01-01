<script setup lang="ts">
import { nextTick } from 'vue';
import { t } from '../i18n/index.ts';
const props = defineProps<{ etiqueta: string; valor: number }>();
const emit = defineEmits<{ cambia: [n: number] }>();
function lee(e: Event) {
  const i = e.target as HTMLInputElement;
  emit('cambia', Number(i.value));
  void nextTick(() => { i.value = String(props.valor); });
}
</script>

<template>
  <div class="contador">
    <span>{{ etiqueta }}</span>
    <button :aria-label="t('menos', { n: etiqueta })" :disabled="!valor" @click="emit('cambia', valor - 1)">−</button>
    <input type="number" inputmode="numeric" min="0" max="9999" :value="valor" :aria-label="etiqueta" @focus="($event.target as HTMLInputElement).select()" @change="lee" />
    <button :aria-label="t('mas', { n: etiqueta })" @click="emit('cambia', valor + 1)">+</button>
  </div>
</template>
