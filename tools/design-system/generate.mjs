// Writes the files of the ArgFit UI Claude Design System into
// dist/design-system/project. Everything comes from the repository: run
// `pnpm build:libs` first, then `pnpm generate:design-system`.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { bundleComponents } from './bundle.mjs';
import { PREVIEWS } from './previews.mjs';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));
const outputRoot = resolve(workspaceRoot, 'dist/design-system');
const project = join(outputRoot, 'project');
const catalog = JSON.parse(readFileSync(resolve(workspaceRoot, 'tools/mcp/argfit-catalog.json'), 'utf8'));
const fontsRoot = resolve(workspaceRoot, 'projects/argfit-ui-docs/public/fonts');

const FONTS = [
  { family: 'Zalando Sans Expanded', file: 'zalando-sans-expanded-latin.woff2', weight: '400 800' },
  { family: 'Outfit', file: 'outfit-latin.woff2', weight: '400 800' },
  { family: 'JetBrains Mono', file: 'jetbrains-mono-latin.woff2', weight: '400 700' },
];

const USAGE = {
  'af-bg-main': 'Page background.',
  'af-bg-surface': 'Cards, panels and tables.',
  'af-bg-elevated': 'Dialogs, popovers and menus.',
  'af-text-main': 'Primary text.',
  'af-text-muted': 'Secondary text.',
  'af-text-soft': 'Hints and metadata, never body copy.',
  'af-primary': 'Main action, selection and focus.',
  'af-border': 'Default separators and outlines.',
};

const write = (path, content) => {
  const file = join(project, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content, 'utf8');
};

rmSync(outputRoot, { recursive: true, force: true });
mkdirSync(project, { recursive: true });

// ---- tokens: what the page can show goes to tokens.json, the rest to bundle.css.
const isColor = (value) => /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([^()]*\))$/i.test(value);
const placed = new Set();
const entry = (token, value) => {
  const name = token.name.slice(2);
  placed.add(token.name);
  return { name, value, ...(USAGE[name] ? { usage: USAGE[name] } : {}) };
};
const perTheme = (token) =>
  token.values.dark === token.values.light
    ? token.values.dark
    : { dark: token.values.dark, light: token.values.light };

const colors = catalog.tokens
  .filter((token) => isColor(token.values.dark) && isColor(token.values.light))
  .map((token) => entry(token, perTheme(token)));
const byPrefix = (prefix) =>
  catalog.tokens.filter((token) => token.name.startsWith(prefix)).map((token) => entry(token, token.values.dark));
const shadows = catalog.tokens
  .filter((token) => token.name.includes('shadow') && !placed.has(token.name))
  .map((token) => entry(token, perTheme(token)));
const value = (name) => catalog.tokens.find((token) => token.name === name).values.dark;
const textStyles = (family, sizes, fontWeight, lineHeight) =>
  sizes.map((size) => ({ name: `${family}-${size}`, fontSize: value(`--af-text-${size}`), fontWeight, lineHeight }));

write(
  'tokens.json',
  `${JSON.stringify(
    {
      name: 'ArgFit UI',
      version: 1,
      color: { themes: [{ id: 'dark', name: 'Dark' }, { id: 'light', name: 'Light' }], tokens: colors },
      type: {
        fonts: FONTS.map(({ family, file, weight }) => ({ family, file: `fonts/${file}`, weight })),
        families: {
          display: value('--af-font-display'),
          body: value('--af-font-body'),
          mono: value('--af-font-mono'),
        },
        groups: [
          { name: 'Display', family: 'display', styles: textStyles('display', ['2xl', '3xl', '4xl', '5xl', '6xl'], 700, 1.15) },
          { name: 'Text', family: 'body', styles: textStyles('body', ['xs', 'sm', 'base', 'lg', 'xl'], 400, 1.5) },
        ],
      },
      spacing: { tokens: byPrefix('--af-space-') },
      radius: { tokens: byPrefix('--af-radius-') },
      shadow: { tokens: shadows },
    },
    null,
    2,
  )}\n`,
);

for (const { file } of FONTS) {
  mkdirSync(join(project, 'fonts'), { recursive: true });
  copyFileSync(join(fontsRoot, file), join(project, 'fonts', file));
}

