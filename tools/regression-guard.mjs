import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const workspaceRoot = process.cwd();
const failures = [];
const productionVersion = JSON.parse(readFileSync(join(workspaceRoot, 'package.json'), 'utf8')).version;

const expectedFiles = [
  'projects/argfit-ui-core/src/lib/types/feedback.types.ts',
  'projects/argfit-ui-core/src/lib/services/toast.service.ts',
  'projects/argfit-ui-core/src/lib/services/toast.service.spec.ts',
  'projects/argfit-ui-adaptive/src/lib/components/inline-message/af-inline-message.component.ts',
  'projects/argfit-ui-adaptive/src/lib/components/toast/af-toast.component.ts',
  'projects/argfit-ui-adaptive/src/lib/components/toast-viewport/af-toast-viewport.component.ts',
  'projects/argfit-ui-desktop/src/lib/components/inline-message/af-inline-message-desktop.component.ts',
  'projects/argfit-ui-desktop/src/lib/components/toast/af-toast-desktop.component.ts',
  'projects/argfit-ui-desktop/src/lib/components/toast-viewport/af-toast-viewport-desktop.component.ts',
  'projects/argfit-ui-mobile/src/lib/components/inline-message/af-inline-message-mobile.component.ts',
  'projects/argfit-ui-mobile/src/lib/components/toast/af-toast-mobile.component.ts',
  'projects/argfit-ui-mobile/src/lib/components/toast-viewport/af-toast-viewport-mobile.component.ts',
  'projects/argfit-ui-adaptive/src/lib/components/password/af-password.component.ts',
  'projects/argfit-ui-desktop/src/lib/components/password/af-password-desktop.component.ts',
  'projects/argfit-ui-mobile/src/lib/components/password/af-password-mobile.component.ts',
  'docs/alpha/quickstart.md',
  'docs/alpha/theming.md',
  'docs/alpha/components.md',
  'docs/alpha/known-limitations.md',
  'docs/alpha/release-notes-alpha.md',
  'docs/alpha/release-checklist.md',
  'docs/beta/release-notes-beta.md',
  'docs/beta/release-checklist.md',
  'docs/productive/projection.md',
  'docs/productive/scope.md',
  'docs/productive/public-api.md',
  'docs/productive/semver-policy.md',
  'docs/productive/quality-gates.md',
  'docs/productive/enterprise-readiness.md',
  'docs/productive/release-operations.md',
  'docs/productive/support-policy.md',
  'docs/productive/release-checklist.md',
  'docs/productive/quickstart.md',
  'docs/productive/components.md',
  'docs/productive/api-reference.md',
  'docs/productive/accessibility.md',
  'docs/productive/theming.md',
  'docs/productive/migration-beta-to-1-0.md',
  'docs/productive/release-notes-1-0.md',
  'docs/productive/release-notes-1.0.0.md',
  'docs/productive/release-notes-1.1.0.md',
  'docs/productive/release-notes-1.3.0.md',
  'docs/productive/release-notes-1.5.0.md',
  'docs/productive/release-notes-1.6.0.md',
  'docs/productive/release-notes-1.7.0.md',
  'docs/productive/migration-1-to-2.md',
  'docs/productive/release-notes-2.0.0.md',
  'docs/productive/release-notes-2.2.0.md',
  'projects/argfit-ui-chart-runtime/src/public-api.ts',
  'projects/argfit-ui-docs/src/main.ts',
  'projects/argfit-ui-docs/src/index.html',
  'projects/argfit-ui-docs/src/styles.css',
  'projects/argfit-ui-docs/src/app/app.config.ts',
  'projects/argfit-ui-docs/src/app/app.routes.ts',
  'projects/argfit-ui-docs/src/app/docs-data.ts',
  'projects/argfit-ui-docs/src/app/app.ts',
  'projects/argfit-ui-docs/src/app/docs-layout.component.ts',
  'projects/argfit-ui-docs/src/app/app.html',
  'projects/argfit-ui-docs/src/app/app.scss',
  'projects/argfit-ui-docs/src/app/pages/home-landing.page.ts',
  'projects/argfit-ui-docs/src/app/pages/home-landing.page.html',
  'projects/argfit-ui-docs/src/app/pages/home-landing.page.scss',
  'projects/argfit-ui-docs/src/app/pages/docs-overview.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-components.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-api.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-component-detail.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-api-detail.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-guides.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-release.page.ts',
  'projects/argfit-ui-docs/src/app/pages/docs-search.page.ts',
  'projects/argfit-ui-core/src/lib/hierarchy/af-hierarchy.ts',
  'projects/argfit-ui-core/src/lib/organization-chart/af-organization-chart-nodes.ts',
  'projects/argfit-ui-core/src/lib/data-table/af-data-table-rows.ts',
  'projects/argfit-ui-core/src/lib/listbox/af-listbox-navigation.ts',
  'projects/argfit-ui-core/src/lib/tree-table/af-tree-table-rows.ts',
  'tools/integration-guard.mjs',
  'tools/prune-compodoc.mjs',
  'tools/alpha-smoke.mjs',
  'tools/beta-smoke.mjs',
  'tools/pack-beta.mjs',
  'tools/production-performance.mjs',
  'tools/production-smoke.mjs',
  'tools/pack-production.mjs',
  '.github/workflows/ci.yml',
  '.github/workflows/publish-production.yml',
  '.github/workflows/publish-alpha.yml',
  '.github/workflows/publish-beta.yml',
  'CHANGELOG.md',
  'LICENSE',
];

