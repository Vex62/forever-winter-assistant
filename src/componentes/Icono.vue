<script setup lang="ts">
// Iconos propios, dibujados para la app (no proceden del juego).
const TRAZOS = {
  objetos: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8M7.5 5.5l9 5',
  misiones: 'M5 3h11l3 3v15H5zM8 9h8M8 13h8M8 17h5',
  innards: 'M4 21V9l8-6 8 6v12M8 21v-7h8v7M12 7v3M8 17h8',
  intel: 'M12 13v8M9 21h6M12 10a1.5 1.5 0 100 3 1.5 1.5 0 000-3M7.8 15.7a6 6 0 010-8.4M16.2 7.3a6 6 0 010 8.4M4.9 18.5a10 10 0 010-14M19.1 4.5a10 10 0 010 14',
  abajo: 'M5 9l7 7 7-7', atras: 'M15 4l-8 8 8 8', marca: 'M5 12.5l4.5 4.5L19 7.5', candado: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', fuera: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M10 14.5v5',
} as const;
defineProps<{ n: keyof typeof TRAZOS }>();
</script>
<template>
  <svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path :d="TRAZOS[n]" /></svg>
</template>
