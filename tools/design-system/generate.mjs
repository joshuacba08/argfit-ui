// Writes the files of the ArgFit UI Claude Design System into
// dist/design-system/project. Everything comes from the repository: run
// `pnpm build:libs` first, then `pnpm generate:design-system`.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bundleComponents } from './bundle.mjs';
import { PREVIEWS, renderPreview } from './previews.mjs';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));
const outputRoot = resolve(workspaceRoot, 'dist/design-system');
const project = join(outputRoot, 'project');
const catalog = JSON.parse(readFileSync(resolve(workspaceRoot, 'tools/mcp/argfit-catalog.json'), 'utf8'));
const fontsRoot = resolve(workspaceRoot, 'projects/argfit-ui-docs/public/fonts');
const BACKSLASH = String.fromCharCode(92);
const cell = (text) => text.replaceAll('|', `${BACKSLASH}|`).replaceAll('\n', ' ');

const FONTS = [
  { family: 'Zalando Sans Expanded', file: 'zalando-sans-expanded-latin.woff2', weight: '400 800' },
  { family: 'Outfit', file: 'outfit-latin.woff2', weight: '400 800' },
  { family: 'JetBrains Mono', file: 'jetbrains-mono-latin.woff2', weight: '400 700' },
];

const write = (path, content) => {
  const file = join(project, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content, 'utf8');
};

rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(project, { recursive: true });

// ---- where each token is used: the components whose sources name it.
const usedBy = new Map();
const scan = (directory) => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) scan(path);
    else if (/\.(scss|css|html|ts)$/.test(entry.name) && !/\.(spec|stories)\.ts$/.test(entry.name)) {
      const component = path.split(sep).join('/').split('/components/')[1].split('/')[0];
      for (const name of new Set(readFileSync(path, 'utf8').match(/--af-[a-z0-9_-]+/g) ?? [])) {
        if (!usedBy.has(name)) usedBy.set(name, new Set());
        usedBy.get(name).add(component);
      }
    }
  }
};
for (const library of ['desktop', 'mobile', 'adaptive']) scan(resolve(workspaceRoot, `projects/argfit-ui-${library}/src/lib/components`));
const pascal = (kebab) => kebab.replace(/(^|-)([a-z])/g, (_, __, letter) => letter.toUpperCase());
const publicNames = new Set(catalog.components.map((component) => component.name.replace(/^Af/, '')));
const usedNote = (name) => {
  const components = [...(usedBy.get(`--${name}`) ?? [])].map(pascal).filter((component) => publicNames.has(component)).sort();
  if (components.length === 0) return 'Ningún componente lo usa hoy.';
  const shown = components.slice(0, 6).join(', ');
  return `Lo usan ${shown}${components.length > 6 ? ` y ${components.length - 6} más` : ''}.`;
};

