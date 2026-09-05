/** Constantes compartidas. Nada de lógica ni de HTML aquí. */

export const SITE = 'https://www.muvelapp.com';

/**
 * Todo el tráfico de previsualizaciones va a `batch`, la instancia para
 * procesos pesados, para no mezclarlo con el que atiende a la app.
 *
 * Dos superficies porque la privada no lo cubre todo: `PrivateCatalogController`
 * expone catálogo y autores, pero de perfiles no hay equivalente interno, así
 * que ésos siguen por la pública — del mismo host, que es lo que aísla a la API
 * principal. Si algún día aparece `/api/internal/profiles/{id}`, basta mover su
 * entrada en `RESOURCE` (data.js).
 */
export const PRIVATE_API = 'https://batch.muvelapp.com/api/internal';
export const PUBLIC_API = 'https://batch.muvelapp.com/api/v1';

export const APP_STORE_ID = '6760947543';
export const APP_STORE = `https://apps.apple.com/es/app/muvel/id${APP_STORE_ID}`;
export const ANDROID_PACKAGE = 'com.muvel.app';
export const PLAY_STORE = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

/** Declarado en las dos plataformas (AndroidManifest + CFBundleURLTypes). */
export const APP_SCHEME = 'muvelapp';

// JPEG de marca para cuando el recurso no tiene imagen propia.
// Nombre nuevo a propósito: WhatsApp y Facebook cachean la preview por url de
// imagen, así que reutilizar el anterior habría seguido enseñando la vieja.
export const OG_DEFAULT = `${SITE}/assets/og-card.jpg`;

export const API_TIMEOUT_MS = 3000;

/**
 * Versión de la clave de caché. Publicar un worker nuevo NO invalida
 * `caches.default`: sin esto, el edge sigue sirviendo el HTML anterior hasta
 * 24 h y no basta con purgar la url real, porque la clave es sintética.
 * Súbela siempre que cambie el HTML que se genera.
 */
export const CACHE_VERSION = 'v8';

/** Cuántos libros del autor se pintan en su landing. */
export const AUTHOR_BOOKS = 8;
