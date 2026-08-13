// GENERADO POR build.mjs — NO EDITAR A MANO.
// El código real vive en cloudflare/src/. Para cambiar el diseño:
// src/view/theme.js (colores y CSS) y src/view/page.js (HTML).
// Regenerar con:  node cloudflare/build.mjs

// ── src/config.js ─────────────────────────────────────────────────

/** Constantes compartidas. Nada de lógica ni de HTML aquí. */

const SITE = 'https://www.muvelapp.com';
const API = 'https://api.muvelapp.com/api/v1';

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

const API_TIMEOUT_MS = 1500;

/**
 * Versión de la clave de caché. Publicar un worker nuevo NO invalida
 * `caches.default`: sin esto, el edge sigue sirviendo el HTML anterior hasta
 * 24 h y no basta con purgar la url real, porque la clave es sintética.
 * Súbela siempre que cambie el HTML que se genera.
 */
const CACHE_VERSION = 'v3';

/** Cuántos libros del autor se pintan en su landing. */
const AUTHOR_BOOKS = 5;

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
 */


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
async function load(kind, id) {
  const key = encodeURIComponent(id);
  const wantsBooks = kind === 'authors';

  const [resource, page] = await Promise.all([
    getJson(`/${RESOURCE[kind]}/${key}`),
    wantsBooks ? getJson(`/catalog?authorId=${key}&limit=${AUTHOR_BOOKS}`) : null,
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
 * @property {string}  kicker   etiqueta corta sobre el título ("Autor en Muvel")
 * @property {string}  heading  título principal
 * @property {string}  sub      subtítulo (autor · saga, nº de libros, contadores)
 * @property {string}  rating   "★ 4,75 · 4 valoraciones", o cadena vacía
 * @property {string}  body     párrafo descriptivo
 * @property {?object} person   autor del libro: { id, name }, enlazable
 * @property {string}  image    portada o foto; cadena vacía si no hay
 * @property {string}  initials iniciales para el avatar cuando no hay imagen
 * @property {boolean} round    la imagen es una persona (círculo) o una portada
 * @property {string}  ogTitle  título para las tarjetas de las redes
 * @property {boolean} index    indexable por buscadores
 * @property {boolean} linkable el recurso existe: sólo entonces se enlaza a la app
 * @property {Array}   books    [{ id, title, cover, meta }]
 */

const GENERIC = {
  kicker: '',
  heading: 'Muvel',
  sub: '',
  rating: '',
  // Una misma página genérica bajo N urls parecería contenido duplicado.
  body: 'Tu biblioteca, tus lecturas y las reseñas de una comunidad que lee de verdad. Descarga Muvel y descúbrelo.',
  person: null,
  image: '',
  initials: '',
  round: false,
  ogTitle: 'Muvel — tu vida lectora, en una app',
  index: false,
  linkable: false,
  books: [],
};

function present(kind, loaded) {
  if (!loaded) return GENERIC;

  const data = loaded.resource;
  const stats = data.stats || {};

  if (kind === 'books') {
    return {
      ...GENERIC,
      kicker: 'Libro en Muvel',
      heading: data.title,
      sub: data.series || '',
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
      kicker: 'Autor en Muvel',
      heading: data.name,
      sub: data.total_books ? `${data.total_books} ${plural(data.total_books, 'libro', 'libros')} en Muvel` : '',
      rating: formatRating(stats),
      body: `Explora la obra de ${data.name} en Muvel: sus libros, las valoraciones de la comunidad y las reseñas de otros lectores.`,
      // La API pública de autores no expone foto todavía: avatar de iniciales.
      image: data.image || '',
      initials: initials(data.name),
      round: true,
      ogTitle: data.name,
      index: true,
      linkable: true,
      books: (loaded.books || []).map(toBookRow),
    };
  }

  if (kind === 'profile') {
    const counts = [
      stats.read ? `${stats.read} ${plural(stats.read, 'libro leído', 'libros leídos')}` : '',
      stats.followers ? `${stats.followers} ${plural(stats.followers, 'seguidor', 'seguidores')}` : '',
    ].filter(Boolean).join(' · ');

    return {
      ...GENERIC,
      kicker: 'Lector en Muvel',
      heading: data.username,
      sub: counts,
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

function toBookRow(book) {
  const stats = book.stats || {};
  const year = String(book.date || '').slice(0, 4);
  const score = stats.ratings ? `★ ${Number(stats.ratings_avg).toFixed(1).replace('.', ',')}` : '';
  return {
    id: book.id,
    title: book.title,
    cover: book.cover || '',
    meta: [score, year].filter(Boolean).join(' · '),
  };
}

function formatRating(stats) {
  if (!stats.ratings_avg || !stats.ratings) return '';
  const avg = Number(stats.ratings_avg).toFixed(2).replace('.', ',');
  return `★ ${avg} · ${stats.ratings} ${plural(stats.ratings, 'valoración', 'valoraciones')}`;
}

function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}

function plural(n, one, many) {
  return n === 1 ? one : many;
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
 * Paleta tomada de muvelapp.com: fondo blanco, tinta #22133c, Montserrat,
 * el degradado de `.text-gradient` como acento y los botones de tienda en negro.
 */

const THEME = `
:root {
  --ink: #22133c;
  --muted: #6b5f80;
  --line: #ece7f5;
  --surface: #fff;
  --wash: #faf8ff;
  --accent: #8d5bef;
  --accent-soft: #f4f0ff;
  --gradient: linear-gradient(110deg, #6f67f4 0%, #8d5bef 42%, #d14cab 100%);
  --store: #0b0313;
  --radius-card: 24px;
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
  padding: 40px 20px 32px;
  background: var(--surface);
  background-image: linear-gradient(180deg, var(--wash) 0%, var(--surface) 340px);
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

.brand { display: block; margin-bottom: 26px; }
.brand img { width: 132px; height: auto; display: block; }

.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: 0 18px 48px rgba(34, 19, 60, .09);
  padding: 28px 24px 26px;
  max-width: 460px;
  width: 100%;
  text-align: center;
}

/* ---------- cabecera del recurso ---------- */

.figure { margin-bottom: 18px; }

.cover {
  width: 132px;
  height: auto;
  border-radius: 10px;
  box-shadow: 0 10px 26px rgba(34, 19, 60, .22);
}

/* Autores y lectores son personas: círculo, no portada. */
.avatar {
  width: 104px;
  height: 104px;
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
  font-size: 36px;
  font-weight: 800;
  letter-spacing: .02em;
}

.kicker {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .09em;
  text-transform: uppercase;
  background-image: var(--gradient);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

h1 { font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 6px; }
h1 a { text-decoration: none; }
h1 a:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }

.sub { font-size: 14px; font-weight: 600; color: var(--muted); margin: 0 0 8px; }

.person { font-size: 14.5px; font-weight: 700; margin: 0 0 10px; }
.person a { text-decoration: none; border-bottom: 2px solid var(--accent-soft); padding-bottom: 1px; }
.person a:hover { border-bottom-color: var(--accent); }
.rating { font-size: 14px; font-weight: 700; color: var(--accent); margin: 0 0 14px; }
.body { font-size: 14.5px; line-height: 1.6; color: #4a4058; margin: 0 0 4px; }

/* ---------- bibliografía ---------- */

.books { margin-top: 22px; text-align: left; }

.books-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: var(--muted);
  margin: 0 0 10px;
}

.book-list { list-style: none; margin: 0; padding: 0; }

.book {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  margin: 0 -8px;
  border-radius: 12px;
  text-decoration: none;
}

.book:hover { background: var(--accent-soft); }

.book-cover {
  width: 40px;
  min-width: 40px;
  height: 60px;
  object-fit: cover;
  border-radius: 5px;
  background: var(--accent-soft);
  box-shadow: 0 4px 12px rgba(34, 19, 60, .18);
}

.book-text { flex: 1; min-width: 0; }

.book-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.35;
}

.book-meta { display: block; font-size: 12px; font-weight: 600; color: var(--muted); margin-top: 3px; }
.book-chevron { color: #c4b8d8; font-size: 20px; font-weight: 700; line-height: 1; }

/* ---------- acciones ---------- */

.actions { margin-top: 24px; padding-top: 22px; border-top: 1px solid var(--line); }

.cta {
  display: none;
  padding: 15px 20px;
  border-radius: var(--radius);
  background-image: var(--gradient);
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  text-decoration: none;
  margin-bottom: 12px;
}

.hint { font-size: 13px; font-weight: 700; color: var(--muted); margin: 0 0 12px; }

.stores { display: flex; flex-direction: column; gap: 10px; align-items: stretch; }

.store-button {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 12px 18px;
  border-radius: 16px;
  background: var(--store);
  color: #fff;
  text-decoration: none;
  text-align: left;
}

.store-button svg { width: 28px; height: 28px; flex: none; }
.store-button-kicker { display: block; font-size: 11.5px; font-weight: 500; color: #ffffffd9; }
.store-button-title { display: block; font-size: 19px; font-weight: 700; line-height: 1.1; }

/* Sin JS se ven las dos tiendas, que es el fallback correcto. */
html[data-os="ios"] .store-android,
html[data-os="android"] .store-ios { display: none; }

/* Android siempre puede intentar la app: intent:// nunca da error. */
html[data-os="android"] .cta-android { display: block; }
/* iOS sólo cuando ya sabemos que pasó por la tienda; si no, manda el Smart App Banner. */
html[data-os="ios"][data-armed="1"] .cta-ios { display: block; }
/* El reclamo de descarga sobra cuando ya se ve un CTA de abrir. En la card
   genérica no hay CTA, así que ahí se queda. */
html[data-os="ios"][data-armed="1"] .actions:has(.cta-ios) .hint,
html[data-os="android"] .actions:has(.cta-android) .hint { display: none; }

footer { margin-top: 26px; font-size: 13px; color: var(--muted); }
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

  // Portada o foto real cuando la hay. Las dimensiones sólo se declaran para la
  // imagen de marca, el único tamaño que conocemos: mentir en esos valores hace
  // que los crawlers maqueten mal la tarjeta.
  const ogImage = model.image || OG_DEFAULT;
  const ogDims = model.image
    ? ''
    : '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">';
  // Las portadas verticales y los avatares cuadrados salen recortados en una tarjeta ancha
  const twitterCard = model.image ? 'summary' : 'summary_large_image';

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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&display=swap">

<script>window.__MUVEL__ = ${json(config)};${CLIENT}</script>

<style>${THEME}</style>
</head>
<body>

<a class="brand" href="${SITE}/"><img src="https://site.muvelapp.com/logo.png" alt="Muvel" width="132" height="34"></a>

<main class="card">
  ${figure(model)}
  ${model.kicker ? `<p class="kicker">${esc(model.kicker)}</p>` : ''}
  <h1>${headingLink(kind, id, model)}</h1>
  ${model.sub ? `<p class="sub">${esc(model.sub)}</p>` : ''}
  ${personLink(model)}
  ${model.rating ? `<p class="rating">${esc(model.rating)}</p>` : ''}
  <p class="body">${esc(model.body)}</p>
  ${books(model)}
  ${actions(kind, id, model)}
</main>

<footer>
  <a href="${SITE}/privacy">Privacidad</a>·<a href="${SITE}/terms">Términos</a>·<a href="${SITE}/support">Soporte</a>
</footer>

</body>
</html>`;
}

function figure(model) {
  if (model.image) {
    const cls = model.round ? 'avatar' : 'cover';
    return `<div class="figure"><img class="${cls}" src="${esc(model.image)}" alt="${esc(model.heading)}"></div>`;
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

/** El autor de un libro: enlace a su ficha, igual que las de la bibliografía. */
function personLink(model) {
  if (!model.person) return '';
  const { id, name } = model.person;
  return `<p class="person"><a href="${esc(canonical('authors', id))}" data-app-path="${esc(path('authors', id))}">${esc(name)}</a></p>`;
}

function books(model) {
  if (!model.books.length) return '';
  const rows = model.books.map((book) => `
      <li><a class="book" href="${esc(canonical('books', book.id))}" data-app-path="${esc(path('books', book.id))}">
        ${book.cover ? `<img class="book-cover" src="${esc(book.cover)}" alt="" loading="lazy">` : '<span class="book-cover"></span>'}
        <span class="book-text">
          <span class="book-title">${esc(book.title)}</span>
          ${book.meta ? `<span class="book-meta">${esc(book.meta)}</span>` : ''}
        </span>
        <span class="book-chevron" aria-hidden="true">›</span>
      </a></li>`).join('');

  return `
  <section class="books">
    <h2 class="books-title">Bibliografía</h2>
    <ul class="book-list">${rows}
    </ul>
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
    <p class="hint">Descárgala gratis</p>
    <div class="stores">
      <a class="store-button store-ios" href="${APP_STORE}" data-store>
        ${APPLE_ICON}
        <span><span class="store-button-kicker">Descárgala en</span><span class="store-button-title">App Store</span></span>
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