// ---- contrast (WCAG 2), so the notes state the real ratio of each theme.
const tokenValue = (name, theme) => catalog.tokens.find((token) => token.name === `--${name}`)?.values[theme];
const luminance = (hex) => {
  const digits = hex.slice(1).length === 3 ? [...hex.slice(1)].map((digit) => digit + digit).join('') : hex.slice(1, 7);
  const [r, g, b] = [0, 2, 4]
    .map((index) => parseInt(digits.slice(index, index + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (foreground, background, theme) => {
  const [high, low] = [luminance(tokenValue(foreground, theme)), luminance(tokenValue(background, theme))].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};
const ratio = (value) => `${value.toFixed(1).replace('.', ',')}:1`;
const lowest = (foreground, backgrounds) =>
  Math.min(...['dark', 'light'].flatMap((theme) => backgrounds.map((background) => contrast(foreground, background, theme))));
const READING_GROUNDS = ['af-bg-main', 'af-bg-surface', 'af-bg-elevated'];
const textNote = (role, name) =>
  `${role} Sobre \`bg-main\`, \`bg-surface\` y \`bg-elevated\`: ${ratio(lowest(name, READING_GROUNDS))} como mínimo en los dos temas.`;
const asTextNote = (name) => {
  const dark = contrast(name, 'af-bg-surface', 'dark');
  const light = contrast(name, 'af-bg-surface', 'light');
  if (Math.min(dark, light) >= 4.5) return `Como texto sobre \`bg-surface\`: ${ratio(dark)} en oscuro, ${ratio(light)} en claro.`;
  return `Como texto sobre \`bg-surface\` da ${ratio(dark)} en oscuro y ${ratio(light)} en claro: donde no llega a 4,5:1 úsalo como relleno, borde o icono, con el texto en \`text-main\`.`;
};

const STATUS = { success: 'correcto', warning: 'advertencia', danger: 'error o acción destructiva', info: 'información' };
const EVENTS = { training: 'entrenamiento', match: 'partido', gym: 'gimnasio', video: 'video', medical: 'médico', neutral: 'otros' };
const SCALES = { primary: 'de marca', accent: 'de acento', neutral: 'neutra' };
const CHART = {
  grid: 'Rejilla de los gráficos.',
  axis: 'Ejes de los gráficos.',
  label: 'Etiquetas de ejes y leyendas.',
  primary: 'Serie principal de un gráfico.',
  accent: 'Segunda serie de un gráfico.',
  success: 'Serie o umbral favorable.',
  warning: 'Serie o umbral de advertencia.',
  danger: 'Serie o umbral crítico.',
  'tooltip-bg': 'Fondo del tooltip de los gráficos.',
  'tooltip-border': 'Borde del tooltip de los gráficos.',
  'tooltip-text': 'Texto del tooltip de los gráficos.',
  track: 'Pista vacía de barras y anillos.',
  'fill-soft': 'Área bajo una línea.',
};
const ROLES = {
  'af-bg-main': 'Fondo de la página.',
  'af-bg-surface': 'Tarjetas, paneles y tablas.',
  'af-bg-elevated': 'Diálogos, popovers, menús y cajones: lo que flota sobre la página.',
  'af-bg-overlay': 'Velo detrás de diálogos y cajones.',
  'af-bg-interactive': 'Filas, opciones y controles al pasar el puntero o al estar activos.',
  'af-text-main': textNote('Texto principal.', 'af-text-main'),
  'af-text-muted': textNote('Texto secundario y etiquetas.', 'af-text-muted'),
  'af-text-soft': textNote('Pistas, metadatos y horas; nunca texto de lectura.', 'af-text-soft'),
  'af-text-disabled': `Texto de controles deshabilitados. Queda bajo 4,5:1 a propósito (${ratio(contrast('af-text-disabled', 'af-bg-surface', 'light'))} en claro): nada que haya que leer.`,
  'af-text-inverse': 'Texto sobre superficies invertidas, cuyo fondo es `text-main`.',
  'af-primary': `Acción principal, selección y foco. ${asTextNote('af-primary')}`,
  'af-primary-hover': 'Relleno de la acción principal al pasar el puntero.',
  'af-primary-active': 'Relleno de la acción principal al presionarla.',
  'af-primary-soft': 'Fondo tenue de lo seleccionado o resaltado.',
  'af-primary-contrast': `Texto e iconos sobre un relleno \`primary\` (${ratio(contrast('af-primary-contrast', 'af-primary', 'dark'))}).`,
  'af-accent': `Segundo color de la marca, para datos y eventos destacados; no para acciones. ${asTextNote('af-accent')}`,
  'af-accent-hover': 'Relleno de acento al pasar el puntero.',
  'af-accent-soft': 'Fondo tenue de acento.',
  'af-secondary': 'Relleno de la acción secundaria de los diálogos.',
  'af-secondary-hover': 'Acción secundaria al pasar el puntero.',
  'af-danger-hover': 'Acción destructiva al pasar el puntero.',
  'af-danger-soft': 'Fondo tenue de error.',
  'af-border': 'Separadores y contornos por defecto.',
  'af-border-soft': 'Separadores tenues dentro de una superficie: filas, secciones.',
  'af-border-strong': 'Contornos que tienen que verse: campos, casillas, tarjetas sobre la página.',
  'af-border-focus': `Borde del control con foco: ${ratio(contrast('af-border-focus', 'af-bg-surface', 'dark'))} en oscuro y ${ratio(contrast('af-border-focus', 'af-bg-surface', 'light'))} en claro sobre \`bg-surface\`.`,
  'af-input-bg': 'Fondo de los campos de texto.',
  'af-input-border': 'Contorno de los campos de texto.',
  'af-card-bg': 'Fondo de Card.',
  'af-card-border': 'Borde de Card.',
  'af-calendar-surface': 'Fondo del calendario.',
  'af-calendar-surface-elevated': 'Celdas y paneles elevados del calendario.',
  'af-calendar-grid-line': 'Líneas de la grilla del calendario.',
  'af-calendar-today-bg': 'Fondo del día de hoy.',
  'af-calendar-selection-bg': 'Fondo del rango seleccionado.',
  'af-calendar-now': 'Línea de la hora actual.',
  'af-scrollbar-thumb': 'Barra de desplazamiento.',
  'af-shadow-xs': 'Elevación mínima.',
  'af-shadow-sm': 'Tarjetas y tablas que se separan apenas de la página.',
  'af-shadow-md': 'Tarjetas que se arrastran o flotan.',
  'af-shadow-lg': 'Diálogos, cajones y paneles flotantes.',
  'af-shadow-xl': 'La capa más alta: paleta de comandos.',
  'af-shadow-glow': 'Halo de `primary` para destacar lo activo.',
  'af-shadow-glow-accent': 'Halo de acento.',
  'af-card-shadow': 'Sombra de Card.',
  'af-radius-xs': 'Marcas pequeñas dentro de una grilla.',
  'af-radius-sm': 'Casillas, chips y celdas.',
  'af-radius-md': 'Botones, badges y campos.',
  'af-radius-lg': 'Tarjetas y paneles.',
  'af-radius-xl': 'Superficies grandes: diálogos, cajones, contenedores.',
  'af-radius-2xl': 'Listas desplegables y superficies sueltas.',
  'af-radius-pill': 'Forma de píldora: badges, avatares, botones redondos.',
};
const role = (name) => {
  if (ROLES[name]) return ROLES[name];
  let match;
  if ((match = name.match(/^af-color-(primary|accent|neutral)-(\d+)$/)))
    return `Paso ${match[2]} de la escala ${SCALES[match[1]]}. Es la base de los tokens semánticos: en una pantalla usa \`primary\`, \`bg-*\` y \`text-*\`.`;
  if ((match = name.match(/^af-(success|warning|danger|info)$/))) return `Estado de ${STATUS[match[1]]}. ${asTextNote(name)}`;
  if ((match = name.match(/^af-(success|warning|danger|info)-(light|dark)$/)))
    return `Variante ${match[2] === 'light' ? 'clara' : 'oscura'} del estado de ${STATUS[match[1]]}.`;
  if ((match = name.match(/^af-event-([a-z]+)-(accent|bg|border)$/)))
    return `Eventos de ${EVENTS[match[1]]} en el calendario: ${{ accent: 'marca, icono y texto destacado', bg: 'fondo', border: 'borde' }[match[2]]}.`;
  if ((match = name.match(/^af-chart-scale-(\d)$/))) return `Paso ${match[1]} de la escala secuencial de los gráficos (intensidades, mapas de calor).`;
  if ((match = name.match(/^af-chart-(.+)$/))) return CHART[match[1]];
  if ((match = name.match(/^af-surface-(\d)$/))) return `Superficie de nivel ${match[1]}, para separar capas anidadas sin borde.`;
  if ((match = name.match(/^af-space-(.+)$/))) return `Espacio ${match[1].replace('_', ',')}.`;
  if ((match = name.match(/^af-leading-(.+)$/))) return `Interlineado ${match[1]}.`;
  if ((match = name.match(/^af-tracking-(.+)$/))) return `Espaciado entre letras ${match[1]}.`;
  if ((match = name.match(/^af-font-weight-(.+)$/))) return `Peso ${match[1]}.`;
  if ((match = name.match(/^af-button-(.+)$/))) return `Medida del botón: ${match[1]}.`;
  if ((match = name.match(/^af-calendar-(.+)$/))) return `Medida del calendario: ${match[1]}.`;
  if ((match = name.match(/^af-breakpoint-(.+)$/))) return `Corte de pantalla ${match[1]}. Hasta \`breakpoint-mobile\` los componentes usan su versión móvil.`;
  return '';
};
const usage = (name) => [role(name), usedNote(name)].filter(Boolean).join(' ');

// ---- tokens: what the page can show goes to tokens.json, the rest to bundle.css.
const isColor = (value) => /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([^()]*\))$/i.test(value);
const placed = new Set();
const entry = (token, value) => {
  const name = token.name.slice(2);
  placed.add(token.name);
  return { name, value, usage: usage(name) };
};
const perTheme = (token) =>
  token.values.dark === token.values.light ? token.values.dark : { dark: token.values.dark, light: token.values.light };
const matching = (pattern) => catalog.tokens.filter((token) => pattern.test(token.name));
const family = (pattern) => matching(pattern).map((token) => entry(token, token.values.dark));

const colors = catalog.tokens
  .filter((token) => isColor(token.values.dark) && isColor(token.values.light))
  .map((token) => entry(token, perTheme(token)));
const shadows = matching(/shadow/)
  .filter((token) => !placed.has(token.name))
  .map((token) => entry(token, perTheme(token)));
const value = (name) => tokenValue(name.slice(2), 'dark');
const style = (name, size, fontWeight, lineHeight, use, extra = {}) => ({
  name,
  fontSize: value(`--af-text-${size}`),
  fontWeight,
  lineHeight: Number(value(`--af-leading-${lineHeight}`)),
  usage: use,
  ...extra,
});

const system = {
      name: 'ArgFit UI',
      version: 1,
      color: { themes: [{ id: 'dark', name: 'Oscuro' }, { id: 'light', name: 'Claro' }], tokens: colors },
      type: {
        fonts: FONTS.map(({ family: name, file, weight }) => ({ family: name, file: `fonts/${file}`, weight })),
        families: { display: value('--af-font-display'), body: value('--af-font-body'), mono: value('--af-font-mono') },
        groups: [
          {
            name: 'Títulos',
            family: 'display',
            styles: [
              style('display-6xl', '6xl', 700, 'tight', 'Cifra o título de portada; uno por pantalla.', { sample: 'ArgFit UI' }),
              style('display-4xl', '4xl', 700, 'tight', 'Título de página.', { sample: 'Plantel 2026' }),
              style('display-2xl', '2xl', 700, 'tight', 'Título de sección.', { sample: 'Carga semanal' }),
              style('display-xl', 'xl', 600, 'snug', 'Título de tarjeta y de diálogo.', { sample: 'Publicar entrenamiento' }),
            ],
          },
          {
            name: 'Texto',
            family: 'body',
            styles: [
              style('body-lg', 'lg', 400, 'normal', 'Texto destacado y entradillas.'),
              style('body-base', 'base', 400, 'normal', 'Texto de lectura.'),
              style('body-sm', 'sm', 400, 'normal', 'Celdas, campos y texto de controles.'),
              style('label-sm', 'sm', 600, 'snug', 'Etiquetas de campos y botones.'),
              style('caption-xs', 'xs', 400, 'normal', 'Pistas, metadatos y horas, en `text-soft`.'),
              style('overline-xs', 'xs', 600, 'snug', 'Encabezados de columna y antetítulos, en mayúsculas.', {
                letterSpacing: value('--af-tracking-wider'),
              }),
            ],
          },
          {
            name: 'Cifras',
            family: 'mono',
            styles: [
              style('mono-base', 'base', 500, 'normal', 'Cifras que se comparan en columna.', { sample: '428 AU · 1.240 min' }),
              style('mono-sm', 'sm', 400, 'normal', 'Código e identificadores.', { sample: 'af-bg-surface' }),
            ],
          },
        ],
      },
      spacing: { tokens: family(/^--af-space-/) },
      radius: { tokens: family(/^--af-radius-/) },
      shadow: { tokens: shadows },
      size: { tokens: family(/^--af-(button-|breakpoint-|calendar-(slot-height|time-axis))/) },
      lineHeight: { tokens: family(/^--af-leading-/) },
      letterSpacing: { tokens: family(/^--af-tracking-/) },
      fontWeight: { tokens: family(/^--af-font-weight-/) },
};
write('tokens.json', `${JSON.stringify(system, null, 2)}\n`);

// tokens.css, as the page would compile it: whatever loads the system outside its own
// page (a design canvas) gets every value and the fonts from this one file.
const themed = [...system.color.tokens, ...system.shadow.tokens];
const inTheme = (token, theme) => (typeof token.value === 'string' ? token.value : token.value[theme]);
const themeBlock = (theme) => themed.map((token) => `  --${token.name}: ${inTheme(token, theme)};`).join('\n');
const plain = ['spacing', 'radius', 'size', 'lineHeight', 'letterSpacing', 'fontWeight'].flatMap((key) => system[key].tokens);
const textClasses = system.type.groups.flatMap((group) =>
  group.styles.map((item) => {
    const spacing = item.letterSpacing ? ` letter-spacing: ${item.letterSpacing};` : '';
    return `.${item.name} { font-family: var(--font-${group.family}); font-size: ${item.fontSize}; font-weight: ${item.fontWeight}; line-height: ${item.lineHeight};${spacing} }`;
  }),
);
const fontFaces = FONTS.map(
  ({ family: name, file, weight }) =>
    `@font-face { font-family: "${name}"; src: url("fonts/${file}") format("woff2"); font-weight: ${weight}; font-display: swap; }`,
);
write(
  'tokens.css',
  `/* ArgFit UI — generated from tokens.json */
${fontFaces.join('\n')}
:root, [data-theme="dark"] {
${themeBlock('dark')}
}
[data-theme="light"] {
${themeBlock('light')}
}
:root {
${plain.map((token) => `  --${token.name}: ${token.value};`).join('\n')}
${Object.entries(system.type.families).map(([key, stack]) => `  --font-${key}: ${stack};`).join('\n')}
}
${textClasses.join('\n')}
`,
);

for (const { file } of FONTS) {
  mkdirSync(join(project, 'fonts'), { recursive: true });
  copyFileSync(join(fontsRoot, file), join(project, 'fonts', file));
}

// bundle.css: Ionic's base sheet, as an ArgFit app loads it (not structure.css, which
// pins the body and would stop a page from scrolling), and the tokens not in tokens.json.
const ionicCore = readFileSync(resolve(workspaceRoot, 'node_modules/@ionic/angular/css/core.css'), 'utf8').trim();
const rest = catalog.tokens.filter((token) => !placed.has(token.name));
const declarations = (theme, tokens) => tokens.map((token) => `  ${token.name}: ${token.values[theme]};`).join('\n');
write(
  'components/bundle.css',
  `${ionicCore}
:root {
${declarations('dark', rest)}
}
[data-theme='light'] {
${declarations('light', rest.filter((token) => token.values.light !== token.values.dark))}
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--af-bg-main);
  color: var(--af-text-main);
  font-family: var(--af-font-body);
  font-size: var(--af-text-base);
  line-height: var(--af-leading-normal);
}
h1, h2, h3, h4 { font-family: var(--af-font-display); }
`,
);

// ---- components: one card per public component; all are live in the bundle.
const folder = (component) => component.name.replace(/^Af/, '');
const callback = (name) => `on${name[0].toUpperCase()}${name.slice(1)}`;
const ICON_TYPES = new Set(['AfBuiltInIconName']);
const iconNames = [...catalog.types.find((type) => type.name === 'AfBuiltInIconName').declaration.matchAll(/'([a-z0-9-]+)'/g)].map(
  (match) => match[1],
);
const table = (title, header, rows) =>
  rows.length === 0 ? '' : `\n## ${title}\n\n| ${header.join(' | ')} |\n| ${header.map(() => '---').join(' | ')} |\n${rows.map((cells) => `| ${cells.join(' | ')} |`).join('\n')}\n`;
const described = (list) => list.some((member) => member.description);
const sentence = (items) => `${items.map((item) => item.trim().replace(/\.$/, '')).join('; ')}.`;

for (const component of catalog.components) {
  const name = folder(component);
  const { inputs, outputs } = component.api;
  const types = catalog.types.filter((type) => component.typeNames.includes(type.name) && !ICON_TYPES.has(type.name));
  const slots = (component.directives ?? []).filter((directive) => directive.selector.startsWith('['));
  const templates = (component.directives ?? []).filter((directive) => directive.selector.startsWith('ng-template'));
  const twoWay = outputs.filter((output) => output.name.endsWith('Change') && inputs.some((input) => input.name === output.name.slice(0, -6)));
  write(
    `components/${name}/README.md`,
    `# ${name}

${component.description}

- **Úsalo para:** ${sentence(component.useWhen)}
- **Evítalo para:** ${sentence(component.avoidWhen)}${component.related?.length ? `\n- **Relacionados:** ${component.related.map((related) => related.replace(/^Af/, '')).join(', ')}.` : ''}

## Uso en vivo

\`ArgFit.mount(elemento, '${name}', props)\` en el DOM, o \`<ArgFit.${name} {...props}>\` en React. Las entradas van por nombre y cada salida como \`on<Salida>\`.${
      twoWay.length
        ? ` ${twoWay.map((output) => `\`${output.name}\` actualiza \`${output.name.slice(0, -6)}\``).join(', ')} sin que hagas nada; \`update(props)\` manda sobre eso.`
        : ''
    }${PREVIEWS[name] ? '' : ' Todavía no tiene vista de ejemplo en este sistema.'}
${table(
  'Entradas',
  ['Nombre', 'Tipo', 'Por defecto', ...(described(inputs) ? ['Descripción'] : [])],
  inputs.map((input) => [
    `\`${input.name}\`${input.required ? ' (obligatoria)' : ''}`,
    `\`${cell(input.type)}\``,
    input.defaultValue ? `\`${cell(input.defaultValue)}\`` : '',
    ...(described(inputs) ? [cell(input.description)] : []),
  ]),
)}${table(
      'Salidas',
      ['Callback', 'Valor', ...(described(outputs) ? ['Descripción'] : [])],
      outputs.map((output) => [`\`${callback(output.name)}\``, `\`${cell(output.type)}\``, ...(described(outputs) ? [cell(output.description)] : [])]),
    )}${
      slots.length || templates.length
        ? `\n## Contenido\n\n${[
            ...slots.map((slot) => `- Un hijo con el atributo \`${slot.selector.slice(1, -1)}\` va a su lugar en el componente.`),
            ...templates.map((template) => `- \`${template.selector}\` es una plantilla de Angular: fuera de Angular no se puede dar.`),
          ].join('\n')}\n`
        : ''
    }${
      types.length > 0
        ? `\n## Tipos\n\n\`\`\`ts\n${types.map((type) => type.declaration).join('\n\n')}\n\`\`\`\n${
            component.typeNames.includes('AfBuiltInIconName') ? '\nLos nombres de icono están en el README, en Iconografía.\n' : ''
          }`
        : ''
    }
## Ejemplo en Angular

\`\`\`html
${component.example.template}
\`\`\`
`,
  );
  if (PREVIEWS[name]) write(`components/${name}/preview.html`, renderPreview(component.category, PREVIEWS[name]));
}
const unknownPreviews = Object.keys(PREVIEWS).filter((name) => !catalog.components.some((component) => folder(component) === name));
if (unknownPreviews.length) throw new Error(`Previews of components not in the catalog: ${unknownPreviews.join(', ')}`);

