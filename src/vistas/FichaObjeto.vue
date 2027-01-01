<script setup lang="ts">
import Imagen from '../componentes/Imagen.vue';
import { computed } from 'vue';
import Contador from '../componentes/Contador.vue';
import Material from '../componentes/Material.vue';
import { abrir, alternar, consejos, construidas, estado, guia, hechas, ponCantidad } from '../estado.ts';
import { n, t, type Clave } from '../i18n/index.ts';
import { estadoMision, nuncaVender, type Uso } from '../logica/guia.ts';

const props = defineProps<{ id: string }>();
const o = computed(() => guia.value.objetos.get(props.id)!);
const c = computed(() => consejos.value.get(props.id)!);
const tengo = computed(() => estado.progreso.tengo[props.id] ?? 0);
const recetas = computed(() => guia.value.recetas.get(props.id) ?? []);
const gasta = computed(() => [...new Set((guia.value.ingrediente.get(props.id) ?? []).map((r) => r.producto))]);
const ventas = computed(() => guia.value.ventas.get(props.id) ?? []);
const premio = computed(() => guia.value.premio.get(props.id) ?? []);
const lugares = computed(() => guia.value.datos.lugares[props.id] ?? []);
const TIPO: Record<string, Clave> = { Unit: 'lugarUnit', Crate: 'lugarCrate', Gacha: 'lugarGacha', Ground: 'lugarGround' };

const sello = computed(() => (c.value.veredicto === 'vender' ? t('vende') : c.value.veredicto === 'fabricar' ? t('fabrica') : c.value.reservar ? t('guardaN', { n: n(c.value.reservar) }) : t('guarda')));
const motivo = computed(() => {
  const { veredicto, sobran, faltan, reservar } = c.value;
  if (nuncaVender(props.id)) return t(props.id === 'Water' ? 'mAgua' : 'mCodex');
  const extra = sobran && guia.value.ingrediente.has(props.id) ? ` ${t('mSobranIng', { n: n(sobran) })}` : sobran ? ` ${t('mSobran', { n: n(sobran), v: n(sobran * (o.value.valor ?? 0)) })}` : '';
  if (veredicto === 'vender') return t('mVender') + extra;
  if (veredicto === 'fabricar') return t('mFabricar');
  if (!tengo.value) return t('mApunta');
  return faltan ? t('mFaltan', { n: n(faltan) }) : extra.trim() || (reservar ? t('mJusto') : '');
});
const campo = (u: Uso) => (u.tipo === 'mision' ? 'misiones' : 'mejoras');
const abierta = (u: Uso) => u.tipo === 'mision' && estadoMision(guia.value.misiones.get(u.nombre)!, hechas.value, construidas.value) === 'disponible';
const datos = computed(() => [
  [t('valor'), o.value.valor === null ? '?' : `${n(o.value.valor)} CR`],
  [t('densidad'), o.value.valor !== null && o.value.volumen ? n(Math.round(o.value.valor / o.value.volumen)) : '?'],
  [t('peso'), o.value.peso === null ? '?' : `${n(o.value.peso)} kg`],
  [t('volumen'), n(o.value.volumen)],
  ...(o.value.talla ? [[t('talla'), o.value.talla]] : []),
  ...(o.value.pila && o.value.pila > 1 ? [[t('pila'), n(o.value.pila)]] : []),
]);
</script>

