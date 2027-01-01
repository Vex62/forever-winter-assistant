export type Faccion = 'Scavengers' | 'Europa' | 'Eurasia' | 'Euruska';
export type TipoObjetivo = 'recoger' | 'matar' | 'sobrevivir' | 'otro';

export interface Cantidad { objeto: string; cantidad: number }

export interface Objeto {
  nombre: string;
  categorias: string[];
  /** null = la wiki no tiene ficha del objeto (solo aparece en recetas o misiones). */
  valor: number | null;
  peso: number | null;
  volumen: number | null;
  talla: string;
  xp: number | null;
  pila: number | null;
  efectos?: string;
  /** Nombre del fichero en la wiki. */
  imagen?: string;
}

export interface Objetivo {
  tipo: TipoObjetivo;
  texto: string;
  objeto?: string;
  cantidad?: number;
  /** El progreso se conserva entre incursiones. */
  persiste?: boolean;
  escuadron?: boolean;
  extraer?: boolean;
}

export interface Mision {
  nombre: string;
  faccion: Faccion;
  contacto?: string;
  ruta: string;
  mapas: string[];
  repetible?: boolean;
  imagen?: string;
  /** Basta con completar UNA de ellas (así lo documenta la wiki). */
  previas: string[];
  objetivos: Objetivo[];
  premios: Cantidad[];
  /** Notas de la wiki: lo que desbloquea y condiciones especiales. */
  desbloquea?: string[];
  condiciones?: string[];
}

export interface Receta {
  id: string;
  tipo: 'mejora' | 'fabricacion';
  /** Zona del Innards (solo mejoras). */
  zona?: string;
  producto: string;
  cantidad: number;
  previa?: string;
  agua: number;
  creditos: number;
  tiempo?: string;
  componentes: Cantidad[];
}

export interface Venta { objeto: string; vendedor: string; cantidad: number; nivel: number }

/** Dónde aparece un objeto: [contenedor, tipo, probabilidad %, índices de BaseDatos.mapas]. */
export type Lugar = [string, 'Unit' | 'Crate' | 'Gacha' | 'Ground' | '', number | null, number[]];

export interface Noticia { id: string; titulo: string; fecha: string; url: string; texto: string }

export interface BaseDatos {
  esquema: number;
  /** ISO. Momento en que se leyó la wiki. */
  fecha: string;
  objetos: Objeto[];
  misiones: Mision[];
  recetas: Receta[];
  ventas: Venta[];
  mapas: string[];
  lugares: Record<string, Lugar[]>;
}

export interface Progreso {
  misiones: string[];
  mejoras: string[];
  seguidas: string[];
  tengo: Record<string, number>;
  reserva: Record<string, number>;
}
