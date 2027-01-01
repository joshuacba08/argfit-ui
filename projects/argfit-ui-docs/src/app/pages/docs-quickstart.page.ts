import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { version as VERSION } from '../../../../../package.json';
import {
  ANGULAR_LABEL,
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_VALIDATION_COMMANDS,
} from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

type PackageManager = 'pnpm' | 'npm' | 'yarn';

const REQUIREMENTS: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
  { label: 'Angular', value: '22.3.x standalone' },
  { label: 'TypeScript', value: '6.0.x' },
  { label: 'Node.js', value: '22.22.3+ / 24.15+ / 26.x' },
  { label: 'Package manager', value: 'pnpm 10.x (or npm/yarn)' },
  { label: 'Ionic Angular', value: '9.1.2+ (v9)' },
  { label: 'Rendering', value: 'Browser SPA / PWA' },
  { label: 'Theming', value: 'Token-first (Dark & Light)' },
];

const BOOTSTRAP_CODE = [
  "import { ApplicationConfig } from '@angular/core';",
  "import { provideIonicAngular } from '@ionic/angular';",
  "import { ARGFIT_DARK_THEME, provideArgfitUi } from '@argfit-ui/core';",
  '',
  'export const appConfig: ApplicationConfig = {',
  '  providers: [',
  '    provideArgfitUi({',
  '      theme: ARGFIT_DARK_THEME,',
  "      platform: 'auto',",
  '    }),',
  '    provideIonicAngular(),',
  '  ],',
  '};',
].join('\n');

const COMPONENT_CODE = [
  "import { ChangeDetectionStrategy, Component } from '@angular/core';",
  'import {',
  '  AfBadge,',
  '  AfButton,',
  '  AfCard,',
  '  AfCardContentDirective,',
  '  AfCardHeaderDirective,',
  '  AfCardTitleDirective,',
  "} from '@argfit-ui/adaptive';",
  '',
  '@Component({',
  "  selector: 'app-dashboard-page',",
  '  imports: [',
  '    AfBadge,',
  '    AfButton,',
  '    AfCard,',
  '    AfCardHeaderDirective,',
  '    AfCardTitleDirective,',
  '    AfCardContentDirective,',
  '  ],',
  '  template: `',
  '    <af-card variant="panel" tone="primary">',
  '      <header afCardHeader>',
  '        <h2 afCardTitle>Workspace overview</h2>',
  '        <af-badge tone="success" dot>Ready</af-badge>',
  '      </header>',
  '      <div afCardContent>',
  '        <af-button variant="primary" icon="zap">Launch workflow</af-button>',
  '      </div>',
  '    </af-card>',
  '  `,',
  '  changeDetection: ChangeDetectionStrategy.OnPush,',
  '})',
  'export class DashboardPageComponent {}',
].join('\n');

const SECONDARY_ENTRY_POINTS_CODE = [
  '// Lazy-friendly chart surface (ECharts stays out of your initial bundle)',
  "import { AfChart, AfChartCard } from '@argfit-ui/adaptive/chart';",
  '',
  '// Tree-shakeable calendar & scheduling suite',
  "import { AfCalendar, AfCalendarWeekLoad } from '@argfit-ui/adaptive/calendar';",
].join('\n');

const NEXT_STEPS: ReadonlyArray<{
  readonly icon: AfIconName;
  readonly title: string;
  readonly body: string;
  readonly route: string;
}> = [
  {
    icon: 'grid-2x2',
    title: 'Component catalog',
    body: 'Explore live interactive demos, examples and API tables for all 72 adaptive components.',
    route: '/components',
  },
  {
    icon: 'table',
    title: 'API reference',
    body: 'Inspect packages, bootstrap providers, shared types and slot directive families.',
    route: '/api',
  },
  {
    icon: 'layout-dashboard',
    title: 'Guides & theming',
    body: 'Deep-dive into WCAG AA accessibility, token theming, PWA setup and migration notes.',
    route: '/guides',
  },
];

const QUICKSTART_TOC = [
  { id: 'requirements', label: 'Requirements' },
  { id: 'step-install', label: '1. Install packages' },
  { id: 'step-bootstrap', label: '2. Bootstrap runtime' },
  { id: 'step-component', label: '3. First component' },
  { id: 'step-entrypoints', label: '4. Entry points' },
  { id: 'step-validate', label: '5. Validate build' },
  { id: 'next-steps', label: 'Next steps' },
] as const;

