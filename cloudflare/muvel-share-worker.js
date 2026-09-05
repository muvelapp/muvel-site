// GENERADO POR build.mjs — NO EDITAR A MANO.
// El código real vive en cloudflare/src/. Para cambiar el diseño:
// src/view/theme.js (colores y CSS) y src/view/page.js (HTML).
// Regenerar con:  node cloudflare/build.mjs

// ── src/config.js ─────────────────────────────────────────────────

/** Constantes compartidas. Nada de lógica ni de HTML aquí. */

const SITE = 'https://www.muvelapp.com';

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
const PRIVATE_API = 'https://batch.muvelapp.com/api/internal';
const PUBLIC_API = 'https://batch.muvelapp.com/api/v1';

const APP_STORE_ID = '6760947543';
const APP_STORE = `https://apps.apple.com/es/app/muvel/id${APP_STORE_ID}`;
const ANDROID_PACKAGE = 'com.muvel.app';
const PLAY_STORE = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

/** Declarado en las dos plataformas (AndroidManifest + CFBundleURLTypes). */
const APP_SCHEME = 'muvelapp';

// JPEG de marca para cuando el recurso no tiene imagen propia.
// Nombre nuevo a propósito: WhatsApp y Facebook cachean la preview por url de
// imagen, así que reutilizar el anterior habría seguido enseñando la vieja.
const OG_DEFAULT = `${SITE}/assets/og-card.jpg`;

const API_TIMEOUT_MS = 3000;

/**
 * Versión de la clave de caché. Publicar un worker nuevo NO invalida
 * `caches.default`: sin esto, el edge sigue sirviendo el HTML anterior hasta
 * 24 h y no basta con purgar la url real, porque la clave es sintética.
 * Súbela siempre que cambie el HTML que se genera.
 */
const CACHE_VERSION = 'v8';

/** Cuántos libros del autor se pintan en su landing. */
const AUTHOR_BOOKS = 8;

// ── src/images.js ─────────────────────────────────────────────────