// index.d.ts: the props of every component, as documentation for readers and tools.
const exported = (declaration) => declaration.replace(/^(interface|type|enum|declare|const|class)\b/, 'export $1');
const propsOf = (component) => {
  const { inputs, outputs } = component.api;
  const lines = [
    ...inputs.map((input) => `${input.description ? `  /** ${input.description} */\n` : ''}  ${input.name}${input.required ? '' : '?'}: ${input.type};`),
    ...outputs.map((output) => `  ${callback(output.name)}?: (value: ${output.type}) => void;`),
    '  children?: unknown;',
  ];
  return `/** ${component.description} */\nexport interface ${folder(component)}Props {\n${lines.join('\n')}\n}`;
};
write(
  'components/index.d.ts',
  `// ArgFit UI ${catalog.library.version}: the props of the components in bundle.js.
// Inputs by name; each output as an on<Output> callback.

${catalog.types.map((type) => exported(type.declaration)).join('\n\n')}

${catalog.components.map(propsOf).join('\n\n')}

export interface ArgFitComponents {
${catalog.components.map((component) => `  ${folder(component)}: ${folder(component)}Props;`).join('\n')}
}

export interface ArgFitHandle<P> {
  update(props: P): void;
  destroy(): void;
}

/** Renders a component into host. Children already in host are projected. */
export declare function mount<N extends keyof ArgFitComponents>(
  host: Element,
  name: N,
  props?: ArgFitComponents[N],
  children?: Node[],
): ArgFitHandle<ArgFitComponents[N]>;
`,
);

