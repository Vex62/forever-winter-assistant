/** Miniatura de un fichero de la wiki. Se calcula a partir del nombre: no hace falta consultar la API. */
export function urlImagen(archivo: string, ancho: number): string {
  const f = encodeURIComponent(archivo.replace(/ /g, '_')).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `https://theforeverwinter.wiki.gg/images/thumb/${f}/${ancho}px-${f}`;
}
