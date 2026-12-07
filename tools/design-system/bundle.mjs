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

const argfitPackages = {
  name: 'argfit-dist',
  setup(build) {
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
};

export async function bundleComponents(outfile) {
  await esbuild.build({
    entryPoints: [resolve(workspaceRoot, 'tools/design-system/entry.mjs')],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'ArgFit',
    target: 'es2022',
    define: { ngDevMode: 'false', ngJitMode: 'false' },
    plugins: [argfitPackages],
    // The page that loads the system inlines this file inside a <script> tag.
    write: false,
  }).then(async ({ outputFiles }) => {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    const header = '/* @ds-bundle: {"format":4,"namespace":"ArgFit","components":[{"name":"Button"},{"name":"Card"},{"name":"DataTable"},{"name":"Dialog"}]} */\n';
    const code = outputFiles[0].text.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
    mkdirSync(dirname(outfile), { recursive: true });
    writeFileSync(outfile, header + code, 'utf8');
  });
}
