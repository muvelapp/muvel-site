/**
 * DISEÑO — este fichero y `page.js` son los únicos que hay que tocar para
 * cambiar el aspecto de la landing. Ninguna decisión de negocio vive aquí.
 *
 * Sigue los apuntes de diseño de Yure sobre las pantallas de la app: fondo gris
 * claro con la tarjeta en blanco, logo arriba a la izquierda, líneas de acento
 * en morado bajo el título, cifras en píldora y la bibliografía como tira
 * horizontal de portadas.
 */

export const THEME = `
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
