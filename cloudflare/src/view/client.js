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

export const CLIENT = `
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