for (const filePath of expectedFiles) {
  expectFile(filePath);
}

expectIncludes('projects/argfit-ui-core/src/public-api.ts', [
  './lib/services/toast.service',
  './lib/types/feedback.types',
]);
expectIncludes('projects/argfit-ui-adaptive/src/public-api.ts', [
  'AfInlineMessageComponent as AfInlineMessage',
  'AfToastComponent as AfToast',
  'AfToastViewportComponent as AfToastViewport',
  'AfPasswordComponent as AfPassword',
]);
expectIncludes('projects/argfit-ui-desktop/src/public-api.ts', [
  './lib/components/inline-message/af-inline-message-desktop.component',
  './lib/components/password/af-password-desktop.component',
  './lib/components/toast/af-toast-desktop.component',
  './lib/components/toast-viewport/af-toast-viewport-desktop.component',
]);
expectIncludes('projects/argfit-ui-mobile/src/public-api.ts', [
  './lib/components/inline-message/af-inline-message-mobile.component',
  './lib/components/password/af-password-mobile.component',
  './lib/components/toast/af-toast-mobile.component',
  './lib/components/toast-viewport/af-toast-viewport-mobile.component',
]);

expectIncludes('projects/argfit-ui-desktop/src/lib/components/password/af-password-desktop.component.ts', [
  'afPasswordStrength',
  'readonly revealLabel = input',
  'readonly hideLabel = input',
  'protected readonly passwordVisible = signal(false)',
]);
// Button y Password ya no dependen de PrimeNG: reintroducirlo devolveria su peso y su
// licencia a toda app que solo usa un boton.
expectNotIncludes('projects/argfit-ui-desktop/src/lib/components/button/af-button-desktop.component.ts', ['primeng']);
expectNotIncludes('projects/argfit-ui-desktop/src/lib/components/password/af-password-desktop.component.ts', ['primeng']);
expectIncludes('projects/argfit-ui-mobile/src/lib/components/password/af-password-mobile.component.ts', [
  "import { IonInput } from '@ionic/angular/standalone';",
  'AF_IONIC_PASSWORD_ELEMENTS',
  'CUSTOM_ELEMENTS_SCHEMA',
  'protected readonly passwordVisible = signal(false)',
  'toggleVisibility()',
]);
expectIncludes('projects/argfit-ui-mobile/src/lib/components/password/af-password-mobile.component.html', [
  'ion-input-password-toggle',
  'showIcon="eye"',
  'hideIcon="eye-off"',
  '[type]="inputType()"',
]);
expectIncludes('projects/argfit-ui-adaptive/src/lib/components/password/af-password.component.ts', [
  'ControlValueAccessor',
  'AfPasswordDesktopComponent',
  'AfPasswordMobileComponent',
]);
expectIncludes('projects/argfit-ui-primitives/src/lib/icon/af-icon.component.ts', [
  'LucideEye',
  'LucideEyeOff',
]);

expectIncludes('projects/argfit-ui-core/src/lib/types/feedback.types.ts', [
  'AfFeedbackSeverity',
  'AfToastPlacement',
  'AfToastOptions',
  'AfToast',
]);
expectIncludes('projects/argfit-ui-core/src/lib/services/toast.service.ts', [
  'signal<readonly AfToast[]>',
  'success(options:',
  'info(options:',
  'warning(options:',
  'danger(options:',
  'duration === 0',
  'dismiss(id:',
]);

expectIncludes('projects/argfit-ui-core/src/lib/types/chart.types.ts', [
  "| 'gauge'",
  "| 'radar'",
  "| 'heatmap'",
  "| 'boxplot'",
  "| 'parallel'",
  'AfChartValue = number | readonly number[]',
  'interface AfChartIndicator',
  'readonly point?: AfChartPoint',
]);
expectIncludes('projects/argfit-ui-adaptive/chart/src/lib/af-chart.component.ts', [
  '[indicators]="indicators()"',
  '[height]="height()"',
  '[legend]="legend()"',
  '[showGrid]="showGrid()"',
  '[interactive]="interactive()"',
  'readonly indicators = input<readonly AfChartIndicator[]>([])',
  'readonly height = input<number | undefined>(undefined)',
  'readonly legend = input(true',
]);
for (const chartFile of [
  'projects/argfit-ui-desktop/chart/src/lib/af-chart-desktop.component.ts',
  'projects/argfit-ui-mobile/chart/src/lib/af-chart-mobile.component.ts',
]) {
  expectIncludes(chartFile, [
    'readonly indicators = input<readonly AfChartIndicator[]>([])',
    'readonly height = input<number | undefined>(undefined)',
    'readonly legend = input(true',
    'readonly showGrid = input(true',
    'readonly interactive = input(true',
    'resolvedHeight',
    'ResizeObserver',
    'point:',
  ]);
}

