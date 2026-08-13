/**
 * Enlaces que saltan a la app.
 *
 * La regla del mismo dominio de Apple manda aquí: un Universal Link pinchado
 * desde una página del propio dominio SIEMPRE abre en Safari. Por eso cada
 * plataforma usa un mecanismo distinto y ninguno es un `<a href="https://...">`:
 *
 *   iOS      -> Smart App Banner (lo único sancionado por Apple) y, sólo cuando
 *               sabemos que el visitante ya pasó por la tienda, esquema propio.
 *   Android  -> intent:// con browser_fallback_url; si no hay app, el navegador
 *               va al fallback en silencio, sin pantalla de error.
 *   Escritorio -> navegación https normal.
 *
 * Las dos primeras las decide el cliente en el click (view/client.js): el HTML
 * sigue siendo el mismo para todos y por tanto cacheable en el edge.
 */

import { APP_SCHEME, APP_STORE_ID, SITE } from './config.js';

/** Ruta canónica del recurso, la misma que reclaman el AASA y el assetlinks. */
export function path(kind, id) {
  return `/${kind}/${id}`;
}

export function canonical(kind, id) {
  return `${SITE}${path(kind, id)}`;
}

/**
 * Etiqueta del Smart App Banner. Apple alterna sola entre VER y ABRIR, así que
 * es también la vía de "se la instala y vuelve" en iOS, sin una línea de JS.
 */
export function smartBannerMeta(kind, id) {
  return `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${canonical(kind, id)}">`;
}

export function schemeUrl(kind, id) {
  return `${APP_SCHEME}://www.muvelapp.com${path(kind, id)}`;
}
