import type { StorybookConfig } from '@storybook/angular-vite';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const workspaceRoot = fileURLToPath(new URL('../../../', import.meta.url));
const fromWorkspace = (path: string): string => `${workspaceRoot.replaceAll('\\', '/')}${path}`;
const noticesFile = '3rdpartylicenses.txt';

const config: StorybookConfig = {
  staticDirs: [{ from: '../../argfit-ui-core/fonts', to: '/fonts' }],
  stories: [
    '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)',
    '../src/**/*.docs.mdx',
    '../../argfit-ui-primitives/src/**/*.stories.ts',
    '../../argfit-ui-adaptive/src/**/*.docs.mdx',
    '../../argfit-ui-adaptive/src/**/*.stories.@(js|jsx|mjs|ts|tsx)',
  ],
  addons: ['@storybook/addon-vitest', '@storybook/addon-a11y', '@storybook/addon-docs'],
  framework: {
    name: '@storybook/angular-vite',
    options: {
      compodoc: false,
      tsconfig: fromWorkspace('projects/showcase/.storybook/tsconfig.json'),
    },
  },
  features: {
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false,
  },
  async viteFinal(viteConfig) {
    viteConfig.root = workspaceRoot;
    viteConfig.build ??= {};
    viteConfig.build.license = { fileName: noticesFile };
    viteConfig.plugins ??= [];
    viteConfig.plugins.push({
      name: 'argfit-storybook-ionic-license',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          const notices = bundle[noticesFile];
          if (notices?.type !== 'asset' || typeof notices.source !== 'string') {
            this.error(`Vite did not generate ${noticesFile}.`);
          }

          // Vite detects @ionic/core/components, where Ionic does not ship the root license.
          const requireFromIonic = createRequire(require.resolve('@ionic/angular/package.json'));
          const ionicLicense = readFileSync(
            join(dirname(requireFromIonic.resolve('@ionic/core/package.json')), 'LICENSE'),
            'utf8',
          ).trim();
          if (!notices.source.includes(ionicLicense)) {
            notices.source += `\n## Ionic Framework (@ionic/angular and @ionic/core)\n\n${ionicLicense}\n`;
          }
        },
      },
    });
    viteConfig.resolve ??= {};
    viteConfig.resolve.alias = [
      {
        find: /^@argfit-ui\/core$/,
        replacement: fromWorkspace('projects/argfit-ui-core/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/primitives$/,
        replacement: fromWorkspace('projects/argfit-ui-primitives/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/chart-runtime$/,
        replacement: fromWorkspace('projects/argfit-ui-chart-runtime/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/desktop$/,
        replacement: fromWorkspace('projects/argfit-ui-desktop/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/desktop\/chart$/,
        replacement: fromWorkspace('projects/argfit-ui-desktop/chart/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/mobile$/,
        replacement: fromWorkspace('projects/argfit-ui-mobile/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/mobile\/chart$/,
        replacement: fromWorkspace('projects/argfit-ui-mobile/chart/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/adaptive$/,
        replacement: fromWorkspace('projects/argfit-ui-adaptive/src/public-api.ts'),
      },
      {
        find: /^@argfit-ui\/adaptive\/chart$/,
        replacement: fromWorkspace('projects/argfit-ui-adaptive/chart/src/public-api.ts'),
      },
      ...(Array.isArray(viteConfig.resolve.alias) ? viteConfig.resolve.alias : []),
    ];
    return viteConfig;
  },
};
export default config;