const showcaseTemplate = readFile('projects/showcase/src/app/app.html');
expectContains(showcaseTemplate, 'projects/showcase/src/app/app.html', [
  "@case ('analytics')",
  'analytics-card--wide',
  'Sin datos de analytics',
  'type="gauge"',
  'type="radar"',
  'type="stacked-bar"',
  'type="heatmap"',
  'type="donut"',
  'type="boxplot"',
  'type="parallel"',
]);

const chartUsageCount = countOccurrences(showcaseTemplate, '<af-chart');
if (chartUsageCount < 8) {
  failures.push(
    `projects/showcase/src/app/app.html: expected at least 8 af-chart usages, found ${chartUsageCount}`,
  );
}

expectIncludes('projects/showcase/src/app/app.spec.ts', [
  'renders the AfAnalyticsCard showcase with charts, slots and states',
  "expect(chartTypes).toContain('gauge')",
  "expect(chartTypes).toContain('donut')",
  "expect(chartTypes).toContain('heatmap')",
  "expect(chartTypes).toContain('boxplot')",
  "expect(chartTypes).toContain('parallel')",
  'renders the AfChart vertical slice with empty and ready states',
]);

expectIncludes('projects/argfit-ui-mobile/src/lib/components/select/af-select-mobile.component.scss', [
  '--ion-color-step-850: var(--af-text-main);',
  '--ion-text-color-step-150: var(--af-text-main);',
  "ion-alert.af-select-mobile__overlay .alert-radio-button[aria-checked='true'] .alert-radio-label",
]);

expectIncludes('projects/argfit-ui-desktop/src/lib/components/select/af-select-desktop.component.scss', [
  "[data-pc-section='label']",
  "[data-pc-section='dropdown']",
  "[data-pc-section='option']",
  'margin-inline-start: auto;',
]);

expectIncludes('projects/argfit-ui-desktop/src/lib/components/topbar/af-topbar-desktop.component.scss', [
  '.af-topbar-desktop__search input',
  'appearance: none;',
  'box-shadow: none;',
  '::-webkit-search-cancel-button',
]);

expectIncludes('projects/showcase/src/app/app.ts', [
  "{ id: 'alpha', label: 'Beta+', icon: 'info' }",
  'AfToastService',
  'AfToastViewport',
  'AfInlineMessage',
  "{ id: 'feedback', label: 'Feedback', icon: 'bell' }",
  'showFeedbackToast(severity: AfFeedbackSeverity)',
]);

expectIncludes('projects/showcase/src/app/app.html', [
  "@case ('alpha')",
  'Beta+ consumer kit',
  'Instalacion Beta+ publicable',
  '0.2.0-beta.0',
  'docs/beta-plus/quickstart.md',
  'docs/beta-plus/components.md',
  'docs/beta-plus/release-notes-beta-plus.md',
  '<af-toast-viewport />',
  "@case ('feedback')",
  '<af-inline-message',
  "showFeedbackToast('success')",
  "showFeedbackToast('danger')",
]);

expectIncludes('projects/showcase/src/app/app.ts', [
  'AfPassword',
  'portalPassword',
  'temporaryPassword',
]);

expectIncludes('projects/showcase/src/app/app.html', [
  '<af-password',
  'label="Clave del portal"',
  'label="Clave temporal"',
  'formControlName="portalPassword"',
  'formControlName="temporaryPassword"',
]);

expectIncludes('projects/showcase/src/app/app.spec.ts', [
  'renders the current beta plus showcase section inside the legacy alpha slot',
  'Beta+ consumer kit',
  'af-password-desktop',
  'af-password-mobile',
  'ion-input-password-toggle',
]);

expectIncludes('README.md', [
  'Beta quickstart',
  'Beta components',
  'pnpm release:beta:check',
  'Productive quickstart',
  'Productive components',
  'Productive API reference',
  'Productive accessibility',
  'Productive theming',
  'Migration beta/Beta+ to 1.0',
  'Productive release notes',
  'Productive release checklist',
  'Productive release operations',
  'Productive support policy',
  'argfit-ui-docs',
  'pnpm start:docs',
]);