@Component({
  selector: 'app-docs-quickstart-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-quickstart.page.scss',
  template: `
    <div class="docs-qs-layout">
      <div class="docs-qs-content">
        <nav class="docs-qs-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-qs-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>Quickstart</span>
        </nav>

        <header class="docs-qs-header">
          <div class="docs-qs-header__title-row">
            <h1>Quickstart</h1>
            <span class="docs-qs-version">{{ angularLabel }} &middot; Source build</span>
          </div>
          <p class="docs-qs-header__lead">
            Use the develop branch for {{ angularLabel }} and Ionic 9. The published 2.8.0 packages still require Angular 21.
          </p>
          <div class="docs-qs-actions">
            <a routerLink="/components" class="docs-qs-btn docs-qs-btn--primary">
              Browse {{ componentCount }} components <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/api" class="docs-qs-btn">API reference</a>
            <a routerLink="/pwa" class="docs-qs-btn docs-qs-btn--ghost">PWA setup</a>
          </div>
        </header>

        <section id="requirements" class="docs-qs-section" aria-labelledby="qs-req-heading">
          <h2 id="qs-req-heading">Requirements</h2>
          <dl class="docs-qs-reqs">
            @for (req of requirements; track req.label) {
              <div class="docs-qs-req">
                <dt>{{ req.label }}</dt>
                <dd>{{ req.value }}</dd>
              </div>
            }
          </dl>
        </section>

        <div class="docs-qs-timeline" aria-label="Setup steps">
          <section id="step-install" class="docs-qs-step">
            <span class="docs-qs-step__num" aria-hidden="true">1</span>
            <div class="docs-qs-step__body">
              <div class="docs-qs-step__head">
                <h2>Install the framework packages</h2>
                <div class="docs-qs-pm" role="group" aria-label="Package manager">
                  <button type="button" [class.is-active]="packageManager() === 'pnpm'" (click)="packageManager.set('pnpm')">pnpm</button>
                  <button type="button" [class.is-active]="packageManager() === 'npm'" (click)="packageManager.set('npm')">npm</button>
                  <button type="button" [class.is-active]="packageManager() === 'yarn'" (click)="packageManager.set('yarn')">yarn</button>
                </div>
              </div>
              <p>
                Check out <a href="https://github.com/joshuacba08/argfit-ui/tree/develop">ArgFit UI on develop</a>.
                Run <code>pnpm install --frozen-lockfile</code> and <code>pnpm pack:production</code> in the repository.
                Copy the six UI archives from <code>dist/production-tarballs</code> into your app’s <code>vendor/</code>
                directory. Skip the MCP archive. Run the following commands in your app.
              </p>
              <docs-code-block
                [code]="installCommands()"
                language="bash"
                filename="terminal"
              />
            </div>
          </section>

          <section id="step-bootstrap" class="docs-qs-step">
            <span class="docs-qs-step__num" aria-hidden="true">2</span>
            <div class="docs-qs-step__body">
              <h2>Bootstrap the adaptive runtime</h2>
              <p>
                Register <code>provideArgfitUi()</code> in your application config to wire theme tokens, runtime platform detection and global toast orchestration.
              </p>
              <docs-code-block
                [code]="bootstrapCode"
                language="typescript"
                filename="src/app/app.config.ts"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-component" class="docs-qs-step">
            <span class="docs-qs-step__num" aria-hidden="true">3</span>
            <div class="docs-qs-step__body">
              <h2>Use adaptive components in your screens</h2>
              <p>
                Import standalone components directly from <code>&#64;argfit-ui/adaptive</code>. The runtime automatically switches between desktop and mobile renderers.
              </p>
              <docs-code-block
                [code]="componentCode"
                language="typescript"
                filename="src/app/pages/dashboard.page.ts"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-entrypoints" class="docs-qs-step">
            <span class="docs-qs-step__num" aria-hidden="true">4</span>
            <div class="docs-qs-step__body">
              <h2>Opt into lazy secondary entry points</h2>
              <p>
                Heavy charting and calendar surfaces live under dedicated secondary entry points so your main application bundle stays fast.
              </p>
              <docs-code-block
                [code]="secondaryEntryPointsCode"
                language="typescript"
                filename="secondary-entry-points.ts"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-validate" class="docs-qs-step">
            <span class="docs-qs-step__num" aria-hidden="true">5</span>
            <div class="docs-qs-step__body">
              <h2>Validate the productive contract</h2>
              <p>
                Run the local build and production quality gate before tagging or publishing a release.
              </p>
              <docs-code-block
                [code]="validationCommands.join('\n')"
                language="bash"
                filename="terminal"
              />
              <div class="docs-qs-note">
                <af-icon name="info" size="sm" />
                <span>
                  <code>pnpm release:production:check</code> verifies architecture boundaries, accessibility, bundle budgets and consumer smoke tests in one pass.
                </span>
              </div>
            </div>
          </section>
        </div>

        <section id="next-steps" class="docs-qs-section" aria-labelledby="qs-next-heading">
          <h2 id="qs-next-heading">What to read next</h2>
          <div class="docs-qs-next-grid">
            @for (item of nextSteps; track item.route) {
              <a [routerLink]="item.route" class="docs-qs-next-card">
                <span class="docs-qs-next-card__icon"><af-icon [name]="item.icon" size="md" /></span>
                <div class="docs-qs-next-card__body">
                  <h3>{{ item.title }}</h3>
                  <p>{{ item.body }}</p>
                </div>
                <af-icon class="docs-qs-next-card__arrow" name="arrow-right" size="xs" />
              </a>
            }
          </div>
        </section>
      </div>

      <aside class="docs-qs-rail" aria-label="Quickstart resources and table of contents">
        <div class="docs-qs-rail__inner">
          <section class="docs-qs-rail__group">
            <span class="docs-qs-rail__heading">Resources</span>
            <ul class="docs-qs-rail__list">
              <li><a routerLink="/overview" class="docs-qs-rail__item">Overview</a></li>
              <li>
                <a routerLink="/components" class="docs-qs-rail__item">
                  <span>Components</span>
                  <span class="docs-qs-rail__badge">{{ componentCount }}</span>
                </a>
              </li>
              <li><a routerLink="/pwa" class="docs-qs-rail__item">PWA Setup</a></li>
              <li><a routerLink="/llms" class="docs-qs-rail__item">LLMs.txt</a></li>
              <li>
                <a href="/storybook/" class="docs-qs-rail__item">
                  <span>Storybook</span>
                  <span class="docs-qs-rail__ext" aria-hidden="true">&nearr;</span>
                </a>
              </li>
            </ul>
          </section>

          <section class="docs-qs-rail__group">
            <span class="docs-qs-rail__heading">On this page</span>
            <ul class="docs-qs-rail__list">
              @for (item of tocItems; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-qs-rail__item"
                    [class.is-active]="activeSection() === item.id"
                    (click)="scrollTo(item.id)"
                  >
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          </section>
        </div>
      </aside>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsQuickstartPageComponent {
  protected readonly angularLabel = ANGULAR_LABEL;
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly requirements = REQUIREMENTS;
  protected readonly bootstrapCode = BOOTSTRAP_CODE;
  protected readonly componentCode = COMPONENT_CODE;
  protected readonly secondaryEntryPointsCode = SECONDARY_ENTRY_POINTS_CODE;
  protected readonly validationCommands = PRODUCTIVE_VALIDATION_COMMANDS;
  protected readonly nextSteps = NEXT_STEPS;
  protected readonly tocItems = QUICKSTART_TOC;
  protected readonly packageManager = signal<PackageManager>('pnpm');
  protected readonly activeSection = signal<string>('requirements');

  protected readonly installCommands = computed(() => {
    const pm = this.packageManager();
    const verb = pm === 'npm' ? 'npm install' : `${pm} add`;
    const archives = ['core', 'primitives', 'chart-runtime', 'desktop', 'mobile', 'adaptive']
      .map((name) => `./vendor/argfit-ui-${name}-${VERSION}.tgz`);
    return [
      `${verb} @angular/cdk@22.3 @ionic/angular@9.1.2 @lucide/angular@1.98.0 @ng-icons/core@33 echarts@6`,
      `${verb} ${archives.join(' ')}`,
    ].join('\n');
  });

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document === 'undefined') {
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
