#!/usr/bin/env node
/**
 * Junta `src/` en el fichero único que se pega en el editor de Cloudflare.
 *
 *   node build.mjs              genera muvel-share-worker.js
 *   node build.mjs --preview    además, escribe preview/*.html con datos reales
 *
 * El preview llama a la API de verdad, y catálogo y autores ya piden clave. Sin
 * MUVEL_API_KEY en el entorno sólo saldrá la tarjeta genérica:
 *
 *   MUVEL_API_KEY='cf-worker.…' node cloudflare/build.mjs --preview
 *
 * No hay dependencias a propósito: sólo concatena en orden y quita los import
 * relativos y la palabra `export` de las declaraciones. El día que se pase a
 * wrangler, `src/worker.js` ya es la entrada válida y esto se puede tirar.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'muvel-share-worker.js');

// Orden de dependencias, de la hoja a la raíz.
const SOURCES = [
  'src/config.js',
  'src/images.js',
  'src/applinks.js',
  'src/data.js',
  'src/present.js',
  'src/view/theme.js',
  'src/view/client.js',
  'src/view/page.js',
  'src/worker.js',
];

const IMPORT = /^import\s+[\s\S]*?from\s+'\.[^']*';[ \t]*\r?\n/gm;
const EXPORT_DECL = /^export\s+(?=(const|let|function|async|class)\b)/gm;

const HEADER = `// GENERADO POR build.mjs — NO EDITAR A MANO.
// El código real vive en cloudflare/src/. Para cambiar el diseño:
// src/view/theme.js (colores y CSS) y src/view/page.js (HTML).
// Regenerar con:  node cloudflare/build.mjs
`;

const parts = [];
for (const file of SOURCES) {
  const code = await readFile(join(HERE, file), 'utf8');
  parts.push(`// ── ${file} ${'─'.repeat(Math.max(0, 62 - file.length))}\n`);
  parts.push(code.replace(IMPORT, '').replace(EXPORT_DECL, '').trimStart());
}

await writeFile(OUT, `${HEADER}\n${parts.join('\n')}`, 'utf8');
console.log(`✓ ${OUT}`);

if (process.argv.includes('--preview')) {
  const { load, present, render } = await import(`${OUT}?t=${parts.length}`);
  // Casos ricos a propósito: autor con foto y bibliografía larga, libro con
  // saga y nota, perfil real, y un id que no existe para ver la card genérica.
  const samples = [
    ['authors', 'J0683Y'],
    ['books', '5WDXR6'],
    ['profile', 'NJNQRJ'],
    ['profile', 'noexiste'],
  ];
  // En Cloudflare la clave llega por el `env` de fetch(); aquí no hay más
  // entorno que el del proceso, así que se le pasa a mano con la misma forma.
  const env = { MUVEL_API_KEY: process.env.MUVEL_API_KEY };
  if (!env.MUVEL_API_KEY) {
    console.log('  ! sin MUVEL_API_KEY: libros y autores saldrán como tarjeta genérica');
  }

  await mkdir(join(HERE, 'preview'), { recursive: true });
  for (const [kind, id] of samples) {
    const data = await load(kind, id, env);
    const html = render(kind, id, present(kind, data));
    const out = join(HERE, 'preview', `${kind}-${id}.html`);
    await writeFile(out, html, 'utf8');
    console.log(`  ${data ? 'datos   ' : 'fallback'}  ${out}`);
  }
}