expectIncludes('docs/productive/projection.md', [
  'ArgFit UI - Productive Version Projection',
  'docs/productive/scope.md',
  'docs/productive/public-api.md',
  'docs/productive/semver-policy.md',
  'docs/productive/quality-gates.md',
  'docs/productive/enterprise-readiness.md',
  'docs/productive/release-operations.md',
  'docs/productive/support-policy.md',
  'HU-039 - Productive Quality Gates',
]);

expectIncludes('docs/productive/scope.md', [
  'ArgFit UI 2.2.0 Scope',
  '`2.0-foundation`',
  '`2.0-adaptive`',
  '`2.0-renderer-specific`',
  'out-of-2.0',
]);

expectIncludes('docs/productive/public-api.md', [
  'Productive Public API Inventory',
  'projects/argfit-ui-core/src/public-api.ts',
  'projects/argfit-ui-adaptive/src/public-api.ts',
  '2.0-adaptive',
  '2.0-renderer-specific',
]);

expectIncludes('docs/productive/semver-policy.md', [
  'Productive Semver Policy',
  'Patch releases (`1.0.x`)',
  'Minor releases (`1.x.0`)',
  'Major releases (`2.0.0`, `3.0.0`, and so on)',
  'Deprecation Policy',
  'Migration Policy',
]);

expectIncludes('docs/productive/quality-gates.md', [
  'Productive Quality Gates',
  'pnpm release:production:check',
  'The 2.8.0 thresholds',
  '2.254 MB',
  '1,480 kB',
  '205 kB',
  '75 kB',
  '34.5 kB',
  '267 kB',
  '429 kB',
  '376 kB',
  '90.5 kB',
  'Production tarball total',
]);

expectIncludes('docs/productive/release-operations.md', [
  'Productive Release Operations',
  'Branch And Tag Strategy',
  'npm Publish Process',
  'Patch Release Procedure',
  'Changelog Policy',
  'release-checklist.md',
  'publish-production.yml',
  'NPM_TOKEN',
  'latest',
]);

expectIncludes('docs/productive/release-checklist.md', [
  'Production Release Checklist',
  productionVersion,
  'pnpm release:production:check',
  `v${productionVersion}`,
  'latest',
  'dist/production-tarballs/',
]);

expectIncludes('docs/productive/support-policy.md', [
  'Productive Support Policy',
  'Support Window',
  'Security And Dependency Update Policy',
  'Deprecation Process',
  '1.x',
]);

expectIncludes('docs/productive/enterprise-readiness.md', [
  'Productive Enterprise Readiness',
  'Data Table Production Profile',
  'Forms Production Profile',
  'Overlay And Feedback Orchestration',
  'Chart Production Profile',
  'server-side pagination',
  'single app-level overlay posture',
]);

expectIncludes('docs/productive/quickstart.md', [
  'Productive Quickstart',
  'pnpm release:production:check',
  '@argfit-ui/adaptive',
  productionVersion,
  `./release-notes-${productionVersion}.md`,
]);

expectIncludes('docs/productive/components.md', [
  'Productive Components',
  'AfButton',
  'AfDataTable',
  'AfKanban',
  'AfTabs',
]);

expectIncludes('docs/productive/api-reference.md', [
  'Productive API Reference',
  '@argfit-ui/core',
  '@argfit-ui/adaptive',
  'Slot Directive Families',
]);

expectIncludes('docs/productive/accessibility.md', [
  'Productive Accessibility',
  'Focus Management Rules',
  'Keyboard Rules',
  'WCAG AA',
]);

expectIncludes('docs/productive/theming.md', [
  'Productive Theming And Adaptive Rendering',
  'ARGFIT_DARK_THEME',
  'AfThemeService',
  'AfPlatformService',
]);

expectIncludes('docs/productive/migration-beta-to-1-0.md', [
  'Migration Beta And Beta+ To 1.0',
  'What Changes At 1.0',
  'What Does Not Enter 1.0',
  '@argfit-ui/adaptive',
]);

expectIncludes('docs/productive/release-notes-1-0.md', [
  'Release Notes: 1.0.0 Target Archive',
  'pnpm release:production:check',
  'Productive quickstart',
  '1.0.0',
]);

expectIncludes('docs/productive/release-notes-1.0.0.md', [
  'Release Notes: 1.0.0',
  'latest',
  'pnpm release:production:check',
  'dist/production-tarballs/',
]);

expectIncludes('angular.json', [
  '"argfit-ui-docs"',
  'projects/argfit-ui-docs/src/main.ts',
  'argfit-ui-docs:build:production',
]);

expectIncludes('projects/argfit-ui-docs/src/app/app.html', [
  'class="docs-brand"',
  'href="/storybook/"',
  'getting-started-ai-mcp--docs',
  'Search docs',
  'Component navigation',
  'Browse full catalog',
]);

