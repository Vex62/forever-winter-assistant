// Convierte las tablas Cargo de la wiki en la base de datos de la app. Sin DOM ni red: lo comparten
// scripts/datos.mjs (datos precargados) y la actualización desde el móvil (src/servicios/wiki.ts).
import type { BaseDatos, Cantidad, Faccion, Lugar, Mision, Objetivo, Objeto, Receta, TipoObjetivo, Venta } from '../tipos.ts';

export const ESQUEMA = 2;
export type Fila = Record<string, string>;
export type Crudo = Record<keyof typeof TABLAS, Fila[]> & { textos: Record<string, string> };

export const TABLAS = {
  Items: 'Name,Category,Weight,Volume,Size,XP,Value,Buffs,Debuffs,Stack,Image',
  Quests: 'Faction,Location,Replayable,Previous,Image',
  Quest_Related: 'Type,Object,Amount,Text,Persist,Squad,Extraction',
  CraftingRecipes: 'RecipeId,RecipeType,Product,ProductAmount,Prerequisite,MinimumWater,TimeUnit,TimeAmount',
  CraftingComponents: 'RecipeId,Item,Amount',
  Vendors: 'Item,Vendor,Quantity,Level',
  Locations: 'Object,Container,ContainerType,Maps,Chance',
} as const;

export class ErrorFormato extends Error {}

