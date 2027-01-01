<script setup lang="ts">
import Imagen from '../componentes/Imagen.vue';
import { computed } from 'vue';
import Faccion from '../componentes/Faccion.vue';
import FilaMision from '../componentes/FilaMision.vue';
import Icono from '../componentes/Icono.vue';
import Material from '../componentes/Material.vue';
import { abrir, alternar, construidas, estado, guia, hechas, marcaRuta } from '../estado.ts';
import { nota, objetivo, t } from '../i18n/index.ts';
import { caminoHasta, estadoMision } from '../logica/guia.ts';

const props = defineProps<{ id: string }>();
const m = computed(() => guia.value.misiones.get(props.id)!);
const e = computed(() => estadoMision(m.value, hechas.value, construidas.value));
const camino = computed(() => (e.value === 'bloqueada' ? caminoHasta(guia.value, props.id, hechas.value) : []));
const siguientes = computed(() => guia.value.siguientes.get(props.id) ?? []);
const seguida = computed(() => estado.progreso.seguidas.includes(props.id));
const ESTADO = { hecha: 'estHecha', disponible: 'estDisponible', bloqueada: 'estBloqueada' } as const;
</script>

<template>
  <p class="dato"><span class="estado" :class="e"><Icono v-if="e !== 'disponible'" :n="e === 'hecha' ? 'marca' : 'candado'" />{{ t(ESTADO[e]) }}</span><template v-if="m.repetible"> · {{ t('repetible') }}</template></p>
  <h1>{{ m.nombre }}</h1>
  <Imagen v-if="m.imagen" class="retrato ancha" :archivo="m.imagen" :ancho="480" />
  <dl class="datos">
    <div><dt>{{ t('faccion') }}</dt><dd><Faccion :f="m.faccion" aria-hidden="true" />{{ m.faccion }}</dd></div>
    <div v-if="m.contacto"><dt>{{ t('contacto') }}</dt><dd>{{ m.contacto }}</dd></div>
    <div><dt>{{ t('mapas') }}</dt><dd>{{ m.mapas.join(', ') || t('cualquiera') }}</dd></div>
  </dl>
  <div class="grupo">
    <button class="boton fuerte" @click="alternar('misiones', id)">{{ e === 'hecha' ? t('deshacer') : t('marcarHecha') }}</button>
    <button v-if="e !== 'hecha'" class="boton" @click="alternar('seguidas', id)">{{ seguida ? t('dejarSeguir') : t('seguir') }}</button>
    <button v-if="camino.length" class="boton" @click="marcaRuta(id)">{{ t('marcarTodo') }}</button>
  </div>

  <div v-if="m.condiciones" class="seccion"><h2>{{ t('condiciones') }}</h2><p v-for="x in new Set(m.condiciones.map(nota))" :key="x">{{ x }}</p></div>
  <div class="seccion">
    <h2>{{ t('objetivos') }}</h2>
    <ul class="objetivos">
      <li v-for="(o, i) in m.objetivos" :key="i">
        <p>{{ objetivo(o) }}</p>
        <p v-if="o.extraer || o.escuadron || !o.persiste" class="dato">{{ [!o.persiste && t('unaIncursion'), o.extraer && t('extraer'), o.escuadron && t('escuadron')].filter(Boolean).join(' · ') }}</p>
        <div v-if="o.objeto" class="chips"><Material :objeto="o.objeto" :cantidad="o.cantidad ?? 1" /></div>
      </li>
    </ul>
  </div>
  <div v-if="m.desbloquea" class="seccion"><h2>{{ t('desbloquea') }}</h2><p v-for="x in m.desbloquea" :key="x" class="clave"><b>{{ nota(x) }}</b></p></div>
  <div v-if="m.premios.length" class="seccion"><h2>{{ t('premios') }}</h2><div class="chips"><Material v-for="(p, i) in m.premios" :key="i" v-bind="p" /></div></div>

  <div v-if="camino.length" class="seccion"><h2>{{ t('camino') }}</h2><p class="dato">{{ t('caminoAviso', { n: camino.length }) }}</p><ol class="lista linea"><FilaMision v-for="x in camino" :key="x" :nombre="x" /></ol></div>
  <div v-if="m.previas.length" class="seccion"><h2>{{ t('anteriores') }}</h2><p v-if="m.previas.length > 1" class="dato">{{ t('unaBasta') }}</p><ul class="lista"><FilaMision v-for="x in m.previas" :key="x" :nombre="x" /></ul></div>
  <div v-if="siguientes.length" class="seccion"><h2>{{ t('siguientes') }}</h2><ul class="lista"><FilaMision v-for="x in siguientes" :key="x" :nombre="x" /></ul></div>
  <button class="boton ancho" @click="abrir('articulo', id)">{{ t('enWiki') }}</button>
</template>
