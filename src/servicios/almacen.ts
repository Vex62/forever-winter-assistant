import { Preferences } from '@capacitor/preferences';

/** Ajustes y progreso: SharedPreferences en Android, localStorage en el navegador. */
export async function leer<T>(clave: string): Promise<T | null> {
  try {
    const { value } = await Preferences.get({ key: clave });
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}
export const guardar = (clave: string, valor: unknown) => Preferences.set({ key: clave, value: JSON.stringify(valor) }).catch(() => {});

// Datos descargados (cientos de KB): IndexedDB, que no los carga en memoria con los ajustes.
function almacen<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, mal) => {
    const a = indexedDB.open('guia', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('datos');
    a.onerror = () => mal(a.error);
    a.onsuccess = () => {
      const t = a.result.transaction('datos', modo);
      const r = f(t.objectStore('datos'));
      t.oncomplete = () => { a.result.close(); ok(r.result); };
      t.onerror = t.onabort = () => { a.result.close(); mal(t.error); };
    };
  });
}
export const leerDatos = <T>(clave: string) => almacen<T | undefined>('readonly', (s) => s.get(clave)).catch(() => undefined);
export const guardarDatos = (clave: string, v: unknown) => almacen('readwrite', (s) => s.put(v, clave));
export const borrarDatos = (clave: string) => almacen('readwrite', (s) => s.delete(clave)).catch(() => {});