const ENTIDADES: Record<string, string> = { '&#39;': "'", '&#039;': "'", '&quot;': '"', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&#160;': ' ' };
export const sinEntidades = (s: string) => s.replace(/&(?:#0?39|#160|quot|amp|lt|gt|nbsp);/g, (e) => ENTIDADES[e] ?? e);

/** Wikitexto → texto plano. */
/** Tope de texto: las expresiones de abajo son cuadráticas y la wiki la edita cualquiera. */
const MAX_TEXTO = 2000;
export function plano(s: string): string {
  if (!/[&<'_[\]{}]|\s\s|[^\S ]/.test(s)) return s.slice(0, MAX_TEXTO).trim();
  return sinEntidades(s.slice(0, MAX_TEXTO))
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+ ([^\]]+)\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/<br\s*\/?>/gi, '; ')
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const clave = (s: string) => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9а-яё+]+/g, '');
const num = (s: string | undefined) => {
  if (s === undefined || s === null || s === '') return null;
  const n = Number(String(s).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};
const lista = (s: string | undefined) => (s ?? '').split(',').map((x) => plano(x)).filter(Boolean);

/** Cantidad escrita en el texto del objetivo: «Deliver 2 Screws», «Nuts (40)», «Basic Cigs: 20». */
export function cantidadTexto(t: string): number | null {
  const m = /\((\d+)\)\s*$/.exec(t) ?? /:\s*(\d+)\s*$/.exec(t) ?? /^(?:Collect|Deliver|Retrieve|Acquire|Bring|Find|Get|Obtain)\s+(\d+)\s/i.exec(t);
  return m ? Number(m[1]) : null;
}

// Sin prototipo: se consultan con texto de la wiki («constructor» no debe encontrar nada)
const tabla = <T>(o: Record<string, T>): Record<string, T> => Object.assign(Object.create(null), o);
const POR_CONTACTO = tabla<Faccion>({ lordoss: 'Euruska', kane: 'Eurasia', luca: 'Europa', 'doctor morrow': 'Europa' });
/** Nombre de fichero como lo guarda la wiki: espacios y primera letra mayúscula. */
function imagenDe(s?: string): { imagen?: string } {
  const f = plano(s ?? '').replace(/^File:/i, '').replace(/_/g, ' ').trim();
  return /^[^/\\<>#|[\]{}]{1,200}\.(png|jpe?g|webp|gif)$/i.test(f) ? { imagen: f[0].toUpperCase() + f.slice(1) } : {};
}

function faccionDe(s: string): { faccion: Faccion; contacto?: string } {
  const t = plano(s.replace(/\(technically[^)]*\)/i, ''));
  const contacto = /\(([^)]+)\)/.exec(t)?.[1]?.trim();
  const base = t.replace(/\(.*$/, '').trim();
  const destino = (/\[\[([^\]|]+)/.exec(s)?.[1] ?? base).trim();
  for (const f of ['Europa', 'Eurasia', 'Euruska', 'Scavengers'] as const)
    if (destino === f || base === f) return { faccion: f, contacto };
  if (/western embassy/i.test(base)) return { faccion: 'Europa', contacto };
  if (/eastern consulate/i.test(base)) return { faccion: 'Eurasia', contacto };
  if (/спецназ/i.test(base)) return { faccion: 'Euruska', contacto };
  const porContacto = POR_CONTACTO[base.toLowerCase()];
  return { faccion: porContacto ?? 'Scavengers', contacto: contacto ?? (base || undefined) };
}

const TIPOS = tabla<TipoObjetivo>({ Collect: 'recoger', Kill: 'matar', Survive: 'sobrevivir', Other: 'otro' });
const SECCION = (w: string, titulo: string) => new RegExp(`^==\\s*${titulo}\\s*==\\s*$([\\s\\S]*?)(?=^==[^=]|(?![\\s\\S]))`, 'im').exec(w)?.[1] ?? '';

/** Lo que la tabla no trae y la página sí: línea de misiones, desbloqueos y condiciones. */
export function notasMision(w: string): { ruta?: string; desbloquea: string[]; condiciones: string[] } {
  const ruta = /part of the\s{1,5}'''([^\n]{1,200}?)'''\s{1,5}quest\s?line/i.exec(w)?.[1]?.trim();
  const desbloquea: string[] = [];
  const condiciones: string[] = [];
  const corta = (s: string) => plano(s.replace(/^[*#:\s]+/, ''));
  for (const l of SECCION(w, 'Rewards').replace(/\{\{[\s\S]*?\}\}/g, (b) => (b.includes('\n') ? '' : b)).split('\n'))
    if (/^\s*\*/.test(l) && corta(l) && !/^none$/i.test(corta(l))) desbloquea.push(corta(l));
  const sinPlantillas = w.replace(/\{\{[\s\S]*?\}\}/g, (b) => (b.includes('\n') ? '' : b));
  for (const l of sinPlantillas.split('\n')) {
    const t = corta(l);
    if (t.length > 320 || desbloquea.includes(t)) continue;
    if (/^this quest (?:becomes available|unlocks) (?:after|when|once)|^you must .*(?:unlock|before)/i.test(t)) condiciones.push(t);
    else if (/^you will unlock|^the pilot will become available/i.test(t)) desbloquea.push(t);
  }
  return { ruta: ruta ? plano(ruta) : undefined, desbloquea, condiciones };
}

const MAX_LUGARES = 8;

export function normaliza(crudo: Crudo, fecha: string): BaseDatos {
  const minimos: [keyof typeof TABLAS, number][] = [['Items', 300], ['Quests', 100], ['Quest_Related', 400], ['CraftingRecipes', 50], ['CraftingComponents', 150]];
  for (const [t, n] of minimos)
    if ((crudo[t]?.length ?? 0) < n) throw new ErrorFormato(`${t}: ${crudo[t]?.length ?? 0} < ${n}`);

  // Objetos
  const objetos = new Map<string, Objeto>();
  const porClave = new Map<string, string>();
  for (const f of crudo.Items) {
    const nombre = plano(f.Name || f.Page);
    if (!nombre || objetos.has(nombre)) continue;
    const efectos = [f.Buffs, f.Debuffs].map((x) => plano(x ?? '')).filter(Boolean).join('; ');
    objetos.set(nombre, {
      nombre, categorias: lista(f.Category), valor: num(f.Value), peso: num(f.Weight), volumen: num(f.Volume),
      talla: f.Size ?? '', xp: num(f.XP), pila: num(f.Stack), ...(efectos && { efectos }), ...imagenDe(f.Image),
    });
    porClave.set(clave(nombre), nombre);
  }
  const resuelve = (s: string) => {
    const n = plano(s);
    return objetos.has(n) ? n : (porClave.get(clave(n)) ?? porClave.get(clave(`${n} Ammo`)) ?? n);
  };
  /** Objetos citados en recetas o misiones que no tienen ficha: se crean sin valor. */
  const asegura = (s: string) => {
    const n = resuelve(s);
    if (!objetos.has(n)) {
      objetos.set(n, { nombre: n, categorias: [], valor: null, peso: null, volumen: null, talla: '', xp: null, pila: null });
      porClave.set(clave(n), n);
    }
    return n;
  };

  // Misiones
  const titulos = new Map(crudo.Quests.map((q) => [clave(plano(q.Page)), plano(q.Page)]));
  const relacionados = new Map<string, Fila[]>();
  for (const f of crudo.Quest_Related) {
    const k = plano(f.Page);
    const l = relacionados.get(k);
    if (l) l.push(f);
    else relacionados.set(k, [f]);
  }
  const misiones = new Map<string, Mision>();
  for (const q of crudo.Quests) {
    const nombre = plano(q.Page);
    if (!nombre || misiones.has(nombre)) continue;
    const objetivos: Objetivo[] = [];
    const premios: Cantidad[] = [];
    for (const f of relacionados.get(nombre) ?? []) {
      const n = num(f.Amount);
      if (f.Type === 'Reward') {
        if (f.Object) premios.push({ objeto: resuelve(f.Object), cantidad: n ?? 1 });
        continue;
      }
      const tipo = TIPOS[f.Type] ?? 'otro';
      const texto = plano(f.Text);
      const o: Objetivo = { tipo, texto };
      if (f.Object && (tipo === 'recoger' || (tipo === 'otro' && objetos.has(resuelve(f.Object))))) {
        o.objeto = asegura(f.Object);
        // Si tabla y texto no coinciden, manda la mayor: es peor vender de más que guardar de más.
        o.cantidad = Math.max(1, n ?? 1, cantidadTexto(texto) ?? 0);
      }
      if (f.Persist === '1') o.persiste = true;
      if (f.Squad === '1') o.escuadron = true;
      if (f.Extraction === '1') o.extraer = true;
      objetivos.push(o);
    }
    const { faccion, contacto } = faccionDe(q.Faction ?? '');
    const notas = notasMision(crudo.textos[nombre] ?? '');
    const mapas = plano(q.Location ?? '').split(/\s*[,/]\s*/).filter((m) => m && !/^any$/i.test(m));
    misiones.set(nombre, {
      nombre, faccion, ...(contacto && { contacto }), ...imagenDe(q.Image),
      ruta: notas.ruta ?? nombre.replace(/\s*Pt\.? ?\d+$/, ''),
      mapas: [...new Set(mapas)],
      ...(q.Replayable === '1' && { repetible: true }),
      previas: [...new Set(lista(q.Previous).map((p) => titulos.get(clave(p))).filter((p): p is string => !!p && p !== nombre))],
      objetivos, premios,
      ...(notas.desbloquea.length && { desbloquea: notas.desbloquea }),
      ...(notas.condiciones.length && { condiciones: notas.condiciones }),
    });
  }

  // Una ruta necesita al menos dos misiones; el resto son encargos sueltos (ruta vacía)
  const tam = new Map<string, number>();
  for (const m of misiones.values()) tam.set(m.ruta, (tam.get(m.ruta) ?? 0) + 1);
  for (const m of misiones.values()) if (tam.get(m.ruta) === 1) m.ruta = '';

  // Recetas
  const componentes = new Map<string, Fila[]>();
  for (const c of crudo.CraftingComponents) {
    const k = plano(c.RecipeId);
    const l = componentes.get(k);
    if (l) l.push(c);
    else componentes.set(k, [c]);
  }
  const recetas = new Map<string, Receta>();
  const mejoras = new Map<string, string>();
  for (const r of crudo.CraftingRecipes) {
    const id = plano(r.RecipeId);
    if (!id || recetas.has(id)) continue;
    const mejora = r.RecipeType === 'Building';
    let creditos = 0;
    const comp: Cantidad[] = [];
    for (const c of componentes.get(id) ?? []) {
      if (c.Item === 'Credits') creditos += num(c.Amount) ?? 0;
      else comp.push({ objeto: asegura(c.Item), cantidad: Math.max(1, num(c.Amount) ?? 1) });
    }
    const crudoProducto = plano(r.Product || r.Page);
    // La wiki llama «+16 days» a las ampliaciones del depósito: sin contexto no se entiende
    const producto = mejora ? crudoProducto.replace(/^\+/, 'Water Tank +') : resuelve(crudoProducto);
    if (mejora) mejoras.set(clave(crudoProducto), producto);
    const tiempo = num(r.TimeAmount) ? `${num(r.TimeAmount)} ${plano(r.TimeUnit ?? '')}`.trim() : '';
    const previa = plano(r.Prerequisite ?? '');
    recetas.set(id, {
      id, tipo: mejora ? 'mejora' : 'fabricacion', ...(mejora && { zona: plano(r.Page) }),
      producto, cantidad: num(r.ProductAmount) ?? 1, ...(previa && !/^none$/i.test(previa) && { previa }),
      agua: num(r.MinimumWater) ?? 0, creditos, ...(tiempo && { tiempo }), componentes: comp,
    });
  }
  for (const r of recetas.values()) if (r.previa) r.previa = mejoras.get(clave(r.previa)) ?? r.previa;

  const ventas: Venta[] = (crudo.Vendors ?? [])
    .filter((v) => v.Item && v.Vendor)
    .map((v) => ({ objeto: resuelve(v.Item), vendedor: plano(v.Vendor), cantidad: num(v.Quantity) ?? 1, nivel: num(v.Level) ?? 0 }));

  // Dónde encontrarlo: una entrada por contenedor y probabilidad, las más probables primero
  const mapas: string[] = [];
  const indice = (m: string) => {
    const i = mapas.indexOf(m);
    return i >= 0 ? i : mapas.push(m) - 1;
  };
  const grupos = new Map<string, Map<string, { c: string; t: Lugar[1]; p: number | null; m: Set<number> }>>();
  for (const f of crudo.Locations ?? []) {
    const obj = resuelve(f.Object || f.Page);
    if (!objetos.has(obj)) continue;
    const c = plano(f.Container ?? '');
    const p = num(f.Chance);
    let g = grupos.get(obj);
    if (!g) grupos.set(obj, (g = new Map()));
    const k = `${c}|${p}`;
    let e = g.get(k);
    if (!e) g.set(k, (e = { c, t: (f.ContainerType ?? '') as Lugar[1], p, m: new Set() }));
    for (const m of lista(f.Maps)) e.m.add(indice(m));
  }
  const lugares: BaseDatos['lugares'] = {};
  for (const [obj, g] of grupos)
    lugares[obj] = [...g.values()].filter((e) => e.c || e.m.size).sort((a, b) => (b.p ?? 101) - (a.p ?? 101)).slice(0, MAX_LUGARES)
      .map((e) => [e.c, e.t, e.p, [...e.m].sort((a, b) => a - b)]);

  return {
    esquema: ESQUEMA, fecha, objetos: [...objetos.values()], misiones: [...misiones.values()],
    recetas: [...recetas.values()], ventas, mapas, lugares,
  };
}
