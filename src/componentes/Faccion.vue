<script setup lang="ts">
import type { Faccion } from '../tipos.ts';
// Marcas geométricas propias: cada facción tiene una figura distinta (no son los emblemas del juego).
const FIGURAS: Record<Faccion, string> = {
  Scavengers: 'M10 1L3 11a7 7 0 0014 0z',
  Europa: 'M10 2l9 8v7l-9-8-9 8v-7z',
  Eurasia: 'M10 0l10 10-10 10L0 10zM10 6l-4 4 4 4 4-4z',
  Euruska: 'M2 2h4v16H2zM8 2h4v16H8zM14 2h4v16h-4z',
};
defineProps<{ f: Faccion }>();
</script>
<template>
  <svg class="faccion" :class="f" viewBox="0 0 20 20" role="img" :aria-label="f"><path fill-rule="evenodd" :d="FIGURAS[f]" /></svg>
</template>