expectIncludes('projects/argfit-ui-docs/src/app/app.routes.ts', [
  'home-landing.page',
  'docs-layout.component',
  "path: 'search'",
  "path: 'components/:slug'",
  "path: 'api/:slug'",
  'loadComponent',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/home-landing.page.html', [
  'id="portal-heading"',
  'aria-label="Mobile navigation"',
  'routerLink="/quickstart"',
  'routerLink="/components"',
  '[href]="storybookMcp"',
  'copyInstallCommand()',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/home-landing.page.ts', [
  'HomeLandingPageComponent',
  'PRODUCTIVE_COMPONENT_DOCS',
  'featuredComponents',
  'installCommand',
  'getting-started-ai-mcp--docs',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-components.page.ts', [
  'Stable component catalog',
  'Components',
  'Browse the catalog',
  'Component index',
  'selectComponent',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-api.page.ts', [
  'API Reference',
  'PRODUCTIVE_PACKAGE_GUIDES',
  '@argfit-ui/adaptive',
  'Open package page',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-component-detail.page.ts', [
  'Component detail',
  'Related components',
  'Back to components',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-api-detail.page.ts', [
  'Package detail',
  'What belongs here',
  'Back to API index',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-search.page.ts', [
  'Smart search',
  'Find components, APIs and patterns',
  'Search the contract by component name',
  'docs-search-result-card',
]);

expectIncludes('projects/argfit-ui-docs/src/app/docs-data.ts', [
  '@argfit-ui/core',
  '@argfit-ui/adaptive',
  'PRODUCTIVE_COMPONENT_DOCS',
  'docs/productive/release-checklist.md',
  'docs/productive/release-notes-2.2.0.md',
  'docs/productive/release-operations.md',
  'docs/productive/support-policy.md',
  'searchDocs',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-guides.page.ts', [
  'Guides',
  'Migration posture',
  'docs/productive/migration-beta-to-1-0.md',
]);

expectIncludes('projects/argfit-ui-docs/src/app/pages/docs-release.page.ts', [
  'Release',
  'release:production:check',
  'PRODUCTIVE_RELEASE_ASSETS',
  'The docs app is now its own Angular project.',
]);

// El volcado de Compodoc entero entra en el chunk de entrada del preview, así
// que si la poda se desengancha el bundle se vuelve a inflar sin que nadie lo
// note: lo único que avisa es que esto siga acá.
expectIncludes('tools/storybook/package.json', ['node ../prune-compodoc.mjs']);

expectIncludes('package.json', [
  `"version": "${productionVersion}"`,
  // La conciliación con develop es obligatoria: el guard corre primero dentro
  // de test:all, y que esto siga enganchado ahí es parte de la regla.
  '"guard:integration"',
  'pnpm guard:integration && pnpm build:libs',
  '"start:docs"',
  '"build:docs"',
  'ng serve argfit-ui-docs --port 4300',
  'ng build argfit-ui-docs',
  '"release:beta:check"',
  '"release:production:check"',
  '"smoke:beta"',
  '"smoke:production:dist"',
  '"pack:production:dist"',
  '"pack:beta:dry-run:dist"',
  '"measure:production-performance:dist"',
]);

for (const packageManifest of [
  'projects/argfit-ui-core/package.json',
  'projects/argfit-ui-primitives/package.json',
  'projects/argfit-ui-chart-runtime/package.json',
  'projects/argfit-ui-desktop/package.json',
  'projects/argfit-ui-mobile/package.json',
  'projects/argfit-ui-adaptive/package.json',
]) {
  expectIncludes(packageManifest, [
    `"version": "${productionVersion}"`,
    '"access": "public"',
    '"tag": "latest"',
  ]);
}

for (const packageManifest of [
  'projects/argfit-ui-primitives/package.json',
  'projects/argfit-ui-chart-runtime/package.json',
  'projects/argfit-ui-desktop/package.json',
  'projects/argfit-ui-mobile/package.json',
  'projects/argfit-ui-adaptive/package.json',
]) {
  expectIncludes(packageManifest, [`"@argfit-ui/core": "${productionVersion}"`]);
}

expectIncludes('.github/workflows/ci.yml', [
  'name: CI',
  'pull_request:',
  'push:',
  'pnpm install --frozen-lockfile',
  'pnpm release:production:check',
  'actions/upload-artifact@v4',
  'dist/production-tarballs/*.tgz',
  '.tmp/visual-regression/beta-plus/*.png',
]);

expectIncludes('.github/workflows/publish-production.yml', [
  'name: Publish Production',
  'workflow_dispatch:',
  "- 'v2.*.*'",
  'NPM_TOKEN',
  'NODE_AUTH_TOKEN',
  'pnpm release:production:check',
  'pnpm build:packages',
  '--tag latest',
  '--access public',
]);

expectIncludes('.github/workflows/publish-alpha.yml', [
  'name: Publish Alpha',
  'workflow_dispatch:',
  "- 'v*-alpha.*'",
  'NPM_TOKEN',
  'NODE_AUTH_TOKEN',
  'pnpm release:alpha:check',
  '--access public',
]);

