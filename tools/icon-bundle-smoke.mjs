import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const packageDirectory = resolve(repoRoot, 'dist', 'argfit-ui-primitives');
const manifestPath = resolve(packageDirectory, 'package.json');
const bundlePath = resolve(packageDirectory, 'fesm2022', 'argfit-ui-primitives.mjs');

if (!existsSync(manifestPath) || !existsSync(bundlePath)) {
  throw new Error('Build @argfit-ui/primitives before running the icon bundle smoke.');
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const bundle = readFileSync(bundlePath, 'utf8');

if (!manifest.peerDependencies?.['@ng-icons/core']) {
  throw new Error('@ng-icons/core must remain a peer dependency of @argfit-ui/primitives.');
}

if (/lucide/i.test(JSON.stringify(manifest)) || /lucide/i.test(bundle)) {
  throw new Error('The icon runtime must use Ng Icons exclusively.');
}

for (const unusedDefinition of ['heroUser', 'tablerBallFootball', 'tablerAlarm']) {
  if (bundle.includes(unusedDefinition)) {
    throw new Error(
      `Unused external icon definition leaked into the primitives bundle: ${unusedDefinition}`,
    );
  }
}

if (!manifest.dependencies?.['@ng-icons/tabler-icons'] || !bundle.includes('tablerSearch')) {
  throw new Error('The built-in catalog must use named imports from the installed Tabler pack.');
}

if (!bundle.includes('provideAfNgIcons')) {
  throw new Error('The built primitives package does not expose the external icon provider.');
}

console.log(
  'Icon bundle smoke passed: NgIcon catalog and external provider verified.',
);
