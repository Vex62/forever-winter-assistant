<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import Icono from '../componentes/Icono.vue';
import { abrir, actualizar, alPrincipio, borrarProgreso, estado, exportar, fuera, guia, importar, marcaRuta, mensajeError, noticias, parchePendiente, restaurarDatos, version } from '../estado.ts';
import { fecha, IDIOMAS, t } from '../i18n/index.ts';
import { buscaPaginas, WIKI } from '../servicios/red.ts';

const CANALES: [string, string][] = [
  ['Discord', 'https://discord.gg/theforeverwinter'], ['Steam', 'https://store.steampowered.com/news/app/2828860'], ['Fun Dog Studios', 'https://www.fundogstudios.com/'],
  ['YouTube', 'https://www.youtube.com/@fundogstudios'], ['X', 'https://x.com/FDForeverWinter'],
];
const q = ref('');
const campo = ref<HTMLInputElement>();
const resultados = ref<string[] | null>(null);
const cargando = ref(false);
const error = ref('');
let turno = 0;
async function buscar() {
  const s = q.value.trim();
  const mio = ++turno;
  if (!s) { resultados.value = null; cargando.value = false; error.value = ''; return; }
  cargando.value = true; error.value = '';
  alPrincipio();
  campo.value?.blur(); // cierra el teclado, que taparía los resultados
  try { const r = await buscaPaginas(s); if (mio === turno) resultados.value = r; }
  catch (e) { if (mio === turno) { resultados.value = null; error.value = mensajeError(e); } }
  finally { if (mio === turno) cargando.value = false; }
}
watch(q, (v) => { if (!v.trim()) void buscar(); }); // al vaciarlo se van los resultados
const atiende = () => { if (estado.buscarWiki) { q.value = estado.buscarWiki; estado.buscarWiki = ''; void buscar(); } };
watch(() => estado.buscarWiki, atiende);
onMounted(atiende);

const aviso = ref('');
const texto = ref('');
const seguro = ref(false);
async function copiar() {
  try { await navigator.clipboard.writeText(exportar()); aviso.value = t('exportado'); }
  catch { texto.value = exportar(); aviso.value = t('noCopiado'); }
}
function restaurar() { const ok = importar(texto.value); aviso.value = t(ok ? 'importado' : 'importarMal'); if (ok) texto.value = ''; }
function borrar() {
  if (!seguro.value) { seguro.value = true; setTimeout(() => (seguro.value = false), 4000); return; }
  seguro.value = false; borrarProgreso(); aviso.value = t('borrado');
}
</script>

<template>
  <section>
    <header class="cabecera"><form role="search" @submit.prevent="buscar"><input ref="campo" v-model="q" class="buscador" type="search" enterkeyhint="search" autocomplete="off" :placeholder="t('buscaWiki')" :aria-label="t('wiki')" /></form></header>
    <p v-if="cargando" role="status" class="dato">{{ t('buscando') }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <ul v-if="resultados" class="lista"><li v-for="r in resultados" :key="r"><button class="fila" @click="abrir('articulo', r)"><b>{{ r }}</b></button></li><li v-if="!resultados.length" class="vacio">{{ t('sinWiki') }}</li></ul>

    <div class="seccion">
      <h2>{{ t('novedades') }}</h2><p class="dato">{{ t('novedadesAviso') }}</p>
      <p v-if="parchePendiente" class="aviso">{{ t('parcheNuevo') }}</p>
      <ul class="lista"><li v-for="x in noticias" :key="x.id"><button class="fila" @click="abrir('noticia', x.id)"><span class="cuerpo"><b>{{ x.titulo }}</b><span class="dato">{{ fecha(x.fecha) }}</span></span></button></li></ul>
      <p v-if="!noticias.length" class="vacio">{{ t('sinNoticias') }}</p>
    </div>

    <div class="seccion">
      <h2>{{ t('canales') }}</h2><p class="dato">{{ t('canalesAviso') }}</p>
      <div class="chips"><button v-for="[x, u] in [...CANALES, ['Wiki', WIKI]]" :key="x" class="ficha-material" @click="fuera(u)">{{ x }} <Icono n="fuera" /></button></div>
    </div>

    <div class="seccion">
      <h2>{{ t('datos') }}</h2>
      <p>{{ t('datosDel', { f: fecha(guia.datos.fecha) }) }}<template v-if="estado.incluidos"> ({{ t('incluidos') }})</template></p>
      <p v-if="version" class="dato">{{ t('ultimaVersion', { v: version }) }}</p>
      <p v-if="estado.sinc.mensaje" :class="estado.sinc.error ? 'error' : 'aviso'" role="status">{{ estado.sinc.mensaje }}</p>
      <div class="grupo">
        <button class="boton fuerte" :disabled="estado.sinc.activo" @click="actualizar()">{{ estado.sinc.activo ? t('actualizando', { n: estado.sinc.paso }) : t('actualizar') }}</button>
        <button v-if="!estado.incluidos" class="boton" :disabled="estado.sinc.activo" @click="restaurarDatos">{{ t('restaurar') }}</button>
      </div>
      <label class="opcion"><input v-model="estado.ajustes.auto" type="checkbox" /><span>{{ t('auto') }}<span class="dato">{{ t('autoAviso') }}</span></span></label>
      <label class="opcion"><input v-model="estado.ajustes.imagenes" type="checkbox" /><span>{{ t('imagenes') }}<span class="dato">{{ t('imagenesAviso') }}</span></span></label>
    </div>

    <div class="seccion">
      <h2>{{ t('ajustes') }}</h2>
      <div class="filtros" role="group" :aria-label="t('idioma')"><button v-for="[i, x] in IDIOMAS" :key="i" :lang="i" :aria-pressed="estado.ajustes.idioma === i" @click="estado.ajustes.idioma = i">{{ x }}</button></div>
      <button class="boton ancho" @click="marcaRuta('That Guy'); aviso = ''">{{ t('veterano') }}</button><p class="dato">{{ t('veteranoAviso') }}</p>
    </div>
    <div class="seccion">
      <h2>{{ t('copia') }}</h2>
      <p v-if="aviso" class="aviso" role="status">{{ aviso }}</p>
      <label class="dato" for="copia">{{ t('importarAviso') }}</label>
      <textarea id="copia" v-model="texto" rows="3" spellcheck="false" autocomplete="off" />
      <div class="grupo"><button class="boton" @click="copiar">{{ t('exportar') }}</button><button class="boton" :disabled="!texto.trim()" @click="restaurar">{{ t('importar') }}</button><button class="boton peligro" @click="borrar">{{ seguro ? t('borrarSeguro') : t('borrar') }}</button></div>
    </div>
    <div class="seccion pie"><button class="boton ancho" @click="abrir('legal')">{{ t('legal') }}</button><p class="dato">{{ t('appSub') }}</p></div>
  </section>
</template>
