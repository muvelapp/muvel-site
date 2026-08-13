/**
 * Landing de enlaces compartidos con Open Graph real para /books/:id,
 * /authors/:id y /profile/:id en www.muvelapp.com.
 *
 * Sólo la ven los visitantes SIN la app, más los crawlers de enlaces: iOS y
 * Android interceptan los enlaces verificados antes de tocar la red.
 *
 * Este fichero es la entrada: rutas, caché y cabeceras. Nada más.
 *   data.js    -> API          present.js -> modelo de vista
 *   applinks.js-> deeplinks    view/      -> diseño
 */

import { CACHE_VERSION, SITE } from './config.js';
import { load } from './data.js';
import { present } from './present.js';
import { render } from './view/page.js';

const ROUTE = /^\/(books|authors|profile)\/([A-Za-z0-9_-]{1,32})\/?$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Explícito aunque ROUTE no casaría: romper la verificación de deeplinks
    // falla en silencio.
    if (url.pathname.startsWith('/.well-known/')) return fetch(request);

    const match = ROUTE.exec(url.pathname);
    if (!match || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return fetch(request);
    }

    const [, kind, id] = match;

    // Clave propia para que las variantes ?utm_source= compartan entrada.
    // El HTML es el mismo para todas las plataformas — quien decide qué se ve
    // es el cliente — así que una sola entrada sirve a todo el mundo.
    // La versión invalida todo lo anterior al publicar (ver config.js).
    const cache = caches.default;
    const cacheKey = new Request(`${SITE}/__share/${CACHE_VERSION}/${kind}/${id}`);

    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const data = await load(kind, id);
    const html = render(kind, id, present(kind, data));

    const response = new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': data
          ? 'public, max-age=300, s-maxage=86400'
          : 'public, max-age=60',
        'x-muvel-share': data ? 'data' : 'fallback',
      },
    });

    if (data) ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  },
};

// En ejecución sólo se usa el export por defecto; estos permiten renderizar
// en local (ver build.mjs --preview).
export { load, present, render };
