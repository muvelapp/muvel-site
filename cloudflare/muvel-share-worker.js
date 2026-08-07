/**
 * Muvel — Worker de enlaces compartidos
 * =====================================
 *
 * Sirve una landing con Open Graph para /books/:id, /authors/:id y /profile/:id
 * en www.muvelapp.com.
 *
 * IMPORTANTE — cuándo se ejecuta este Worker:
 *   NUNCA para alguien que tiene la app instalada. iOS y Android interceptan el
 *   enlace en el sistema, antes de tocar la red, y abren la ficha directamente
 *   (para eso está /.well-known/). Este Worker solo ve dos tipos de visita:
 *     1. Gente sin la app  -> le enseñamos el libro y un CTA de instalación.
 *     2. Crawlers (WhatsApp, Telegram, X, Slack) -> se llevan las meta tags.
 *
 * El catálogo es público (SecurityConfig.PUBLIC_PATHS), así que no hace falta
 * ningún token para construir la tarjeta.
 *
 * Ruta a configurar en Cloudflare: www.muvelapp.com/*
 * (el Worker deja pasar al origen todo lo que no sean sus tres rutas)
 */

const SITE = 'https://www.muvelapp.com';
const API = 'https://api.muvelapp.com/api/v1';

const APP_STORE = 'https://apps.apple.com/es/app/muvel/id6760947543';
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.muvel.app';

/**
 * OJO con el formato: las portadas de covers.muvelapp.com son WebP, y el
 * renderizado de WebP en las previews de WhatsApp es inconsistente (sobre todo
 * en iOS). Por eso el og:image es un JPEG estático de marca, igual para todos.
 *
 * Fase 2: sustituir por la tarjeta por libro que genere el backend Java:
 *   const ogImage = (kind, id, data) =>
 *     kind === 'books' ? `${API}/catalog/${id}/og.jpg` : OG_DEFAULT;
 */
const OG_DEFAULT = `${SITE}/assets/og-default.jpg`;

const ROUTE = /^\/(books|authors|profile)\/([A-Za-z0-9_-]{1,32})\/?$/;
const API_TIMEOUT_MS = 1500;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // El .well-known es sagrado: la verificación de Apple y Android va al origen
    // sin que la toquemos. Redundante con ROUTE, pero es la clase de fallo que
    // rompe los deeplinks en silencio, así que va explícito.
    if (url.pathname.startsWith('/.well-known/')) return fetch(request);

    const match = ROUTE.exec(url.pathname);
    if (!match || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return fetch(request);
    }

    const [, kind, id] = match;

    // Clave de caché propia: ignora query strings (?utm_source=...) para que
    // todas las variantes de un mismo enlace compartan entrada.
    const cache = caches.default;
    const cacheKey = new Request(`${SITE}/__share/${kind}/${id}`);

    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const data = await load(kind, id);
    const html = render(kind, id, data);

    const response = new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        // Si la API falló, cacheamos poco: queremos reintentar pronto.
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

// Exports auxiliares: el runtime de Workers solo mira el default, pero así se
// puede renderizar la página en local sin levantar wrangler.
export { load, render };

/**
 * Devuelve los datos del recurso, o null si no hay (id inexistente, API caída,
 * o perfil — que no tiene endpoint público). null nunca es un error fatal: la
 * página se renderiza igual en versión genérica.
 */
