// Limpia el HTML de la wiki: el resultado solo lleva etiquetas de texto de esta lista y ningún atributo,
// salvo data-pagina en los enlaces internos. Es lo único de la app que se pinta con v-html.
const PERMITIDAS = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TH', 'TD', 'BR', 'DL', 'DT', 'DD', 'BLOCKQUOTE']);
const FUERA = 'script, style, noscript, iframe, template, .mw-editsection, .navbox, .toc, #toc, .reference, [style*="display:none"]';
const texto = (n: Node) => (n.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Ningún artículo real pasa de 12 niveles; miles de etiquetas sin cerrar bloquearían el analizador. */
function anidado(html: string): boolean {
  let n = 0;
  for (const m of html.matchAll(/<(\/?)(?!(?:br|hr|img|input|wbr|col|area|source|track|link|meta)\b)[a-z]/gi)) if ((n += m[1] ? -1 : 1) > 300) return true;
  return false;
}

export function limpiarArticulo(html: string): string {
  if (anidado(html)) return '';
  const origen = new DOMParser().parseFromString(html, 'text/html');
  origen.querySelectorAll(FUERA).forEach((e) => e.remove());
  const destino = document.implementation.createHTMLDocument('');
  const copiar = (de: Node, a: Node, nivel: number) => {
    if (nivel > 60) return;
    for (const n of de.childNodes) {
      if (n.nodeType === 3) a.appendChild(destino.createTextNode(n.textContent ?? ''));
      if (n.nodeType !== 1) continue;
      const el = n as Element;
      let pagina = el.tagName === 'A' && el.getAttribute('href')?.match(/^\/wiki\/([^#?]+)/)?.[1];
      if (pagina) try { pagina = decodeURIComponent(pagina); } catch { pagina = ''; }
      if (pagina && !/^(File|Special|Category|Template):/i.test(pagina) && texto(el)) {
        const e = destino.createElement('a');
        e.dataset.pagina = pagina.replace(/_/g, ' ');
        e.href = '#';
        e.textContent = texto(el);
        a.appendChild(e);
      } else if (PERMITIDAS.has(el.tagName)) {
        const e = destino.createElement(el.tagName);
        copiar(el, e, nivel + 1);
        if (el.tagName === 'BR' || texto(e)) a.appendChild(e);
      } else copiar(el, a, nivel + 1);
    }
  };
  copiar(origen.body, destino.body, 0);
  return destino.body.innerHTML;
}
