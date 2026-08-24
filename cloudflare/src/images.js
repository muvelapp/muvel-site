/**
 * Política de imágenes: qué url sirve cada imagen y con qué forma.
 *
 * Vive aparte porque la usan los dos extremos —`view/page.js` para escribir las
 * etiquetas y `worker.js` para servir la tarjeta— y ninguno de los dos es el
 * dueño natural de esta decisión.
 */

import { SITE } from './config.js';

/**
 * La tarjeta de previsualización. Un solo aspecto para todo Muvel.
 *
 * El desorden que esto resuelve, medido el 2026-08-24: las portadas van de 229 a
 * 3000 px de ancho, las fotos de autor de 300x300 a 796x1061, los avatares
 * subidos miden 800 y los de Google 96. Cada destino elige maquetado según el
 * ancho —umbral 300 en WhatsApp, 1200 en Threads, Telegram e Instagram— así que
 * el aspecto del enlace dependía de qué imagen tuviera cada recurso.
 *
 * Cuadrada y por debajo de 300 a propósito: cae del lado compacto en todos, la
 * cajita a la izquierda con el texto al lado, y muy por encima del mínimo de
 * 100x100 de WhatsApp.
 *
 * El fondo es la propia imagen, ampliada y desenfocada. Se probó antes con un
 * degradado de marca fijo y tenía dos defectos: competía con la portada, que ya
 * trae su propio color, y dejaba un borde duro alrededor de las portadas de
 * fondo blanco. Con la imagen de fondo cada tarjeta sale en los colores de su
 * libro y no hay dos que choquen.
 */
export const OG_CARD = {
  size: 256,
  margin: 24,
  blur: 40,
  format: 'jpeg',
};

/**
 * Opciones para componer la tarjeta a partir de [source].
 *
 * La misma imagen hace de fondo y de contenido: `cover` la amplía hasta llenar
 * el cuadrado —recortándola, que da igual porque va desenfocada— y el `draw` la
 * repite encima nítida. `contain` en el `draw` es lo que la respeta: la escala
 * hasta que cabe entera, sea vertical, cuadrada o apaisada, y sin `top` ni
 * `left` queda centrada.
 */
export function cardOptions(source) {
  const inner = OG_CARD.size - OG_CARD.margin * 2;
  return {
    width: OG_CARD.size,
    height: OG_CARD.size,
    fit: 'cover',
    blur: OG_CARD.blur,
    format: OG_CARD.format,
    draw: [{ url: source, width: inner, height: inner, fit: 'contain' }],
  };
}

/**
 * Bunny y Cloudflare son dos puertas al mismo bucket de R2: comprobado byte a
 * byte sobre 118 portadas y los avatares, MD5 idéntico. La API devuelve todavía
 * el dominio de Bunny.
 *
 * Servirlas por el nuestro no cambia lo que se ve, y sí que se puedan
 * transformar: las transformaciones de la zona sólo aceptan origen
 * `muvelapp.com` o `*.muvelapp.com` («This zone only»).
 */
const R2_HOSTS = {
  'muvel-covers.b-cdn.net': 'covers.muvelapp.com', // portadas
  'muvel-assets.b-cdn.net': 'assets.muvelapp.com', // autores y perfiles
};

/** Avatares de Google: `…=s96-c`, con el tamaño en el propio path. */
const GOOGLE_AVATAR = /^(https:\/\/lh\d+\.googleusercontent\.com\/[^=]+)=s\d+(?:-c)?$/;

/**
 * Ancho que le pedimos a Google para el avatar.
 *
 * La API lo da a 96, que es una miniatura borrosa en cuanto se amplía. 600 basta
 * para llenar los 630 de alto de la tarjeta, y evita traerse los 180 KB del 1200
 * para luego encajarlo en la misma caja.
 */
const AVATAR_SOURCE_SIZE = 600;

/** La misma imagen, servida por nuestro dominio cuando la conocemos. */
export function ownHost(image) {
  if (!image) return '';
  try {
    const url = new URL(image);
    const host = R2_HOSTS[url.hostname];
    if (!host) return image;
    url.hostname = host;
    return url.toString();
  } catch {
    return image; // no es una url absoluta: se deja como venga
  }
}

/**
 * La imagen de origen para componer la tarjeta: por nuestro dominio, y a un
 * tamaño que dé para llenarla.
 */
export function cardSource(image) {
  if (!image) return '';
  return GOOGLE_AVATAR.test(image)
    ? image.replace(GOOGLE_AVATAR, `$1=s${AVATAR_SOURCE_SIZE}-c`)
    : ownHost(image);
}

/**
 * La url que va en `og:image`.
 *
 * Apunta a nuestra propia ruta, no a `/cdn-cgi/image/…`, y es deliberado:
 * encender transformaciones abre las dos vías, pero cada combinación distinta de
 * parámetros cuenta como una transformación única del mes. Con la ruta, los
 * parámetros los fija el worker y nadie de fuera puede pedir otro tamaño, así
 * que el gasto queda en una por recurso por mucho que se comparta.
 */
export function ogImageUrl(kind, id) {
  return `${SITE}/og/${kind}/${id}`;
}