<template>
  <p class="dato">{{ o.categorias.join(' · ') }}</p>
  <h1>{{ o.nombre }}</h1>
  <div class="sello" :class="c.veredicto"><strong>{{ sello }}</strong><p>{{ motivo }}</p></div>
  <Imagen v-if="o.imagen" class="retrato" :archivo="o.imagen" :ancho="192" />

  <dl class="datos"><div v-for="[a, b] in datos" :key="a"><dt>{{ a }}</dt><dd>{{ b }}</dd></div></dl>
  <p v-if="o.efectos" class="dato">{{ o.efectos }}</p>

  <Contador :etiqueta="t('tengo')" :valor="tengo" @cambia="ponCantidad('tengo', id, $event)" />
  <Contador :etiqueta="t('reserva')" :valor="estado.progreso.reserva[id] ?? 0" @cambia="ponCantidad('reserva', id, $event)" />

  <div v-for="[titulo, usos, lista] in ([['loPiden', c.pendientes, false], ['entregado', c.hechos, true]] as [Clave, Uso[], boolean][])" v-show="usos.length" :key="titulo" class="seccion">
    <h2>{{ t(titulo) }}</h2>
    <ul class="lista">
      <li v-for="u in usos" :key="u.tipo + u.nombre" class="fila" :class="{ hecha: lista }">
        <label class="casilla"><input type="checkbox" :checked="lista" :aria-label="`${u.nombre}: ${t('hecha')}`" @change="alternar(campo(u), u.nombre)" /></label>
        <component :is="u.tipo === 'mision' ? 'button' : 'div'" class="cuerpo" @click="u.tipo === 'mision' && abrir('mision', u.nombre)">
          <b>{{ u.nombre }}</b>
          <span class="dato">{{ u.tipo === 'mejora' ? t('mejoraInnards') : t('encargo') }}<em v-if="abierta(u)"> · {{ t('yaDisponible') }}</em></span>
        </component>
        <span class="cantidad">{{ n(u.cantidad) }}</span>
      </li>
    </ul>
  </div>

  <div v-if="lugares.length" class="seccion">
    <h2>{{ t('dondeEsta') }}</h2><p class="dato">{{ t('lugarAviso') }}</p>
    <ul class="lista">
      <li v-for="([cont, tipo, p, m], i) in lugares" :key="i" class="fila">
        <div class="cuerpo"><b>{{ cont || (TIPO[tipo] ? t(TIPO[tipo]) : '—') }}</b><span class="dato"><template v-if="TIPO[tipo]">{{ t(TIPO[tipo]) }} · </template>{{ m.map((x) => guia.datos.mapas[x]).join(', ') || t('cualquierMapa') }}</span></div>
        <span v-if="p !== null" class="cantidad">{{ Math.min(p, 100) }}%</span>
      </li>
    </ul>
  </div>

  <div v-if="recetas.length" class="seccion">
    <h2>{{ t('comoFabricar') }}</h2>
    <div v-for="r in recetas" :key="r.id" class="receta">
      <p class="dato">{{ [`×${r.cantidad}`, r.previa && t('requiere', { n: r.previa }), r.agua && t('agua', { n: r.agua }), r.creditos && `${n(r.creditos)} CR`, r.tiempo].filter(Boolean).join(' · ') }}</p>
      <div class="chips"><Material v-for="x in r.componentes" :key="x.objeto" v-bind="x" /></div>
    </div>
  </div>
  <div v-if="gasta.length" class="seccion"><h2>{{ t('sirveFabricar') }}</h2><div class="chips"><button v-for="x in gasta" :key="x" class="ficha-material" :disabled="!guia.objetos.has(x)" @click="abrir('objeto', x)">{{ x }}</button></div></div>
  <div v-if="ventas.length" class="seccion"><h2>{{ t('quienVende') }}</h2><p v-for="(v, i) in ventas" :key="i">{{ v.vendedor }}<span class="dato"> · ×{{ v.cantidad }}<template v-if="v.nivel"> · {{ t('nivel', { n: v.nivel }) }}</template></span></p></div>
  <div v-if="premio.length" class="seccion"><h2>{{ t('loDan') }}</h2><div class="chips"><button v-for="x in premio" :key="x.mision" class="ficha-material" @click="abrir('mision', x.mision)"><b>{{ n(x.cantidad) }}</b> {{ x.mision }}</button></div></div>
  <button class="boton ancho" @click="abrir('articulo', id)">{{ t('enWiki') }}</button>
</template>