/**
 * Política de imágenes: qué url sirve cada imagen y con qué forma.
 *
 * Vive aparte porque la usan los dos extremos —`view/page.js` para escribir las
 * etiquetas y `worker.js` para servir la tarjeta— y ninguno de los dos es el
 * dueño natural de esta decisión.
 */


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
const OG_CARD = {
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
function cardOptions(source) {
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
function ownHost(image) {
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
function cardSource(image) {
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
function ogImageUrl(kind, id) {
  return `${SITE}/og/${kind}/${id}`;
}

// ── src/applinks.js ───────────────────────────────────────────────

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


/** Ruta canónica del recurso, la misma que reclaman el AASA y el assetlinks. */
function path(kind, id) {
  return `/${kind}/${id}`;
}

function canonical(kind, id) {
  return `${SITE}${path(kind, id)}`;
}

/**
 * Etiqueta del Smart App Banner. Apple alterna sola entre VER y ABRIR, así que
 * es también la vía de "se la instala y vuelve" en iOS, sin una línea de JS.
 */
function smartBannerMeta(kind, id) {
  return `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${canonical(kind, id)}">`;
}

function schemeUrl(kind, id) {
  return `${APP_SCHEME}://www.muvelapp.com${path(kind, id)}`;
}

// ── src/data.js ───────────────────────────────────────────────────

/**
 * Capa de datos: todo lo que habla con la API vive aquí.
 * Nunca lanza: si la API no responde, devuelve null y la landing cae a la card genérica.
 *
 * La clave sólo existe en el `env` de Cloudflare (`fetch(request, env, ctx)`),
 * así que hay que ir pasándola desde la entrada; no hay forma de leerla aquí.
 * Nunca en el código: `muvel-site` es un repositorio público.
 */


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
async function load(kind, id, env, { books = true } = {}) {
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

// ── src/present.js ────────────────────────────────────────────────

/**
 * API -> modelo de vista. Función pura: ni fetch ni HTML.
 * Es el contrato entre la lógica y la plantilla; si cambia la API, sólo cambia
 * este fichero. La vista consume estos campos y nada más.
 *
 * @typedef {object} ViewModel
 * @property {string}  heading    título principal
 * @property {string}  sub        línea de acento bajo el título (saga)
 * @property {?object} person     persona enlazable bajo el título: { id, name }
 * @property {?object} rating     nota en píldora: { score, count }, o null
 * @property {Array}   stats      píldora de cifras: [{ value, label }]
 * @property {string}  body       párrafo descriptivo
 * @property {string}  image      portada o foto; cadena vacía si no hay
 * @property {string}  initials   iniciales para el avatar cuando no hay imagen
 * @property {boolean} round      la imagen es una persona (círculo) o una portada
 * @property {string}  booksLabel encabezado de la tira de portadas
 * @property {string}  booksCount recuento entre paréntesis, o cadena vacía
 * @property {Array}   books      [{ id, title, cover }]
 * @property {string}  ogTitle    título para las tarjetas de las redes
 * @property {boolean} index      indexable por buscadores
 * @property {boolean} linkable   el recurso existe: sólo entonces se enlaza a la app
 */

const GENERIC = {
  heading: 'Muvel',
  sub: '',
  person: null,
  rating: null,
  stats: [],
  // Una misma página genérica bajo N urls parecería contenido duplicado.
  body: 'Tu biblioteca, tus lecturas y las reseñas de una comunidad que lee de verdad. Descarga Muvel y descúbrelo.',
  image: '',
  initials: '',
  round: false,
  booksLabel: '',
  booksCount: '',
  books: [],
  ogTitle: 'Muvel — tu vida lectora, en una app',
  index: false,
  linkable: false,
};

function present(kind, loaded) {
  if (!loaded) return GENERIC;

  const data = loaded.resource;
  const stats = data.stats || {};

  if (kind === 'books') {
    return {
      ...GENERIC,
      heading: data.title,
      sub: series(data),
      // El autor va aparte porque es un enlace: cierra el grafo libro -> autor.
      person: data.author && data.author_id ? { id: data.author_id, name: data.author } : null,
      rating: formatRating(stats),
      body:
        excerpt(data.edition?.description) ||
        'Descubre este libro en Muvel: valoraciones, reseñas y lecturas de la comunidad.',
      image: data.cover,
      ogTitle: `${data.title}${data.author ? ` — ${data.author}` : ''}`,
      index: true,
      linkable: true,
    };
  }

  if (kind === 'authors') {
    return {
      ...GENERIC,
      heading: data.name,
      stats: counters([
        [stats.readers, 'Lectura', 'Lecturas'],
        [stats.followers, 'Seguidor', 'Seguidores'],
      ]),
      body: `Explora la obra de ${data.name} en Muvel: sus libros, las valoraciones de la comunidad y las reseñas de otros lectores.`,
      // La API pública de autores no siempre expone foto: avatar de iniciales.
      image: data.image || '',
      initials: initials(data.name),
      round: true,
      booksLabel: 'Bibliografía',
      booksCount: data.total_books ? `(${format(data.total_books)})` : '',
      books: (loaded.books || []).map(toCover),
      ogTitle: data.name,
      index: true,
      linkable: true,
    };
  }

  if (kind === 'profile') {
    return {
      ...GENERIC,
      heading: data.username,
      stats: counters([
        [stats.read, 'Lectura', 'Lecturas'],
        [stats.followers, 'Seguidor', 'Seguidores'],
      ]),
      body: `Descubre lo que lee ${data.username} en Muvel: su biblioteca, sus valoraciones y sus reseñas.`,
      image: data.image || '',
      initials: initials(data.username),
      round: true,
      ogTitle: `${data.username} en Muvel`,
      index: false, // los perfiles son personas, nunca se indexan
      linkable: true,
    };
  }

  return GENERIC;
}

/** Descarta los contadores vacíos: una píldora con "0 Seguidores" resta. */
function counters(entries) {
  return entries
    .filter(([value]) => Number(value) > 0)
    .map(([value, one, many]) => ({ value: format(value), label: plural(value, one, many) }));
}

/** "La ciudad de los vientos #6" — el número sólo si la API lo trae. */
function series(data) {
  if (!data.series) return '';
  return data.series_order ? `${data.series} #${data.series_order}` : data.series;
}

function toCover(book) {
  return { id: book.id, title: book.title, cover: book.cover || '' };
}

function formatRating(stats) {
  if (!stats.ratings_avg || !stats.ratings) return null;
  const avg = Number(stats.ratings_avg).toFixed(2).replace('.', ',');
  return { score: `★ ${avg}`, count: `(${format(stats.ratings)})` };
}

// Primera palabra y segunda, no la ultima: en espanol la segunda ya es el primer apellido, y tomar la ultima
// arrastra el segundo apellido o lo que venga pegado detras ("Marcia Barnwell QA" daba MQ, ahora MB). Con dos
// palabras ambas reglas coinciden. Debe seguir siendo identica a AvatarGenerator.initials en muvel-api.
function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return (words[0][0] + (words.length > 1 ? words[1][0] : '')).toUpperCase();
}

function format(n) {
  return Number(n).toLocaleString('es-ES');
}

function plural(n, one, many) {
  return Number(n) === 1 ? one : many;
}

function excerpt(text, max = 200) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  const cut = clean.lastIndexOf(' ', max);
  return `${clean.slice(0, cut > 0 ? cut : max).trimEnd()}…`;
}

// ── src/view/theme.js ─────────────────────────────────────────────

/**
 * DISEÑO — este fichero y `page.js` son los únicos que hay que tocar para
 * cambiar el aspecto de la landing. Ninguna decisión de negocio vive aquí.
 *
 * Sigue los apuntes de diseño de Yure sobre las pantallas de la app: fondo gris
 * claro con la tarjeta en blanco, logo arriba a la izquierda, líneas de acento
 * en morado bajo el título, cifras en píldora y la bibliografía como tira
 * horizontal de portadas.
 */

const THEME = `
:root {
  --ink: #1c1230;
  --muted: #6b5f80;
  --soft: #8b7fa3;
  --line: #ebe7f2;
  --surface: #fff;
  --page: #f4f4f7;
  --accent: #7945ff;
  --pill: #f4f2f9;
  --gradient: linear-gradient(110deg, #6f67f4 0%, #8d5bef 42%, #d14cab 100%);
  --store: #0b0313;
  --radius-card: 26px;
  --radius: 14px;
  color-scheme: light;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 28px 20px 32px;
  background: var(--page);
  color: var(--ink);
  font-family: Montserrat, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
}

a { color: inherit; }

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 4px;
}

.wrap { width: 100%; max-width: 460px; }

/* El logo va arriba a la izquierda, alineado con el borde de la tarjeta. */
.brand { display: inline-block; margin: 0 0 16px 4px; }
.brand img { width: 128px; height: auto; display: block; }

.card {
  background: var(--surface);
  border-radius: var(--radius-card);
  box-shadow: 0 10px 34px rgba(28, 18, 48, .07);
  padding: 30px 26px 28px;
  text-align: center;
}

/* ---------- cabecera del recurso ---------- */

.figure { margin-bottom: 20px; }

.cover {
  width: 168px;
  height: auto;
  border-radius: 12px;
  box-shadow: 0 14px 32px rgba(28, 18, 48, .26);
}

/* Autores y lectores son personas: círculo, no portada. */
.avatar {
  width: 148px;
  height: 148px;
  border-radius: 50%;
  object-fit: cover;
  display: inline-block;
}

.avatar-initials {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--gradient);
  color: #fff;
  font-size: 50px;
  font-weight: 600;
  letter-spacing: .02em;
}

h1 { font-size: 27px; font-weight: 600; line-height: 1.22; margin: 0 0 10px; letter-spacing: -.01em; }
h1 a { text-decoration: none; }
h1 a:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }

/* Saga y autor: las dos líneas de acento bajo el título. */
.accent { font-size: 15.5px; font-weight: 600; color: var(--accent); margin: 0 0 4px; }
.accent a { text-decoration: none; }
.accent a:hover { text-decoration: underline; text-underline-offset: 3px; }

/* ---------- píldoras ---------- */

.rating {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  margin: 14px 0 0;
  padding: 11px 22px;
  border-radius: 999px;
  background: var(--pill);
  font-size: 18px;
  font-weight: 600;
}

.rating .count { font-size: 15px; font-weight: 600; color: var(--soft); }

/*
 * Borde en degradado: dos fondos, uno hasta el padding y otro hasta el borde.
 * Es la única forma de que un border-radius lleve degradado sin pseudoelemento.
 */
.stats {
  display: flex;
  align-items: center;
  margin-top: 18px;
  border: 2px solid transparent;
  border-radius: 999px;
  background:
    linear-gradient(var(--surface), var(--surface)) padding-box,
    var(--gradient) border-box;
}

.stat { flex: 1; padding: 12px 8px; }
.stat + .stat { border-left: 1px solid var(--line); }
.stat b { font-size: 19px; font-weight: 600; }
.stat span { font-size: 14.5px; font-weight: 600; color: var(--muted); margin-left: 5px; }

.body { font-size: 14.5px; line-height: 1.6; color: #4a4058; margin: 20px 0 0; }
.body.ruled { border-top: 1px solid var(--line); padding-top: 20px; }

/* ---------- tira de portadas ---------- */

.books { margin-top: 24px; text-align: left; }

.books-title { font-size: 16px; font-weight: 600; margin: 0 0 12px; }
.books-title span { color: var(--soft); font-weight: 600; }

/* Sangrado hasta el borde de la tarjeta: la tira se ve cortada a la derecha,
   que es lo que insinúa que hay más y se puede arrastrar. */
.strip {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  scrollbar-width: none;
  margin: 0 -26px;
  padding: 4px 26px 6px;
  scroll-snap-type: x proximity;
  /* Sin esto el snap alinea la primera portada al borde del contenedor
     ignorando su padding, y el navegador se come el margen izquierdo. */
  scroll-padding-left: 26px;
}

.strip::-webkit-scrollbar { display: none; }

.strip a { flex: none; scroll-snap-align: start; }

.strip img {
  display: block;
  width: 96px;
  height: 144px;
  object-fit: cover;
  border-radius: 8px;
  background: var(--pill);
  box-shadow: 0 8px 18px rgba(28, 18, 48, .2);
}

/* ---------- acciones ---------- */

.actions { margin-top: 26px; padding-top: 24px; border-top: 1px solid var(--line); }

.cta {
  display: none;
  padding: 15px 20px;
  border-radius: var(--radius);
  background-image: var(--gradient);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  margin-bottom: 14px;
}

.hint { font-size: 15px; font-weight: 600; margin: 0 0 14px; }

.stores { display: flex; flex-direction: column; gap: 10px; align-items: stretch; }

.store-button {
  display: flex;
  align-items: center;
  gap: 13px;
  min-height: 54px;
  /* El padding baja a 8 para que el contenido quepa y mande el min-height:
     con 12 el texto sumaba 58 px y el botón crecía por encima de los 54. */
  padding: 8px 20px;
  border-radius: 15px;
  background: var(--store);
  color: #fff;
  text-decoration: none;
  text-align: left;
}

.store-button svg { width: 29px; height: 29px; flex: none; }
.store-button-kicker { display: block; font-size: 12px; font-weight: 500; color: #ffffffd9; }
.store-button-title { display: block; font-size: 18px; font-weight: 600; line-height: 20px; }

/* Sin JS se ven las dos tiendas, que es el fallback correcto. */
html[data-os="ios"] .store-android,
html[data-os="android"] .store-ios { display: none; }

/* Android siempre puede intentar la app: intent:// nunca da error. */
html[data-os="android"] .cta-android { display: block; }
/* iOS sólo cuando ya sabemos que pasó por la tienda; si no, manda el Smart App Banner. */
html[data-os="ios"][data-armed="1"] .cta-ios { display: block; }

footer { margin-top: 22px; font-size: 13px; color: var(--muted); text-align: center; }
footer a { text-decoration: none; font-weight: 600; margin: 0 8px; }
footer a:hover { color: var(--ink); }
`;

// ── src/view/client.js ────────────────────────────────────────────

/**
 * Script de cliente. La detección de plataforma se hace aquí, en el navegador,
 * a propósito: así el HTML es idéntico para todos y sigue siendo cacheable en
 * el edge. Se inyecta tal cual, sin interpolar nada — la configuración llega
 * por `window.__MUVEL__` (ver `page.js`).
 *
 * Qué hace, en orden:
 *   1. marca `data-os` en <html> para que el CSS enseñe la tienda correcta;
 *   2. recuerda si el visitante pasó por una tienda (localStorage) y marca
 *      `data-armed`, que es lo que habilita el intento de apertura en iOS;
 *   3. intercepta los clicks en enlaces con `data-app-path` y salta a la app
 *      por la vía que corresponda a cada plataforma.
 */

const CLIENT = `
(function () {
  var CFG = window.__MUVEL__ || {};
  var root = document.documentElement;
  var KEY = 'muvel.store-visit';

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) ||
              (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPad moderno
  var os = isIOS ? 'ios' : /Android/.test(ua) ? 'android' : 'other';
  root.setAttribute('data-os', os);

  // "Armado" = ya pasó por la tienda alguna vez, o vuelve con ?app=1.
  // Es lo más cerca que se puede estar de saber que tiene la app instalada:
  // el navegador no lo puede consultar.
  var armed = false;
  try {
    if (/[?&]app=1/.test(location.search)) localStorage.setItem(KEY, '1');
    armed = localStorage.getItem(KEY) === '1';
  } catch (e) {}
  if (armed) root.setAttribute('data-armed', '1');

  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target : null;
    if (!el) return;

    // Quien pincha una tienda acaba instalando: a partir de aquí, armado.
    if (el.closest('[data-store]')) {
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
    }

    var link = el.closest('[data-app-path]');
    if (!link) return;

    var appPath = link.getAttribute('data-app-path');
    // Adónde ir si la app no está. 'store' es un centinela: la tienda que
    // toque, que sólo se sabe en cliente. Por defecto, el propio href.
    var fallback = link.getAttribute('data-fallback');
    if (fallback === 'store') fallback = os === 'ios' ? CFG.appStore : CFG.playStore;
    if (!fallback) fallback = link.href;

    if (os === 'android') {
      // Si no hay app, Chrome navega al fallback sin enseñar ningún error.
      ev.preventDefault();
      location.href = 'intent://www.muvelapp.com' + appPath +
        '#Intent;scheme=https;package=' + CFG.androidPackage +
        ';S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end';
      return;
    }

    if (os === 'ios' && armed) {
      // El esquema propio es la única vía que se salta la regla del mismo
      // dominio, pero enseña un error a quien no tenga la app: sólo se usa
      // cuando el visitante ya declaró tenerla.
      ev.preventDefault();
      var timer = setTimeout(function () { location.href = fallback; }, 1200);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) clearTimeout(timer); // la app tomó el control
      }, { once: true });
      location.href = CFG.scheme + '://www.muvelapp.com' + appPath;
      return;
    }

    // Escritorio, y iOS sin armar: navegación https normal.
  });
})();
`;

// ── src/view/page.js ──────────────────────────────────────────────

/**
 * DISEÑO — plantilla HTML. Junto con `theme.js`, lo único que hay que tocar
 * para cambiar el aspecto. Consume el modelo de vista de `present.js` y no
 * sabe nada de la API.
 *
 * Los enlaces a fichas llevan siempre un `href` https real (para los
 * buscadores, para quien no tenga JS y para el visitante de escritorio) más un
 * `data-app-path`, que es lo que `client.js` usa para intentar abrir la app.
 */


const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** JSON seguro dentro de <script>: sólo hay que cortar el cierre de etiqueta. */
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.8c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.9 2.2 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.2.9-1.2 1.3-2.5 1.3-2.5s-2.5-1-2.5-3.6zM14.2 5.9c.6-.8 1-1.9.9-3-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.7-1.3z"/></svg>';

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3ddc84"/><stop offset="48%" stop-color="#4f8cff"/><stop offset="52%" stop-color="#ffcf3d"/><stop offset="100%" stop-color="#ff5a66"/></linearGradient></defs><path d="M4 2.5v19l13-9.5z" fill="url(#pl)"/></svg>';

function render(kind, id, model) {
  const url = canonical(kind, id);
  // Algunos ogTitle ya llevan la marca dentro
  const title = model.ogTitle.includes('Muvel') ? model.ogTitle : `${model.ogTitle} | Muvel`;

  // Una sola tarjeta para todo: /og/:kind/:id compone 1200x630 con la imagen del
  // recurso encajada dentro. Antes se servía la imagen cruda y el aspecto del
  // enlace dependía de cuánto midiera —miniatura o tarjetón, según el recurso—;
  // ahora la caja es siempre la misma.
  //
  // Las dimensiones se declaran siempre porque ahora se conocen, y son la mitad
  // del mecanismo: decirle al destino que la imagen es pequeña es pedirle el
  // maquetado compacto. `summary` es el equivalente en Twitter.
  const ogImage = model.image ? ogImageUrl(kind, id) : OG_DEFAULT;
  const ogDims =
    `<meta property="og:image:width" content="${OG_CARD.size}">\n` +
    `<meta property="og:image:height" content="${OG_CARD.size}">`;
  const twitterCard = 'summary';

  const config = {
    scheme: APP_SCHEME,
    androidPackage: ANDROID_PACKAGE,
    appStore: APP_STORE,
    playStore: PLAY_STORE,
  };

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${model.index ? 'index, follow' : 'noindex, follow'}">

${smartBannerMeta(kind, id)}

<meta property="og:type" content="website">
<meta property="og:site_name" content="Muvel">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(model.ogTitle)}">
<meta property="og:description" content="${esc(model.body)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:alt" content="${esc(model.heading)}">
${ogDims}
<meta name="twitter:card" content="${twitterCard}">
<meta name="twitter:title" content="${esc(model.ogTitle)}">
<meta name="twitter:description" content="${esc(model.body)}">
<meta name="twitter:image" content="${esc(ogImage)}">

<link rel="shortcut icon" href="https://site.muvelapp.com/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600&display=swap">

<script>window.__MUVEL__ = ${json(config)};${CLIENT}</script>

<style>${THEME}</style>
</head>
<body>

<div class="wrap">
  <a class="brand" href="${SITE}/"><img src="https://site.muvelapp.com/logo.png" alt="Muvel" width="128" height="33"></a>

  <main class="card" data-kind="${kind}">
    ${figure(model)}
    <h1>${headingLink(kind, id, model)}</h1>
    ${model.sub ? `<p class="accent">${esc(model.sub)}</p>` : ''}
    ${personLink(model)}
    ${rating(model)}
    ${statsPill(model)}
    ${body(model)}
    ${books(model)}
    ${actions(kind, id, model)}
  </main>

  <footer>
    <a href="${SITE}/privacy">Privacidad</a>·<a href="${SITE}/terms">Términos</a>·<a href="${SITE}/support">Soporte</a>
  </footer>
</div>

</body>
</html>`;
}

function figure(model) {
  if (model.image) {
    const cls = model.round ? 'avatar' : 'cover';
    return `<div class="figure"><img class="${cls}" src="${esc(ownHost(model.image))}" alt="${esc(model.heading)}"></div>`;
  }
  if (model.initials) {
    return `<div class="figure"><span class="avatar avatar-initials" aria-hidden="true">${esc(model.initials)}</span></div>`;
  }
  return '';
}

/**
 * El título es el enlace principal a la app. Su fallback es la tienda, no la
 * propia url: ya estás en esa página, así que recargarla no aportaría nada.
 * En la card genérica no hay recurso al que saltar, así que es texto plano.
 */
function headingLink(kind, id, model) {
  if (!model.linkable) return esc(model.heading);
  return `<a href="${esc(canonical(kind, id))}" data-app-path="${esc(path(kind, id))}" data-fallback="store">${esc(model.heading)}</a>`;
}

/** El autor de un libro: enlace a su ficha, igual que las portadas de la tira. */
function personLink(model) {
  if (!model.person) return '';
  const { id, name } = model.person;
  return `<p class="accent"><a href="${esc(canonical('authors', id))}" data-app-path="${esc(path('authors', id))}">${esc(name)}</a></p>`;
}

function rating(model) {
  if (!model.rating) return '';
  return `<p class="rating">${esc(model.rating.score)}<span class="count">${esc(model.rating.count)}</span></p>`;
}

function statsPill(model) {
  if (!model.stats.length) return '';
  const cells = model.stats
    .map((s) => `<div class="stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`)
    .join('');
  return `<div class="stats">${cells}</div>`;
}

/**
 * La tira de portadas ya llena la ficha; sin ella —un perfil, o un autor sin
 * libros— el párrafo es lo que evita que la tarjeta quede desnuda.
 */
function body(model) {
  if (model.books.length) return '';
  const ruled = model.rating || model.stats.length ? ' ruled' : '';
  return `<p class="body${ruled}">${esc(model.body)}</p>`;
}

function books(model) {
  if (!model.books.length) return '';
  const covers = model.books.map((book) => `
        <a href="${esc(canonical('books', book.id))}" data-app-path="${esc(path('books', book.id))}" title="${esc(book.title)}">
          <img src="${esc(ownHost(book.cover))}" alt="${esc(book.title)}" loading="lazy">
        </a>`).join('');

  return `
    <section class="books">
      <h2 class="books-title">${esc(model.booksLabel)}${model.booksCount ? ` <span>${esc(model.booksCount)}</span>` : ''}</h2>
      <div class="strip">${covers}
      </div>
    </section>`;
}

/**
 * El `href` de los CTA es ya la tienda: quien no tenga JS acaba donde debe.
 * Con JS, `data-app-path` intenta primero la app y sólo cae ahí si no está.
 */
function actions(kind, id, model) {
  const appPath = esc(path(kind, id));
  const cta = model.linkable ? `
      <a class="cta cta-android" href="${PLAY_STORE}" data-app-path="${appPath}" data-fallback="store" data-store>Ábrelo en Muvel</a>
      <a class="cta cta-ios" href="${APP_STORE}" data-app-path="${appPath}" data-fallback="store" data-store>Ábrelo en Muvel</a>` : '';
  return `
    <div class="actions">${cta}
      <p class="hint">Descarga Muvel gratis</p>
      <div class="stores">
        <a class="store-button store-ios" href="${APP_STORE}" data-store>
          ${APPLE_ICON}
          <span><span class="store-button-kicker">Descárgala en el</span><span class="store-button-title">App Store</span></span>
        </a>
        <a class="store-button store-android" href="${PLAY_STORE}" data-store>
          ${PLAY_ICON}
          <span><span class="store-button-kicker">Disponible en</span><span class="store-button-title">Google Play</span></span>
        </a>
      </div>
    </div>`;
}

// ── src/worker.js ─────────────────────────────────────────────────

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
