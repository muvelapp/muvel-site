/** Constantes compartidas. Nada de lógica ni de HTML aquí. */

export const SITE = 'https://www.muvelapp.com';
export const API = 'https://api.muvelapp.com/api/v1';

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
