import { createApp } from 'vue';
import '@fontsource/barlow-condensed/latin-600.css';
import './estilos.css';
import App from './App.vue';
import { iniciar } from './estado.ts';

void iniciar().then(() => createApp(App).mount('#app'));
