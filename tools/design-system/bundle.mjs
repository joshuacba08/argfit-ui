// Bundles the published libraries into the single classic script that a Claude
// Design System loads. Requires `pnpm build:libs`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));
// esbuild and Babel are the ones the Angular CLI already installs.
const angularBuild = createRequire(
  createRequire(resolve(workspaceRoot, 'package.json')).resolve('@angular/build/package.json'),
);
const esbuild = angularBuild('esbuild');
const babel = angularBuild('@babel/core');
const { default: linker } = await import(
  pathToFileURL(
    createRequire(resolve(workspaceRoot, 'package.json')).resolve('@angular/compiler-cli/linker/babel'),
  ).href
);

const argfitPackages = (catalog) => ({
  name: 'argfit-dist',
  setup(build) {
    build.onResolve({ filter: /^argfit:registry$/ }, () => ({ path: 'registry', namespace: 'argfit' }));
    build.onLoad({ filter: /^registry$/, namespace: 'argfit' }, () => ({
      contents: registry(catalog),
      loader: 'js',
      resolveDir: workspaceRoot,
    }));
    // echarts-gl (3D charts) brings a second, complete echarts: 2 MB of the 6 MB a
    // design system bundle may weigh. Loading it fails, as it would offline.
    build.onResolve({ filter: /^echarts-gl(\/|$)/ }, () => ({ path: 'echarts-gl', namespace: 'argfit' }));
    build.onLoad({ filter: /^echarts-gl$/, namespace: 'argfit' }, () => ({
      contents: "throw new Error('3D charts are not part of the ArgFit design system bundle.');",
      loader: 'js',
    }));
    build.onResolve({ filter: /^@argfit-ui\// }, ({ path }) => {
      const [, name, entry] = path.split('/');
      const file = entry ? `argfit-ui-${name}-${entry}.mjs` : `argfit-ui-${name}.mjs`;
      return { path: resolve(workspaceRoot, `dist/argfit-ui-${name}/fesm2022/${file}`) };
    });
    // Published libraries are partially compiled: the linker finishes the job.
    build.onLoad({ filter: /\.mjs$/ }, async ({ path }) => {
      const source = readFileSync(path, 'utf8');
      if (!source.includes('ɵɵngDeclare')) return { contents: source, loader: 'js' };
      const { code } = await babel.transformAsync(source, {
        filename: path,
        plugins: [linker],
        babelrc: false,
        configFile: false,
        compact: false,
      });
      return { contents: code, loader: 'js' };
    });
  },
});

// Every public component of the catalog, and the class each slot directive adds.
function registry(catalog) {
  const source = readFileSync(resolve(workspaceRoot, 'dist/argfit-ui-adaptive/fesm2022/argfit-ui-adaptive.mjs'), 'utf8');
  const slotClasses = {};
  for (const block of source.split('ɵɵngDeclareDirective(').slice(1)) {
    const head = block.slice(0, 1500);
    const selector = head.match(/selector: "\[(af[A-Za-z]+)\]"/);
    const classes = head.match(/classAttribute: "([^"]+)"/);
    if (selector && classes) slotClasses[selector[1].toLowerCase()] = classes[1];
  }
  const imports = Object.entries(Object.groupBy(catalog.components, (component) => component.package))
    .map(([from, components]) => `import { ${components.map((component) => component.className).join(', ')} } from '${from}';`)
    .join('\n');
  const entries = catalog.components.map((component) => `${component.name.replace(/^Af/, '')}: ${component.className}`);
  return `${imports}
export const COMPONENTS = { ${entries.join(', ')} };
export const SLOT_CLASSES = ${JSON.stringify(slotClasses)};`;
}

export async function bundleComponents(outfile, catalog) {
  await esbuild.build({
    entryPoints: [resolve(workspaceRoot, 'tools/design-system/entry.mjs')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    define: { ngDevMode: 'false', ngJitMode: 'false' },
    plugins: [argfitPackages(catalog)],
    // The page that loads the system inlines this file inside a <script> tag.
    write: false,
    metafile: true,
  }).then(async ({ outputFiles, metafile }) => {
    if (process.env.DS_ANALYZE) console.log(Object.entries(Object.values(metafile.outputs)[0].inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput).slice(0, 15).map(([k, v]) => v.bytesInOutput + " " + k).join(String.fromCharCode(10)));
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    const header = `/* @ds-bundle: ${JSON.stringify({ format: 4, namespace: 'ArgFit', components: catalog.components.map((component) => ({ name: component.name.replace(/^Af/, '') })) })} */\n`;
    const code = outputFiles[0].text.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
    mkdirSync(dirname(outfile), { recursive: true });
    writeFileSync(outfile, header + code, 'utf8');
  });
}
