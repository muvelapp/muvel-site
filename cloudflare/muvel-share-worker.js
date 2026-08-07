/**
 * Share-link landing with Open Graph tags for /books/:id, /authors/:id and
 * /profile/:id on www.muvelapp.com.
 *
 * Only ever runs for visitors WITHOUT the app installed, plus link crawlers:
 * iOS and Android intercept verified links before any network request.
 * Routes: www.muvelapp.com/{books,authors,profile}/*
 */

const SITE = 'https://www.muvelapp.com';
const API = 'https://api.muvelapp.com/api/v1';

const APP_STORE = 'https://apps.apple.com/es/app/muvel/id6760947543';
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.muvel.app';

// Static branded JPEG: covers are WebP and WhatsApp renders WebP previews
// inconsistently. Swap for a per-book card endpoint later.
const OG_DEFAULT = `${SITE}/assets/og-default.jpg`;

const ROUTE = /^\/(books|authors|profile)\/([A-Za-z0-9_-]{1,32})\/?$/;
const API_TIMEOUT_MS = 1500;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Explicit even though ROUTE wouldn't match: breaking deeplink verification
    // fails silently.
    if (url.pathname.startsWith('/.well-known/')) return fetch(request);

    const match = ROUTE.exec(url.pathname);
    if (!match || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return fetch(request);
    }

    const [, kind, id] = match;

    // Custom key so ?utm_source= variants share one entry
    const cache = caches.default;
    const cacheKey = new Request(`${SITE}/__share/${kind}/${id}`);

    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const data = await load(kind, id);
    const html = render(kind, id, data);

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

// Only the default export is used at runtime; these allow local rendering.
export { load, render };

/** Resource data, or null (unknown id / API down) -> generic landing, never an error. */
async function load(kind, id) {
  const path =
    kind === 'books' ? `/catalog/${id}` :
    kind === 'authors' ? `/authors/${id}` :
    `/profiles/${id}`;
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

/** Maps a resource to the fields the page needs. */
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

  if (kind === 'profile' && data) {
    const stats = data.stats || {};
    const counts = [
      stats.read ? `${stats.read} libros leídos` : '',
      stats.followers ? `${stats.followers} seguidores` : '',
    ].filter(Boolean).join(' · ');
    return {
      heading: data.username,
      sub: counts,
      rating: '',
      body: `Descubre lo que lee ${data.username} en Muvel: su biblioteca, sus valoraciones y sus reseñas.`,
      image: data.image,
      ogTitle: `${data.username} en Muvel`,
      index: false, // profiles are people, never indexed
    };
  }

  // Fallback, not indexed: one generic page under N urls would look duplicated.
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
  // Some ogTitles already carry the brand
  const title = p.ogTitle.includes('Muvel') ? p.ogTitle : `${p.ogTitle} | Muvel`;

  // Real cover/photo when there is one. Dimensions are only declared for the
  // branded default, the one size we actually know: lying about them makes
  // crawlers lay out the card wrong.
  const ogImage = p.image || OG_DEFAULT;
  const ogDims = p.image
    ? ''
    : '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">';
  // Portrait covers and square avatars look cropped in a wide card
  const twitterCard = p.image ? 'summary' : 'summary_large_image';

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
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:alt" content="${esc(p.heading)}">
${ogDims}
<meta name="twitter:card" content="${twitterCard}">
<meta name="twitter:title" content="${esc(p.ogTitle)}">
<meta name="twitter:description" content="${esc(p.body)}">
<meta name="twitter:image" content="${esc(ogImage)}">

<link rel="shortcut icon" href="https://site.muvelapp.com/favicon.png">

<script>
// Runs in head so the wrong store button never flashes.
(function () {
  var ua = navigator.userAgent || '';
  var ios = /iPad|iPhone|iPod/.test(ua) ||
            (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // modern iPad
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
  /* Authors and profiles are people: round photo, not a book cover. */
  .cover.round { width: 116px; height: 116px; border-radius: 50%; object-fit: cover; }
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
  /* Without JS both stores show, which is the right fallback. */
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
  ${p.image ? `<img class="cover${kind === 'books' ? '' : ' round'}" src="${esc(p.image)}" alt="${esc(p.heading)}">` : ''}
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
