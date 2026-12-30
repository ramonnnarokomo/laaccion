/** Las encuestas en las que se ha votado desde este navegador (no lo que se votó). Solo sirve para enseñar el resultado. */
export const CLAVE_VOTOS = 'laaccion.votos';

export function leeVotos(): number[] {
  try {
    const raw = globalThis.localStorage?.getItem(CLAVE_VOTOS);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

export function recuerdaVoto(id: number): void {
  try {
    const list = [...new Set([...leeVotos(), id])].slice(-200);
    globalThis.localStorage?.setItem(CLAVE_VOTOS, JSON.stringify(list));
  } catch {
    // almacenamiento no disponible (modo privado, etc.): solo se pierde el recordatorio local
  }
}

export function olvidaVotos(): void {
  try {
    globalThis.localStorage?.removeItem(CLAVE_VOTOS);
  } catch {
    // nada que borrar
  }
}
