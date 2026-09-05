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

import { CACHE_VERSION, OG_DEFAULT, SITE } from './config.js';
import { OG_CARD, cardOptions, cardSource } from './images.js';
import { load } from './data.js';
import { present } from './present.js';
import { render } from './view/page.js';

const ROUTE = /^\/(books|authors|profile)\/([A-Za-z0-9_-]{1,32})\/?$/;
const OG_ROUTE = /^\/og\/(books|authors|profile)\/([A-Za-z0-9_-]{1,32})$/;

/**
 * La tarjeta de previsualización del recurso: su imagen encajada en 1200x630.
 *
 * Existe como ruta nuestra, y no como url `/cdn-cgi/image/…` escrita en la
 * etiqueta, porque los parámetros los fija este código. Cada combinación
 * distinta cuenta como una transformación única del mes; desde fuera sólo se ve
 * `/og/books/XXXX` y no hay dónde pedir otro tamaño, así que el gasto es una por
 * recurso por muchas veces que se comparta.
 *
 * Nunca falla hacia algo peor que antes: sin imagen sirve la tarjeta de marca, y
 * si la transformación no sale, la imagen cruda — que es lo que se servía ayer.
 */
async function ogCard(kind, id, env) {
  // La tarjeta sólo usa `model.image`: pedir la bibliografía del autor sería
  // una llamada entera a la superficie privada para tirarla.
  const model = present(kind, await load(kind, id, env, { books: false }));
  const source = cardSource(model.image);
  if (!source) return Response.redirect(OG_DEFAULT, 302);

  // La misma imagen dos veces: de fondo desenfocada y nítida encima. Si la
  // composición falla, la imagen cruda — lo que se servía antes de todo esto.
  const image = await fetch(source, { cf: { image: cardOptions(source) } });
  if (!image.ok) return Response.redirect(source, 302);

  return new Response(image.body, {
    headers: {
      'content-type': `image/${OG_CARD.format}`,
      // Larga a propósito: la clave de la transformación es la imagen de origen,
      // que no cambia, y cuanto menos se repita menos cuenta contra la cuota.
      'cache-control': 'public, max-age=86400, s-maxage=2592000',
      'x-muvel-card': 'composed',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Explícito aunque ROUTE no casaría: romper la verificación de deeplinks
    // falla en silencio.
    if (url.pathname.startsWith('/.well-known/')) return fetch(request);

    if (request.method === 'GET' || request.method === 'HEAD') {
      const card = OG_ROUTE.exec(url.pathname);
      if (card) return ogCard(card[1], card[2], env);
    }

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

    const data = await load(kind, id, env);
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
