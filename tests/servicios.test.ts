import { describe, expect, it, vi } from 'vitest';
import noticias from '../src/datos/noticias.json';
import { descarga } from '../src/datos/descarga.ts';
import { leeNoticias, textoSteam, versionDe } from '../src/datos/noticias.ts';
import { limpiarArticulo } from '../src/servicios/articulo.ts';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { LEGAL } from '../src/i18n/legal.ts';

it('limpia el HTML de la wiki', () => {
  const h = limpiarArticulo(`<script>x()</script><p onclick="x()">Hola <a href="/wiki/Ashen_Mesa">Mesa</a> <a href="javascript:x()">mal</a><img src=x onerror=x()></p><div><b style="x">ok</b></div><svg><script>x()</script></svg><template><img src=x onerror=x()></template>`);
  expect(h).toBe('<p>Hola <a data-pagina="Ashen Mesa" href="#">Mesa</a> mal</p><b>ok</b>');
});
it('un nombre de página con comillas no sale del atributo', () => {
  const d = document.createElement('div');
  d.innerHTML = limpiarArticulo('<a href="/wiki/%22%3E%3Cimg%20src=x%20onerror=x()%3E">x</a>');
  expect(d.querySelector('img')).toBeNull();
});

describe('Steam', () => {
  it('BBCode a texto', () => expect(textoSteam('[h1]T[/h1][p]a &amp; b[/p][list][*][p]uno[/p][/*][*][p]dos[/p][/*][/list][img]x.png[/img]')).toBe('T\n\na & b\n• uno\n• dos'));
  it('lee el feed', () => {
    const [n] = leeNoticias({ appnews: { newsitems: [{ gid: '1', title: 'Hot-Fix 0.9.8.1 Release Notes', date: 1798502400, contents: 'x' }, { gid: 2 }] } });
    expect(n.url).toBe('https://store.steampowered.com/news/app/2828860/view/1');
    expect(versionDe(n)).toBe('0.9.8.1');
    expect(() => leeNoticias({})).toThrow();
  });
  it('las incluidas no llevan BBCode', () => { for (const n of noticias) expect(n.texto).not.toMatch(/\[\/?(p|b|h1|list|\*)\]/); });
});

describe('descarga', () => {
  it('pagina, limita la concurrencia y reúne los textos', async () => {
    let a = 0, max = 0;
    const pide = vi.fn(async (p: Record<string, string>) => {
      max = Math.max(max, ++a);
      await new Promise((r) => setTimeout(r, 1));
      a--;
      if (p.action === 'query') return { query: { pages: p.titles.split('|').map((title) => ({ title, revisions: [{ slots: { main: { content: `w ${title}` } } }] })) } };
      return { cargoquery: Array.from({ length: p.tables === 'Quests' ? 60 : p.offset === '0' ? 500 : 3 }, (_, i) => ({ title: { Page: `P${i}` } })) };
    });
    const c = await descarga(pide);
    expect(max).toBeLessThanOrEqual(3);
    expect(c.Items).toHaveLength(503);
    expect(c.textos.P59).toBe('w P59');
  });
  it('un error no deja colgada la cola', async () => { await expect(descarga(async () => { throw new Error('red'); })).rejects.toThrow('red'); });
  it('respuesta sin la forma esperada', async () => { await expect(descarga(async () => ({ error: {} }))).rejects.toThrow(); });
});

it('los dos idiomas usan los mismos huecos', () => {
  const huecos = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const k of Object.keys(en) as (keyof typeof en)[]) expect(huecos(es[k]), k).toBe(huecos(en[k]));
  expect(LEGAL.es.completo.length).toBe(LEGAL.en.completo.length);
});
