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

export function present(kind, loaded) {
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
