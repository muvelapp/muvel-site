/**
 * DISEÑO — este fichero y `page.js` son los únicos que hay que tocar para
 * cambiar el aspecto de la landing. Ninguna decisión de negocio vive aquí.
 *
 * Paleta tomada de muvelapp.com: fondo blanco, tinta #22133c, Montserrat,
 * el degradado de `.text-gradient` como acento y los botones de tienda en negro.
 */

export const THEME = `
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