await bundleComponents(join(project, 'components/bundle.js'), catalog);

// ---- brand book, cover and index.
const categories = [...new Set(catalog.components.map((component) => component.category))].sort();
const pair = (foreground, background) =>
  `| \`${foreground}\` sobre \`${background}\` | ${ratio(contrast(`af-${foreground}`, `af-${background}`, 'dark'))} | ${ratio(contrast(`af-${foreground}`, `af-${background}`, 'light'))} |`;
write(
  'README.md',
  `ArgFit UI es el sistema de los productos de rendimiento deportivo de ArgFit: tableros en el escritorio y teléfonos en la cancha. Cada componente tiene una versión de escritorio y otra móvil, y elige sola según el ancho.

## Contenido

- La interfaz está en español y trata de tú: "Añade la primera jugadora al equipo.", "Revisa la conexión e inténtalo de nuevo."
- Las acciones son verbos que dicen qué pasa: "Crear sesión", "Publicar entrenamiento", "Confirmar alta". Nada de "Aceptar" ni "OK".
- Las etiquetas son cortas y en minúscula salvo la inicial: "Carga semanal", "Posición", "Minutos".
- Los vacíos explican qué falta y cómo seguir: "Sin estructura definida" con "Añade la primera unidad organizativa.".
- Los errores dicen qué falló y, si se puede, qué hacer: "No se pudo cargar el organigrama", "Revisa la conexión e inténtalo de nuevo."
- Las cifras llevan su unidad y su referencia: "428 AU", "Objetivo 380–450".
- Sin emojis.

## Temas

- Oscuro es el tema principal; claro está completo. El tema lo decide la página con \`data-theme="dark"\` o \`"light"\` en \`<html>\`, y los componentes en vivo lo siguen.
- Todo color sale de un token \`--af-*\`; nunca un hexadecimal suelto.

## Color

- La página es \`bg-main\`; tarjetas, paneles y tablas son \`bg-surface\`; diálogos, menús y cajones, \`bg-elevated\`. El velo detrás de un diálogo es \`bg-overlay\`.
- El texto va en tres niveles: \`text-main\` para leer, \`text-muted\` para etiquetas y texto secundario, \`text-soft\` para pistas y metadatos.
- \`primary\` marca la acción principal, la selección y el foco: una acción principal por vista. El texto sobre un relleno \`primary\` va en \`primary-contrast\`.
- \`accent\` destaca datos y eventos, nunca acciones.
- Los estados son \`success\`, \`warning\`, \`danger\` e \`info\`, siempre con una palabra o un icono además del color.
- Los separadores son \`border-soft\` dentro de una superficie y \`border\` entre superficies; \`border-strong\` para contornos de controles.
- Cada tipo de evento del calendario tiene su trío \`event-<tipo>-accent\`, \`-bg\` y \`-border\` (entrenamiento, partido, gimnasio, video, médico, otros).
- Los gráficos usan \`chart-*\`: series \`chart-primary\` y \`chart-accent\`, umbrales \`chart-success\`, \`chart-warning\` y \`chart-danger\`, intensidades \`chart-scale-0\` a \`chart-scale-5\`.

Contraste medido (WCAG 2):

| Par | Oscuro | Claro |
| --- | --- | --- |
${[
  ['text-main', 'bg-main'],
  ['text-main', 'bg-surface'],
  ['text-muted', 'bg-surface'],
  ['text-soft', 'bg-surface'],
  ['primary-contrast', 'primary'],
  ['primary', 'bg-surface'],
  ['success', 'bg-surface'],
  ['warning', 'bg-surface'],
  ['danger', 'bg-surface'],
  ['accent', 'bg-surface'],
]
  .map(([foreground, background]) => pair(foreground, background))
  .join('\n')}

En claro, \`primary\`, \`success\`, \`warning\`, \`danger\` y \`accent\` no llegan a 4,5:1 sobre blanco: ahí se usan como relleno, borde o icono, con el texto en \`text-main\`. Es la paleta de la marca tal como está en el código; no la retoques en un diseño.

## Tipografía

- Títulos en Zalando Sans Expanded (\`--font-display\`), texto en Outfit (\`--font-body\`), cifras y código en JetBrains Mono (\`--font-mono\`).
- Los estilos de esta página usan los tamaños \`--af-text-*\`, los pesos \`--af-font-weight-*\` y los interlineados \`--af-leading-*\` del código.

## Espacio, forma y elevación

- El espacio sale de \`--af-space-*\` (base de 4 px). Los componentes usan sobre todo \`space-2\`, \`space-3\` y \`space-4\`; los pasos desde \`space-6\` separan bloques.
- Esquinas: \`radius-md\` en botones, badges y campos; \`radius-lg\` en tarjetas; \`radius-xl\` en diálogos y cajones; \`radius-pill\` para píldoras.
- Sombras: \`shadow-sm\` para tarjetas, \`shadow-lg\` para lo que flota, \`shadow-xl\` sólo para la paleta de comandos.
- Movimiento: duraciones \`--af-duration-fast\` (120 ms) y \`--af-duration-normal\` (200 ms) con \`--af-ease-out\`. Sin rebotes en la interfaz de trabajo.
- Foco: anillo \`--af-focus-ring\` (3 px de \`primary\` translúcido) más el borde \`border-focus\`. Nunca quites el foco visible.
- Hasta 767,98 px de ancho (\`breakpoint-mobile\`) los componentes usan su versión móvil: decide el espacio disponible, no el dispositivo.

## Estados

- Toda vista de datos tiene cargando, vacío y error: los componentes los traen (\`loading\`, \`emptyTitle\`, \`error\`, \`state\`).
- Deshabilitado usa \`text-disabled\`.

## Iconografía

- Los iconos vienen del componente: cada entrada \`icon\` recibe uno de los nombres de la librería (trazo, estilo Lucide). No dibujes iconos propios ni uses emojis.
- Nombres disponibles: ${iconNames.map((icon) => `\`${icon}\``).join(', ')}.

