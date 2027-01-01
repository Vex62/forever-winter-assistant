import type { Idioma } from './index.ts';

/** Aviso breve (primer arranque) y texto completo. Mantener alineado con NOTICE.md. */
export const LEGAL: Record<Idioma, { titulo: string; breve: string[]; completo: [string, string][] }> = {
  en: {
    titulo: 'Made by fans, for fans',
    breve: [
      'This is an unofficial, non-profit fan project. It is not made, endorsed, sponsored or approved by Fun Dog Studios.',
      '“The Forever Winter” and everything related to it belong to Fun Dog Studios and their respective owners.',
      'The app is free: no ads, no purchases, no accounts and no tracking. The guide and the game images shown (© Fun Dog Studios) come from the community wiki, which may contain mistakes.',
    ],
    completo: [
      ['Unofficial fan project', 'This app is an independent companion guide made by fans for fans. It has no affiliation with Fun Dog Studios, Valve, Epic Games, Discord or wiki.gg, and none of them has endorsed, sponsored or approved it.'],
      ['Non-profit', 'The app is free of charge. It has no ads, purchases, subscriptions, donations or any other form of income.'],
      ['Trademarks and game content', '“The Forever Winter”, its characters, names, story and art are the property of Fun Dog Studios and their respective owners. Names are used only to identify the game and describe its content. Item and quest images are © Fun Dog Studios and/or its licensors: they are not covered by the wiki’s Creative Commons licence, are shown only to identify each item or quest, and are loaded from the wiki as you browse. The app itself does not contain game files, images, audio or logos: its own graphics are original. You can turn images off in Intel.'],
      ['Guide data', 'Item, quest and upgrade data come from The Forever Winter Wiki (theforeverwinter.wiki.gg), written by its contributors, under the Creative Commons Attribution-ShareAlike 4.0 licence (CC BY-SA 4.0: creativecommons.org/licenses/by-sa/4.0). The data has been selected, restructured and partly translated, and the resulting database is shared under that same licence.'],
      ['News', 'Announcements are the work of Fun Dog Studios, read from their public Steam feed and always linked to the original post.'],
      ['Privacy', 'Your progress stays on your device (and in your own Android backup, if you use it). The app collects nothing and has no analytics. It only connects to the wiki and to Steam, to download data: when you update, when you search or open a wiki page, when images are shown, and automatically from time to time (you can turn updates and images off in Intel). The wiki receives what you search and the pages and images you open; like any website, both can see your IP address and device language. Links to other sites open in your browser, under their own policies.'],
      ['No warranty', 'The guide is provided “as is”. It may be incomplete or outdated after a patch, and nobody is liable for losses inside or outside the game arising from its use.'],
      ['Rights holders', 'If you own any of this content and want something corrected or removed, contact the developer through the place where you got the app and it will be dealt with promptly.'],
      ['Open-source software', 'Built with Vue (MIT), Capacitor (MIT) and the Barlow Condensed typeface (SIL Open Font License 1.1).'],
    ],
  },
  es: {
    titulo: 'Hecha por fans, para fans',
    breve: [
      'Este es un proyecto de fans no oficial y sin ánimo de lucro. Fun Dog Studios no lo ha creado, respaldado, patrocinado ni aprobado.',
      '«The Forever Winter» y todo lo relacionado pertenecen a Fun Dog Studios y a sus respectivos titulares.',
      'La app es gratuita: sin anuncios, compras, cuentas ni rastreo. La guía y las imágenes del juego que se muestran (© Fun Dog Studios) proceden de la wiki de la comunidad, que puede contener errores.',
    ],
    completo: [
      ['Proyecto de fans no oficial', 'Esta app es una guía independiente hecha por fans para fans. No tiene relación con Fun Dog Studios, Valve, Epic Games, Discord ni wiki.gg, y ninguno de ellos la ha respaldado, patrocinado ni aprobado.'],
      ['Sin ánimo de lucro', 'La app es gratuita. No tiene anuncios, compras, suscripciones, donaciones ni ninguna otra forma de ingreso.'],
      ['Marcas y contenido del juego', '«The Forever Winter», sus personajes, nombres, historia y arte son propiedad de Fun Dog Studios y de sus respectivos titulares. Los nombres se usan solo para identificar el juego y describir su contenido. Las imágenes de objetos y misiones son © Fun Dog Studios y/o sus licenciantes: no están cubiertas por la licencia Creative Commons de la wiki, se muestran solo para identificar cada objeto o misión y se cargan de la wiki al navegar. La app en sí no contiene archivos, imágenes, audio ni logotipos del juego: sus gráficos propios son originales. Puedes desactivar las imágenes en Intel.'],
      ['Datos de la guía', 'Los datos de objetos, misiones y mejoras proceden de The Forever Winter Wiki (theforeverwinter.wiki.gg), escrita por sus colaboradores, con licencia Creative Commons Atribución-CompartirIgual 4.0 (CC BY-SA 4.0: creativecommons.org/licenses/by-sa/4.0). Se han seleccionado, reestructurado y traducido en parte, y la base de datos resultante se comparte con esa misma licencia.'],
      ['Noticias', 'Los anuncios son obra de Fun Dog Studios; se leen de su canal público de Steam y siempre enlazan a la publicación original.'],
      ['Privacidad', 'Tu progreso se queda en tu dispositivo (y en tu propia copia de seguridad de Android, si la usas). La app no recoge nada ni lleva analítica. Solo se conecta a la wiki y a Steam, para descargar datos: al actualizar, al buscar o abrir una página de la wiki, al mostrar imágenes y, de vez en cuando, de forma automática (las actualizaciones y las imágenes se pueden desactivar en Intel). La wiki recibe lo que buscas y las páginas e imágenes que abres; como cualquier web, ambas pueden ver tu dirección IP y el idioma del dispositivo. Los enlaces a otros sitios se abren en tu navegador, con sus propias políticas.'],
      ['Sin garantías', 'La guía se ofrece «tal cual». Puede estar incompleta o desactualizada tras un parche, y nadie responde de las pérdidas, dentro o fuera del juego, que se deriven de su uso.'],
      ['Titulares de derechos', 'Si eres titular de algún contenido y quieres que se corrija o se retire, contacta con quien desarrolla la app por el medio donde la conseguiste y se atenderá con prontitud.'],
      ['Software libre', 'Hecha con Vue (MIT), Capacitor (MIT) y la tipografía Barlow Condensed (SIL Open Font License 1.1).'],
    ],
  },
};