const rest = catalog.tokens.filter((token) => !placed.has(token.name));
const declarations = (theme, tokens) => tokens.map((token) => `  ${token.name}: ${token.values[theme]};`).join('\n');
write(
  'components/bundle.css',
  `:root {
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

// ---- components: one card per public component, live preview for the bundled ones.
const folder = (component) => component.name.replace(/^Af/, '');
const live = new Set(Object.keys(PREVIEWS));
const members = (title, list) =>
  list.length === 0
    ? ''
    : `\n## ${title}\n\n| Name | Type | Required | Description |\n| --- | --- | --- | --- |\n${list
        .map((member) => `| \`${member.name}\` | \`${member.type.replaceAll('|', '\\|')}\` | ${member.required ? 'yes' : 'no'} | ${member.description.replaceAll('|', '\\|')} |`)
        .join('\n')}\n`;

for (const component of catalog.components) {
  const types = catalog.types.filter((type) => component.typeNames.includes(type.name));
  write(
    `components/${folder(component)}/README.md`,
    `# ${folder(component)}

${component.description}

${live.has(folder(component)) ? `Live: \`ArgFit.${folder(component)}\` (React) or \`ArgFit.mount(element, '${folder(component)}', props)\`.` : 'Not in the bundle yet: draw it from this card and the tokens.'}

Use it for: ${component.useWhen.join('; ')}.
Avoid it for: ${component.avoidWhen.join('; ')}.
${members('Inputs', component.api.inputs)}${members('Outputs', component.api.outputs)}${
      types.length > 0 ? `\n## Types\n\n\`\`\`ts\n${types.map((type) => type.declaration).join('\n\n')}\n\`\`\`\n` : ''
    }
## Angular example

\`\`\`html
${component.example.template}
\`\`\`
`,
  );
}
for (const [name, html] of Object.entries(PREVIEWS)) write(`components/${name}/preview.html`, html);
await bundleComponents(join(project, 'components/bundle.js'));

// ---- brand book, cover and index.
const categories = [...new Set(catalog.components.map((component) => component.category))].sort();
write(
  'README.md',
  `# ArgFit UI

Design system of ArgFit: sports performance products used on desktop dashboards and on phones at the pitch. Generated from the repository (version ${catalog.library.version}); change it there, not here.

## Visual foundations

- Dark is the primary theme and light is fully supported. Colour only through \`--af-*\` tokens, never raw hex.
- Page \`--af-bg-main\`, surfaces \`--af-bg-surface\`, overlays \`--af-bg-elevated\`, separators \`--af-border\`.
- \`--af-primary\` marks the main action, selection and focus. One primary action per view.
- Headings use Zalando Sans Expanded, text uses Outfit, figures and code use JetBrains Mono.
- Spacing follows \`--af-space-*\` and corners \`--af-radius-*\`.

## Content

- Product copy is in Spanish. Name the action with a verb ("Guardar sesión"), not "Aceptar".
- Empty, loading and error states are part of every data view.

## Components

Use the ArgFit component before drawing your own. ${[...live].join(', ')} are live in \`components/bundle.js\` (namespace \`ArgFit\`):

\`\`\`js
// plain DOM: inputs by name, outputs as onName callbacks; returns { update, destroy }
ArgFit.mount(element, 'Button', { variant: 'secondary', onPressed: () => {} });
// React
React.createElement(ArgFit.Button, { variant: 'secondary' }, 'Cancelar');
\`\`\`

Limits of the live bundle: custom \`ng-template\` cells and slots of DataTable cannot be supplied from outside Angular.

Every component has a card under \`components/<Name>/README.md\`:

${categories.map((category) => `- **${category}:** ${catalog.components.filter((component) => component.category === category).map(folder).join(', ')}`).join('\n')}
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
      lastChange: { by: 'ArgFit UI repository', at: new Date().toISOString(), via: 'generate:design-system', note: catalog.library.version },
    },
    null,
    2,
  )}\n`,
);
console.log(`Design system written to ${project}: ${colors.length} colors, ${catalog.components.length} component cards, ${live.size} live.`);