## Componentes

Usa el componente de ArgFit antes de dibujar uno propio. Los ${catalog.components.length} componentes están en vivo en \`components/bundle.js\` (global \`ArgFit\`); las props de cada uno están en \`components/index.d.ts\` y su guía en \`components/<Nombre>/README.md\`.

\`\`\`js
// DOM: entradas por nombre, salidas como on<Salida>; devuelve { update, destroy }
const handle = ArgFit.mount(element, 'Button', { variant: 'secondary', onPressed: () => {} });
// React
React.createElement(ArgFit.Button, { variant: 'secondary' }, 'Cancelar');
\`\`\`

- Los controles funcionan solos: una salida \`<nombre>Change\` actualiza su entrada (\`checked\`, \`value\`, \`open\`…). Con \`update(props)\` mandas tú.
- El contenido de las ranuras va como hijo con su atributo: \`<div afCardHeader>…</div>\` dentro de Card.
- En un lienzo de diseño, carga en este orden \`tokens.css\`, \`components/bundle.css\` y \`components/bundle.js\`, y copia también \`fonts/\`. Monta con \`x-import component-from-global-scope="ArgFit.Button"\`.
- Límites: las plantillas de Angular (\`ng-template\`, como las celdas propias de DataTable o los paneles de Accordion) no se pueden dar desde fuera, y los gráficos 3D no están en el bundle.

${categories
  .map(
    (category) =>
      `- **${category}:** ${catalog.components
        .filter((component) => component.category === category)
        .map(folder)
        .join(', ')}`,
  )
  .join('\n')}
`,
);
write(
  'components/Cover/preview.html',
  `<!-- @dsCard height=288 -->
<style>
  body{margin:0;overflow:hidden} svg{display:block}
  .name{position:absolute;left:48px;bottom:68px;margin:0;font:700 72px/.95 var(--font-display);color:var(--af-text-main)}
  .line{position:absolute;left:48px;bottom:36px;margin:0;font:400 14px var(--font-body);color:var(--af-text-muted)}
  .brand{fill:var(--af-primary)} .deep{fill:var(--af-bg-elevated)} .tint{fill:var(--af-color-primary-200)}
  .accent{fill:var(--af-event-training-accent)} .dot{fill:var(--af-bg-main)} .tile{rx:var(--af-radius-lg)}
</style>
<!-- blocks: primary 192x192, elevated 128x288, primary-200 128x96; flush modular grid bleeding right.
     pattern: dot grid at a 16px step, for a precise 4px system. radius-lg. -->
<svg width="960" height="288" viewBox="0 0 960 288" aria-hidden="true">
  <rect class="brand tile" x="512" y="0" width="192" height="192"/>
  <rect class="deep tile" x="720" y="0" width="128" height="288"/>
  <rect class="tint tile" x="864" y="96" width="128" height="96"/>
  <rect class="accent tile" x="576" y="208" width="128" height="96"/>
  <g class="dot">${Array.from({ length: 25 }, (_, i) => `<circle cx="${560 + (i % 5) * 24}" cy="${48 + Math.floor(i / 5) * 24}" r="4"/>`).join('')}</g>
</svg>
<h1 class="name">ArgFit UI</h1>
<p class="line">Rendimiento deportivo, en el escritorio y en la cancha.</p>
`,
);

const author = (() => {
  try {
    return execFileSync('git', ['config', 'user.name'], { cwd: workspaceRoot, encoding: 'utf8' }).trim() || 'Claude';
  } catch {
    return 'Claude';
  }
})();
write(
  'design-system.json',
  `${JSON.stringify(
    {
      v: 3,
      layout: 'files',
      createdOnFiles: { v: 1, at: new Date().toISOString() },
      title: 'ArgFit UI',
      namespace: 'ArgFit',
      libraries: [{ name: 'react', version: '18' }, { name: 'react-dom', version: '18' }],
      sections: {},
      groups: [],
      assetGroups: {},
      blobs: {},
      docs: { readme: 'project/README.md', sections: [] },
      lastChange: { by: author, at: new Date().toISOString(), via: 'Claude Code · pnpm generate:design-system', note: `ArgFit UI ${catalog.library.version}` },
    },
    null,
    2,
  )}\n`,
);
const missing = colors.filter((token) => !token.usage).map((token) => token.name);
if (missing.length) throw new Error(`Tokens without a usage note: ${missing.join(', ')}`);
console.log(
  `Design system written to ${project}: ${colors.length} colors, ${catalog.components.length} live components, ${Object.keys(PREVIEWS).length} previews.`,
);
