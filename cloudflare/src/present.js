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

export function present(kind, loaded) {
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