async function load(kind, id) {
  if (kind === 'profile') return null;

  const path = kind === 'books' ? `/catalog/${id}` : `/authors/${id}`;
  try {
    const res = await fetch(`${API}${path}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    // Timeout, DNS, JSON roto... da igual: caemos a la landing genérica.
    return null;
  }
}

/** Modela el recurso a los cuatro campos que necesita la página. */
function present(kind, data) {
  if (kind === 'books' && data) {
    const stats = data.stats || {};
    return {
      heading: data.title,
      sub: [data.author, data.series].filter(Boolean).join(' · '),
      rating: formatRating(stats),
      body:
        excerpt(data.edition?.description) ||
        `Descubre este libro en Muvel: valoraciones, reseñas y lecturas de la comunidad.`,
      image: data.cover,
      ogTitle: `${data.title}${data.author ? ` — ${data.author}` : ''}`,
      index: true,
    };
  }

  if (kind === 'authors' && data) {
    const stats = data.stats || {};
    return {
      heading: data.name,
      sub: data.total_books ? `${data.total_books} libros en Muvel` : '',
      rating: formatRating(stats),
      body: `Explora la obra de ${data.name} en Muvel: sus libros, las valoraciones de la comunidad y las reseñas de otros lectores.`,
      image: data.image,
      ogTitle: data.name,
      index: true,
    };
  }

  // Perfiles y cualquier fallback. Nada de esto se indexa: los perfiles son
  // personas, y el resto es una página genérica que Google no debe ver
  // duplicada bajo N urls de libros que no existen o que la API no sirvió.
  return {
    heading: 'Muvel',
    sub: '',
    rating: '',
    body: 'Tu biblioteca, tus lecturas y las reseñas de una comunidad que lee de verdad. Descarga Muvel y descúbrelo.',
    image: '',
    ogTitle: 'Muvel — tu vida lectora, en una app',
    index: false,
  };
}

function formatRating(stats) {
  if (!stats.ratings_avg || !stats.ratings) return '';
  const avg = Number(stats.ratings_avg).toFixed(2).replace('.', ',');
  return `★ ${avg} · ${stats.ratings} valoraciones`;
}

function excerpt(text, max = 200) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= max) return clean;
  const cut = clean.lastIndexOf(' ', max);
  return `${clean.slice(0, cut > 0 ? cut : max).trimEnd()}…`;
}

const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function render(kind, id, data) {
  const p = present(kind, data);
  const canonical = `${SITE}/${kind}/${id}`;
  const title = `${p.ogTitle} | Muvel`;

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="${p.index ? 'index, follow' : 'noindex, follow'}">

<meta property="og:type" content="website">
<meta property="og:site_name" content="Muvel">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(p.ogTitle)}">
<meta property="og:description" content="${esc(p.body)}">
<meta property="og:image" content="${esc(OG_DEFAULT)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.ogTitle)}">
<meta name="twitter:description" content="${esc(p.body)}">
<meta name="twitter:image" content="${esc(OG_DEFAULT)}">

<link rel="shortcut icon" href="https://site.muvelapp.com/favicon.png">

<script>
// En el head y sin await: marca el SO antes del primer paint para que no se vea
// parpadear el botón de la tienda equivocada.
(function () {
  var ua = navigator.userAgent || '';
  var ios = /iPad|iPhone|iPod/.test(ua) ||
            (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPad moderno
  document.documentElement.setAttribute(
    'data-os', ios ? 'ios' : /Android/.test(ua) ? 'android' : 'other'
  );
})();
</script>

<style>
  :root { --purple: #7945ff; --purple-dark: #5632b2; --ink: #1c1230; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px 20px;
    background: linear-gradient(160deg, var(--purple), var(--purple-dark));
    color: #fff;
    font-family: Montserrat, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    text-align: center;
  }
  .logo { max-width: 150px; margin-bottom: 28px; }
  .card {
    background: #fff;
    color: var(--ink);
    border-radius: 20px;
    padding: 28px 24px 32px;
    max-width: 420px;
    width: 100%;
    box-shadow: 0 18px 50px rgba(0, 0, 0, .28);
  }
  .cover {
    width: 148px;
    border-radius: 10px;
    box-shadow: 0 8px 22px rgba(0, 0, 0, .22);
    margin-bottom: 20px;
  }
  h1 { font-size: 23px; line-height: 1.25; margin: 0 0 6px; }
  .sub { font-size: 15px; font-weight: 600; color: #6b5f80; margin: 0 0 10px; }
  .rating { font-size: 14px; font-weight: 700; color: var(--purple); margin: 0 0 16px; }
  .body { font-size: 15px; line-height: 1.55; color: #4a4058; margin: 0 0 26px; }
  .hint { font-size: 13px; font-weight: 700; color: #6b5f80; margin: 0 0 14px; }
  .stores { display: flex; flex-direction: column; gap: 10px; }
  .btn {
    display: block;
    padding: 15px 20px;
    border-radius: 12px;
    font-size: 16px;
    font-weight: 700;
    text-decoration: none;
    background: var(--purple);
    color: #fff;
  }
  .btn.secondary { background: #f1edfb; color: var(--purple-dark); }
  /* Sin JS se ven las dos tiendas, que es el fallback correcto. */
  html[data-os="ios"] .btn-android,
  html[data-os="android"] .btn-ios { display: none; }
  html[data-os="ios"] .btn-ios,
  html[data-os="android"] .btn-android { background: var(--purple); color: #fff; }
  footer { margin-top: 28px; font-size: 13px; opacity: .85; }
  footer a { color: #fff; text-decoration: none; font-weight: 600; margin: 0 8px; }
</style>
</head>
<body>

<a href="${SITE}/"><img class="logo" src="https://site.muvelapp.com/logo.png" alt="Muvel"></a>

<main class="card">
  ${p.image ? `<img class="cover" src="${esc(p.image)}" alt="${esc(p.heading)}">` : ''}
  <h1>${esc(p.heading)}</h1>
  ${p.sub ? `<p class="sub">${esc(p.sub)}</p>` : ''}
  ${p.rating ? `<p class="rating">${esc(p.rating)}</p>` : ''}
  <p class="body">${esc(p.body)}</p>

  <p class="hint">Ábrelo en Muvel</p>
  <div class="stores">
    <a class="btn btn-ios secondary" href="${APP_STORE}">Descargar en App Store</a>
    <a class="btn btn-android secondary" href="${PLAY_STORE}">Descargar en Google Play</a>
  </div>
</main>

<footer>
  <a href="${SITE}/privacy">Privacidad</a>·<a href="${SITE}/terms">Términos</a>·<a href="${SITE}/support">Soporte</a>
</footer>

</body>
</html>`;
}
