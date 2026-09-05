/**
 * Capa de datos: todo lo que habla con la API vive aquí.
 * Nunca lanza: si la API no responde, devuelve null y la landing cae a la card genérica.
 *
 * La clave sólo existe en el `env` de Cloudflare (`fetch(request, env, ctx)`),
 * así que hay que ir pasándola desde la entrada; no hay forma de leerla aquí.
 * Nunca en el código: `muvel-site` es un repositorio público.
 */

import { API_TIMEOUT_MS, AUTHOR_BOOKS, PRIVATE_API, PUBLIC_API } from './config.js';

const KEY_HEADER = 'X-Muvel-Key';

const RESOURCE = {
  books: { base: PRIVATE_API, path: 'catalog' },
  authors: { base: PRIVATE_API, path: 'authors' },
  profile: { base: PUBLIC_API, path: 'profiles' },
};

/**
 * La clave viaja sólo a la superficie privada. Mandarla también a la pública
 * daría atribución, pero el backend distingue por ella al llamante interno del
 * lector (`SecurityContextUtils.isAuthUser`), y no merece la pena arriesgar un
 * cambio de comportamiento en perfiles a cambio de una etiqueta.
 */
async function getJson(base, path, env) {
  const key = env?.MUVEL_API_KEY;
  const headers = { accept: 'application/json' };
  if (base === PRIVATE_API && key) headers[KEY_HEADER] = key;

  try {
    const res = await fetch(`${base}${path}`, {
      headers,
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!res.ok) {
      // Un fallo de credenciales degrada exactamente igual que una caída de la
      // API —tarjeta genérica— y sin esto los dos casos serían indistinguibles.
      if (res.status === 401 || res.status === 403) {
        console.warn(`[muvel] ${res.status} en ${base}${path}: revisa MUVEL_API_KEY`);
      }
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * @param {object} [env]              el `env` del worker; sin él no hay clave
 * @param {boolean} [options.books]   traer la bibliografía del autor
 * @returns {Promise<{resource: object, books: object[]} | null>}
 *
 * Para autores se piden recurso y bibliografía en paralelo: en serie serían dos
 * timeouts encadenados de espera para quien no tiene la app.
 */
export async function load(kind, id, env, { books = true } = {}) {
  const { base, path } = RESOURCE[kind];
  const key = encodeURIComponent(id);
  const wantsBooks = books && kind === 'authors';

  const [resource, page] = await Promise.all([
    getJson(base, `/${path}/${key}`, env),
    wantsBooks ? getJson(PRIVATE_API, `/catalog?authorId=${key}&limit=${AUTHOR_BOOKS}`, env) : null,
  ]);

  if (!resource) return null;
  return { resource, books: page?.data ?? [] };
}