expectIncludes('.github/workflows/publish-beta.yml', [
  'name: Publish Beta',
  'workflow_dispatch:',
  "- 'v*-beta.*'",
  'NPM_TOKEN',
  'NODE_AUTH_TOKEN',
  'pnpm release:beta:check',
  '--tag beta',
  '--access public',
]);

expectIncludes('tools/alpha-smoke.mjs', [
  '.tmp',
  'alpha-smoke',
  'dist/argfit-ui-core',
  'dist/argfit-ui-adaptive',
  'dist/alpha-tarballs',
  'publish-alpha.yml',
  '@argfit-ui/adaptive',
  'ts.createProgram',
]);

expectIncludes('tools/beta-smoke.mjs', [
  '.tmp',
  'beta-smoke',
  'dist/argfit-ui-core',
  'dist/argfit-ui-adaptive',
  'dist/beta-tarballs',
  'publish-beta.yml',
  '@argfit-ui/adaptive',
  'ts.createProgram',
]);

expectIncludes('tools/pack-beta-plus.mjs', [
  "const BETA_PLUS_VERSION = '0.2.0-beta.0';",
  "tag: 'beta'",
  'rewriteReadmeVersion',
]);

expectIncludes('tools/pack-production.mjs', [
  "const PRODUCTION_VERSION = JSON.parse(readFileSync(resolve(repoRoot, 'package.json'), 'utf8')).version;",
  'dist',
  'production-tarballs',
  "tag: 'latest'",
  'must not use a prerelease version',
]);

expectIncludes('tools/production-performance.mjs', [
  'dist',
  'production-tarballs',
  'production tarball total',
]);

expectIncludes('tools/production-smoke.mjs', [
  "const PRODUCTION_VERSION = JSON.parse(readFileSync(resolve(repoRoot, 'package.json'), 'utf8')).version;",
  'dist',
  'production-tarballs',
  'publishConfig.tag must be latest',
  'release-notes-2.2.0.md',
]);

expectIncludes('docs/alpha/release-checklist.md', [
  'pnpm release:alpha:check',
  'v0.1.0-alpha.0',
  '--tag alpha',
  '--access public',
  'dist/alpha-tarballs/',
]);

expectIncludes('docs/beta/release-checklist.md', [
  'pnpm release:beta:check',
  'v0.1.0-beta.0',
  '--tag beta',
  '--access public',
  'dist/beta-tarballs/',
]);

expectIncludes('CHANGELOG.md', [
  '2.2.0',
  'latest dist-tag',
  'pnpm release:production:check',
  '0.1.0-beta.0',
  '@argfit-ui/adaptive',
  'publish-beta.yml',
  'beta dist-tag',
]);

expectIncludes('LICENSE', [
  'MIT License',
  'Permission is hereby granted, free of charge',
]);

expectIncludes('.gitignore', [
  '/.tmp',
  '*.tgz',
]);

expectIncludes('docs/alpha/quickstart.md', [
  'pnpm add @argfit-ui/core@0.1.0-alpha.0',
  'provideArgfitUi',
  '@argfit-ui/adaptive',
  'Troubleshooting',
]);

expectIncludes('docs/alpha/components.md', [
  'Stable For Alpha',
  'Experimental In Alpha',
  'AfPageShell',
  'Vendor Boundary',
]);

for (const packageReadme of [
  'projects/argfit-ui-core/README.md',
  'projects/argfit-ui-primitives/README.md',
  'projects/argfit-ui-chart-runtime/README.md',
  'projects/argfit-ui-desktop/README.md',
  'projects/argfit-ui-mobile/README.md',
  'projects/argfit-ui-adaptive/README.md',
]) {
  expectIncludes(packageReadme, [
    productionVersion,
    '## Install',
    '## Productive Docs',
    `docs/productive/release-notes-${productionVersion}.md`,
  ]);
}

expectNotIncludes('projects/argfit-ui-desktop/src/lib/components/toast/af-toast-desktop.component.scss', [
  'border-left:',
]);
expectNotIncludes('projects/argfit-ui-mobile/src/lib/components/toast/af-toast-mobile.component.scss', [
  'border-left:',
]);
expectNotIncludes('projects/argfit-ui-desktop/src/lib/components/card/af-card-desktop.component.scss', [
  'inset 3px 0 0 0',
  'left rail',
]);
expectNotIncludes('projects/argfit-ui-desktop/src/lib/components/dialog/af-dialog-desktop.component.scss', [
  'inset 3px 0 0 0',
]);
expectNotIncludes('projects/argfit-ui-mobile/src/lib/components/dialog/af-dialog-mobile.component.scss', [
  'inset 0 3px 0 0',
]);

expectIncludes('projects/argfit-ui-core/src/lib/types/dialog.types.ts', [
  "'neutral' | 'info' | 'success' | 'danger'",
]);

