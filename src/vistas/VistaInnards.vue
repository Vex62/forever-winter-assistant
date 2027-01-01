<script setup lang="ts">
import { computed, ref } from 'vue';
import Material from '../componentes/Material.vue';
import { abrir, alternar, construidas, estado, guia, hechas } from '../estado.ts';
import { n, t } from '../i18n/index.ts';
import { listaCompra, MISION_PREVIA } from '../logica/guia.ts';
import type { Receta } from '../tipos.ts';

const modo = ref<'mejoras' | 'falta'>('mejoras');
const zonas = computed(() => {
  const z = new Map<string, Receta[]>();
  for (const r of guia.value.mejoras.values()) z.set(r.zona ?? '', [...(z.get(r.zona ?? '') ?? []), r]);
  return [...z].sort((a, b) => Math.min(...a[1].map((r) => r.agua)) - Math.min(...b[1].map((r) => r.agua)));
});
const compra = computed(() => listaCompra(guia.value, construidas.value, estado.progreso.tengo));
const mision = (r: Receta) => { const m = MISION_PREVIA[r.producto]; return m && guia.value.misiones.has(m) && !hechas.value.has(m) ? m : ''; };
const bloqueada = (r: Receta) => !!mision(r) || (!!r.previa && guia.value.mejoras.has(r.previa) && !construidas.value.has(r.previa));
</script>

<template>
  <section>
    <header class="cabecera"><div class="filtros">
      <button :aria-pressed="modo === 'mejoras'" @click="modo = 'mejoras'">{{ t('verMejoras') }}</button>
      <button :aria-pressed="modo === 'falta'" @click="modo = 'falta'">{{ t('verFalta') }}</button>
    </div></header>

    <template v-if="modo === 'mejoras'">
      <p class="dato">{{ t('innardsAviso') }}</p>
      <div v-for="[z, l] in zonas" :key="z" class="seccion">
        <h2>{{ z }}</h2>
        <ul class="lista">
          <li v-for="r in l" :key="r.id" class="fila alta" :class="construidas.has(r.producto) ? 'hecha' : bloqueada(r) ? 'bloqueada' : 'disponible'">
            <label class="casilla"><input type="checkbox" :checked="construidas.has(r.producto)" :aria-label="t('construida', { n: r.producto })" @change="alternar('mejoras', r.producto)" /></label>
            <div class="cuerpo">
              <b>{{ r.producto }}</b>
              <template v-if="!construidas.has(r.producto)">
                <span class="dato">{{ [r.creditos ? `${n(r.creditos)} CR` : t('gratis'), r.agua && t('agua', { n: r.agua }), r.previa && t('requiere', { n: r.previa }), mision(r) && t('requiere', { n: mision(r) })].filter(Boolean).join(' · ') }}</span>
                <div class="chips"><Material v-for="c in r.componentes" :key="c.objeto" v-bind="c" /></div>
              </template>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <template v-else>
      <p v-if="!compra.objetos.length && !compra.creditos" class="vacio">{{ t('todoHecho') }}</p>
      <template v-else>
        <p class="aviso"><strong>{{ n(compra.creditos) }} CR</strong></p><p class="dato">{{ t('faltaAviso') }}</p>
        <ul class="lista"><li v-for="x in compra.objetos" :key="x.objeto"><button class="fila" @click="abrir('objeto', x.objeto)"><span class="cuerpo"><b>{{ x.objeto }}</b><progress :value="x.tengo" :max="x.total" :aria-label="x.objeto" /></span><span class="cuenta">{{ x.tengo }}/{{ x.total }}</span></button></li></ul>
      </template>
    </template>
  </section>
</template>
