# Worker de enlaces compartidos

Sirve la landing con Open Graph real de `/books/:id`, `/authors/:id` y
`/profile/:id` en `www.muvelapp.com`. Sólo la ven los visitantes **sin** la app
y los crawlers de enlaces: iOS y Android interceptan los enlaces verificados
antes de que haya petición de red.

## Qué tocar

```
src/
├── worker.js        entrada: rutas, caché, cabeceras
├── config.js        constantes (urls, id de App Store, paquete de Android)
├── data.js          llamadas a la API — lo único que sabe de endpoints
├── present.js       API -> modelo de vista. Función pura, sin HTML
├── applinks.js      construcción de enlaces a la app
└── view/
    ├── theme.js     ← DISEÑO: tokens y CSS
    ├── page.js      ← DISEÑO: plantilla HTML
    └── client.js    script de cliente (detección de plataforma y salto a la app)
```

Para cambiar el aspecto sólo hacen falta `view/theme.js` y `view/page.js`. El
contrato entre lógica y diseño es el modelo de vista que documenta `present.js`:
mientras la plantilla consuma esos campos, se puede rehacer entera sin tocar
nada más.

## Publicar

```bash
node cloudflare/build.mjs
```

Genera `muvel-share-worker.js`, que es **lo que se pega en el editor de
Cloudflare**. Ese fichero está generado: no se edita a mano.

> **Si cambia el HTML que se genera, sube `CACHE_VERSION` en `config.js`.**
> Publicar un worker nuevo no invalida `caches.default`: el edge seguiría
> sirviendo el HTML anterior hasta 24 h. Y purgar la url real desde el panel de
> Cloudflare tampoco serviría, porque la clave de caché es sintética
> (`/__share/<versión>/<tipo>/<id>`). Subir la versión invalida todo de golpe.

## Ver el resultado en local

```bash
node cloudflare/build.mjs --preview
```

Escribe `preview/*.html` con datos reales de la API (un autor, un libro y un id
inexistente para ver la card genérica). Se abren directamente en el navegador.
Ojo: como el HTML es el mismo para todas las plataformas y quien decide qué se
enseña es el cliente, en escritorio se ven las dos tiendas y ningún botón de
abrir. Para simular un móvil, en la consola del navegador:

```js
document.documentElement.setAttribute('data-os', 'android');       // o 'ios'
document.documentElement.setAttribute('data-armed', '1');          // "ya pasó por la tienda"
```

## Por qué el salto a la app es distinto en cada plataforma

La **regla del mismo dominio** de Apple: un Universal Link pinchado desde una
página del propio dominio abre en Safari, siempre. Es la causa número uno de
"los deeplinks no funcionan" cuando en realidad sí. Por eso ningún botón de
abrir es un `<a href="https://www.muvelapp.com/...">`:

| Plataforma | Vía | Si no tiene la app |
|---|---|---|
| iOS | Smart App Banner (`apple-itunes-app`) | Apple enseña VER en lugar de ABRIR |
| iOS, ya "armado" | esquema `muvelapp://` | temporizador de 1,2 s y a la tienda |
| Android | `intent://` con `browser_fallback_url` | el navegador va al fallback, sin error |
| Escritorio | navegación https normal | — |

"Armado" quiere decir que el visitante pasó por una tienda alguna vez
(`localStorage`) o que vuelve con `?app=1`. El navegador no puede consultar si
una app está instalada, así que es lo más cerca que se puede estar: sólo
entonces se intenta el esquema propio, que a quien no tenga la app le enseñaría
un error.

Todos los enlaces llevan además su `href` https real, así que los buscadores,
quien no tenga JS y el visitante de escritorio navegan por web con normalidad.