expectIncludes('projects/argfit-ui-desktop/src/lib/components/dialog/af-dialog-desktop.component.html', [
  'af-dialog-desktop__tone-icon',
  'toneIconName()',
  'af-dialog-desktop__description--body',
]);
expectIncludes('projects/argfit-ui-desktop/src/lib/components/dialog/af-dialog-desktop.component.scss', [
  "[data-tone='info']",
  "[data-tone='success']",
  'height: 100dvh;',
  'width: 100vw;',
  '.af-dialog-desktop__tone-icon',
  '.af-dialog-desktop__description--body',
  "[data-tone='danger'] .af-dialog__footer .af-button-desktop--danger",
]);
expectIncludes('projects/showcase/src/app/app.html', [
  'title="Detalles del dispositivo"',
  'title="Sesion completada"',
  'title="Nuevo test rapido"',
  'title="Eliminar atleta"',
  'tone="info"',
  'tone="success"',
  'Esta accion no se puede deshacer.',
  '>Eliminar</af-button>',
]);


// `ng serve` de la app de documentación compila contra las fuentes, y para eso
// `tsconfig.app.dev.json` reescribe `paths` entero: TypeScript reemplaza el
// `paths` del tsconfig que extiende en vez de fusionarlo. Un especificador que
// está en la raíz y falta ahí no se resuelve en desarrollo aunque el build de
// producción lo encuentre, así que el servidor se cae con un TS2307 por un
// import que es correcto. Pasó con `@argfit-ui/adaptive/chart`.
const rootPaths = readJsonc('tsconfig.json').compilerOptions?.paths ?? {};
const devPaths = readJsonc('projects/argfit-ui-docs/tsconfig.app.dev.json').compilerOptions?.paths ?? {};

for (const specifier of Object.keys(rootPaths)) {
  if (!Object.hasOwn(devPaths, specifier)) {
    failures.push(
      `projects/argfit-ui-docs/tsconfig.app.dev.json: missing path for ${JSON.stringify(specifier)}`,
    );
  }
}

// `AfTree` y `AfTreeTable` responden las mismas preguntas sobre nodos de tipos
// distintos, y antes cada uno la contestaba por su cuenta en escritorio y en
// movil: cuatro copias de la misma regla. Lo unico que avisa si una vuelve a
// escribirse aparte es que estas dos sigan delegando.
expectIncludes('projects/argfit-ui-core/src/lib/tree/af-tree-navigation.ts', [
  "from '../hierarchy/af-hierarchy'",
]);

expectIncludes('projects/argfit-ui-core/src/lib/tree-table/af-tree-table-rows.ts', [
  "from '../hierarchy/af-hierarchy'",
]);

expectIncludes('projects/argfit-ui-core/src/lib/organization-chart/af-organization-chart-nodes.ts', [
  "from '../hierarchy/af-hierarchy'",
]);

// El organigrama se anuncia como `tree`, y la sangria de movil va en el
// subarbol: con el margen en el nodo se sumaba al de todos sus ancestros y a la
// tercera generacion las ramas se iban del ancho del telefono.
for (const platform of ['desktop', 'mobile']) {
  expectIncludes(
    `projects/argfit-ui-${platform}/src/lib/components/organization-chart/af-organization-chart-${platform}.component.html`,
    ["level === 0 ? 'tree' : 'group'", 'role="treeitem"', '[attr.aria-level]="level + 1"'],
  );
}

expectIncludes(
  'projects/argfit-ui-mobile/src/lib/components/organization-chart/af-organization-chart-mobile.component.html',
  ['[style.margin-inline-start.px]="level === 0 ? null : 16"'],
);

expectNotIncludes(
  'projects/argfit-ui-mobile/src/lib/components/organization-chart/af-organization-chart-mobile.component.html',
  ['[style.margin-inline-start.px]="level * 16"'],
);

// Un organigrama se lee por sus lineas. El dibujo era un munon de 18px colgando
// del responsable que no llegaba a ningun lado: con dos o mas personas a cargo
// nada decia de quien dependian. En escritorio la bajada termina en una barra
// horizontal recortada en el primer y el ultimo hermano, con un munon a cada
// uno; en movil la guia corre a lo largo del equipo con una marca por persona.
expectIncludes(
  'projects/argfit-ui-desktop/src/lib/components/organization-chart/af-organization-chart-desktop.component.scss',
  [
    "__level[role='group'] > .af-organization-chart-desktop__branch",
    '__branch:first-child::after',
    '__branch:last-child::after',
    '__branch:only-child::after',
  ],
);

expectIncludes(
  'projects/argfit-ui-mobile/src/lib/components/organization-chart/af-organization-chart-mobile.component.scss',
  ["__level[role='group']", 'border-inline-start'],
);

// El munon de movil se fue del template: la guia la dibuja el subarbol.
expectNotIncludes(
  'projects/argfit-ui-mobile/src/lib/components/organization-chart/af-organization-chart-mobile.component.html',
  ['af-organization-chart-mobile__connector'],
);

