/**
 * DISEÑO — plantilla HTML. Junto con `theme.js`, lo único que hay que tocar
 * para cambiar el aspecto. Consume el modelo de vista de `present.js` y no
 * sabe nada de la API.
 *
 * Los enlaces a fichas llevan siempre un `href` https real (para los
 * buscadores, para quien no tenga JS y para el visitante de escritorio) más un
 * `data-app-path`, que es lo que `client.js` usa para intentar abrir la app.
 */

import { APP_STORE, PLAY_STORE, APP_SCHEME, ANDROID_PACKAGE, OG_DEFAULT, SITE } from '../config.js';
import { OG_CARD, ownHost, ogImageUrl } from '../images.js';
import { canonical, path, smartBannerMeta } from '../applinks.js';
import { THEME } from './theme.js';
import { CLIENT } from './client.js';

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** JSON seguro dentro de <script>: sólo hay que cortar el cierre de etiqueta. */
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.8c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.9 2.2 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.2.9-1.2 1.3-2.5 1.3-2.5s-2.5-1-2.5-3.6zM14.2 5.9c.6-.8 1-1.9.9-3-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.7-1.3z"/></svg>';

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3ddc84"/><stop offset="48%" stop-color="#4f8cff"/><stop offset="52%" stop-color="#ffcf3d"/><stop offset="100%" stop-color="#ff5a66"/></linearGradient></defs><path d="M4 2.5v19l13-9.5z" fill="url(#pl)"/></svg>';

export function render(kind, id, model) {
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
