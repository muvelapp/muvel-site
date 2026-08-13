/**
 * Capa de datos: todo lo que habla con la API vive aquí.
 * Nunca lanza: si la API no responde, devuelve null y la landing cae a la card genérica.
 */

import { API, API_TIMEOUT_MS, AUTHOR_BOOKS } from './config.js';

const RESOURCE = { books: 'catalog', authors: 'authors', profile: 'profiles' };

async function getJson(path) {
  try {
    const res = await fetch(`${API}${path}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * @returns {Promise<{resource: object, books: object[]} | null>}
 *
 * Para autores se piden recurso y bibliografía en paralelo: en serie, dos
 * timeouts encadenados serían 3 s de espera para quien no tiene la app.
 */
export async function load(kind, id) {
  const key = encodeURIComponent(id);
  const wantsBooks = kind === 'authors';

  const [resource, page] = await Promise.all([
    getJson(`/${RESOURCE[kind]}/${key}`),
    wantsBooks ? getJson(`/catalog?authorId=${key}&limit=${AUTHOR_BOOKS}`) : null,
  ]);

  if (!resource) return null;
  return { resource, books: page?.data ?? [] };
}
