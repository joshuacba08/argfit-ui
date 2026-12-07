import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('..', import.meta.url));
const storybookRoot = resolve(workspaceRoot, 'dist', 'storybook', 'showcase');
const docsBuildRoot = resolve(workspaceRoot, 'dist', 'argfit-ui-docs');
const docsRoot = resolve(docsBuildRoot, 'browser');
const targetRoot = resolve(docsRoot, 'storybook');
const noticesFile = '3rdpartylicenses.txt';
const docsNotices = resolve(docsBuildRoot, noticesFile);

if (!existsSync(resolve(storybookRoot, 'index.html'))) {
  throw new Error('Storybook build not found. Run pnpm build-storybook first.');
}

if (!existsSync(resolve(docsRoot, 'index.html'))) {
  throw new Error('Angular documentation build not found. Run pnpm build:docs first.');
}

if (!existsSync(docsNotices) || !existsSync(resolve(storybookRoot, noticesFile))) {
  throw new Error(
    'Third-party notices are missing. Rebuild the Angular documentation and Storybook.',
  );
}

if (!targetRoot.startsWith(docsRoot + '\\') && !targetRoot.startsWith(docsRoot + '/')) {
  throw new Error('Refusing to replace Storybook outside the documentation build: ' + targetRoot);
}

rmSync(targetRoot, { recursive: true, force: true });
mkdirSync(targetRoot, { recursive: true });
cpSync(storybookRoot, targetRoot, { recursive: true });
copyFileSync(docsNotices, resolve(docsRoot, noticesFile));

console.log('Embedded Storybook and published third-party notices at ' + docsRoot);
