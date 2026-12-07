#!/usr/bin/env node
/**
 * Poda el volcado de Compodoc que consume Storybook.
 *
 * `preview.ts` hace `import docJson from '../documentation.json'` y se lo pasa a
 * `setCompodocJson`, así que el archivo entero entra en el chunk de entrada del
 * preview: todo el que abre la doc se lo baja antes de que se dibuje la primera
 * story, aunque nunca toque la pestaña Docs. Medido con la contabilidad del
 * bundler, eran 3.079 kB de los 5,03 MB de `iframe-*.js`, el 44%.
 *
 * Qué se conserva no es una corazonada: sale de leer a los dos consumidores.
 *
 * - `@storybook/angular-vite` busca el componente con `findComponentByName`, que
 *   recorre `components`, `directives`, `pipes`, `injectables` y `classes` —los
 *   cinco, sin preguntar si existen, así que las claves quedan aunque estén
 *   vacías— y `checkValidCompodocJson` exige que `components` esté. De
 *   `miscellaneous` sólo mira `enumerations` y `typealiases`, para resolver los
 *   valores de un enum y los alias de tipo de los inputs.
 * - `tools/generate-mcp-catalog.mjs` sólo usa `components`.
 *
 * Nadie lee `interfaces`, que era el 42% del archivo, ni `coverage`, que son
 * estadísticas de cobertura de documentación de Compodoc.
 *
 * Reformatear no sirve: Compodoc escribe indentado, pero el bundler ya guarda la
 * forma compacta. Lo único que achica el bundle es sacar datos.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));
const target = resolve(workspaceRoot, 'projects/showcase/documentation.json');

/** Las secciones que alguien busca. Las cinco primeras tienen que existir. */
const KEPT_SECTIONS = ['components', 'directives', 'pipes', 'injectables', 'classes'];
/** De `miscellaneous`, lo único que se consulta. */
const KEPT_MISC = ['enumerations', 'typealiases'];
/**
 * Campos de cada entrada que no lee ninguno de los dos consumidores. Es una
 * lista de lo que se saca, no de lo que se deja: si Compodoc agrega un campo
 * nuevo, entra solo y no se pierde nada sin querer.
 */
const DROPPED_FIELDS = [
  'sourceCode',
  'templateData',
  'styleUrlsData',
  'stylesData',
  'styleUrls',
  'styleUrl',
  'styles',
  'templateUrl',
  'assetsDirs',
  'relationships',
  'coverageIgnore',
  'templateVariables',
  'entryComponents',
  'hostBindings',
  'hostListeners',
];

const before = readFileSync(target, 'utf8');
const doc = JSON.parse(before);

const prune = (entry) => {
  const next = { ...entry };
  for (const field of DROPPED_FIELDS) {
    delete next[field];
  }
  return next;
};

const pruned = {};
for (const section of KEPT_SECTIONS) {
  pruned[section] = (doc[section] ?? []).map(prune);
}
pruned.miscellaneous = Object.fromEntries(
  KEPT_MISC.map((key) => [key, doc.miscellaneous?.[key] ?? []]),
);

const after = JSON.stringify(pruned);
writeFileSync(target, after);

const kb = (text) => (Buffer.byteLength(text) / 1024).toFixed(0);
const dropped = Object.keys(doc).filter((key) => !(key in pruned));
console.log(
  `Compodoc podado: ${kb(before)} kB -> ${kb(after)} kB ` +
    `(${pruned.components.length} componentes; fuera: ${dropped.join(', ') || 'nada'})`,
);