// El listbox es una sola parada de Tab y una opcion bloqueada se sigue
// recorriendo: con el `disabled` nativo las flechas se trababan en ella.
for (const platform of ['desktop', 'mobile']) {
  const template = `projects/argfit-ui-${platform}/src/lib/components/listbox/af-listbox-${platform}.component.html`;
  expectIncludes(template, [
    '[attr.aria-labelledby]="label() ? labelId() : null"',
    '[attr.tabindex]="tabbableKey() === option.key ? 0 : -1"',
  ]);
  expectNotIncludes(template, ['[disabled]="isOptionDisabled(option)"']);
  // La opcion ya no lleva `disabled` nativo: el estilo tiene que seguir al ARIA.
  expectIncludes(template.replace('.html', '.scss'), ["__option[aria-disabled='true']"]);
}

// El input manda cuando la aplicacion lo cambia: con una bandera de «ya hay valor
// interno», tras el primer cambio del usuario quedaba ignorado para siempre.
for (const name of ['checkbox', 'date-picker', 'input-count', 'listbox', 'multi-select', 'password', 'radio-group', 'segmented-control', 'select', 'slider', 'textarea', 'time-picker', 'toggle']) {
  const component = `projects/argfit-ui-adaptive/src/lib/components/${name}/af-${name}.component.ts`;
  expectIncludes(component, ['= linkedSignal']);
  expectNotIncludes(component, ['hasInternal']);
}

// La tabla decide orden, pagina e identidad en un solo sitio, y una tecla sobre
// un control de la fila no activa la fila.
for (const platform of ['desktop', 'mobile']) {
  const base = `projects/argfit-ui-${platform}/src/lib/components/data-table/af-data-table-${platform}.component`;
  expectIncludes(`${base}.ts`, ['afDataTableView(', 'afDataTableIsRowEvent(']);
  expectNotIncludes(`${base}.html`, ['$event.preventDefault()', 'track rowId(row, $index)']);
}

expectNotIncludes(
  'projects/argfit-ui-mobile/src/lib/components/data-table/af-data-table-mobile.component.scss',
  ['__details span', '__details div'],
);

// La jerarquia se anuncia en el rol y en `aria-level`, no en la sangria: sin
// esto la tabla vuelve a leerse plana sin que ningun test de render lo note.
expectIncludes(
  'projects/argfit-ui-desktop/src/lib/components/tree-table/af-tree-table-desktop.component.html',
  ['role="treegrid"', '[attr.aria-level]="entry.level + 1"'],
);

expectIncludes(
  'projects/argfit-ui-mobile/src/lib/components/tree-table/af-tree-table-mobile.component.html',
  ['role="tree"', 'role="treeitem"', '[attr.aria-level]="entry.level + 1"'],
);

// Overlays share one scroll lock; a private copy would leave the page frozen when
// they close out of order.
for (const platform of ['desktop', 'mobile']) {
  for (const overlay of ['dialog', 'drawer', 'command-palette']) {
    const component = `projects/argfit-ui-${platform}/src/lib/components/${overlay}/af-${overlay}-${platform}.component.ts`;
    expectIncludes(component, ['afLockBodyScroll(']);
    expectNotIncludes(component, ['body.style.overflow']);
  }
}

if (failures.length > 0) {
  console.error('Regression guard failed:');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log('Regression guard passed.');

function expectFile(relativePath) {
  if (!existsSync(resolve(relativePath))) {
    failures.push(`${relativePath}: expected file to exist`);
  }
}

function expectIncludes(relativePath, snippets) {
  const source = readFile(relativePath);
  expectContains(source, relativePath, snippets);
}

function expectNotIncludes(relativePath, snippets) {
  const source = readFile(relativePath);
  for (const snippet of snippets) {
    if (source.includes(snippet)) {
      failures.push(`${relativePath}: should not include ${JSON.stringify(snippet)}`);
    }
  }
}

function expectContains(source, relativePath, snippets) {
  for (const snippet of snippets) {
    if (!source.includes(snippet)) {
      failures.push(`${relativePath}: missing ${JSON.stringify(snippet)}`);
    }
  }
}

function readFile(relativePath) {
  const fullPath = resolve(relativePath);
  if (!existsSync(fullPath)) {
    failures.push(`${relativePath}: expected file to exist`);
    return '';
  }
  return readFileSync(fullPath, 'utf8');
}

function countOccurrences(source, needle) {
  return source.split(needle).length - 1;
}

function resolve(relativePath) {
  return join(workspaceRoot, relativePath);
}

function readJsonc(relativePath) {
  const source = readFile(relativePath).replace(/\/\*[\s\S]*?\*\//g, '');
  try {
    return JSON.parse(source);
  } catch {
    failures.push(`${relativePath}: expected valid JSON`);
    return {};
  }
}
