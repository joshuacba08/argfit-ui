import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import {
  ANGULAR_LABEL,
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_COMPONENT_FAMILIES,
  PRODUCTIVE_ENTRY_POINTS,
  PRODUCTIVE_PACKAGE_GUIDES,
  PRODUCTIVE_QUICKSTART_STEPS,
  PRODUCTIVE_VALIDATION_COMMANDS,
} from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

interface FrameworkLayer {
  readonly tone: 'app' | 'adaptive' | 'renderer' | 'foundation';
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly packages: readonly string[];
}

interface FrameworkPrinciple {
  readonly title: string;
  readonly description: string;
  readonly icon: AfIconName;
}

const TRACK_ICONS: Readonly<Record<string, AfIconName>> = {
  '/quickstart': 'zap',
  '/pwa': 'cpu',
  '/llms': 'file-text',
  '/components': 'grid-2x2',
  '/api': 'table',
  '/guides': 'layout-dashboard',
  '/release': 'circle-check',
};

const FRAMEWORK_LAYERS: readonly FrameworkLayer[] = [
  {
    tone: 'app',
    title: 'Application',
    subtitle: 'Your product code',
    description: 'Imports adaptive components only. Stays decoupled from vendor APIs and renderer assumptions.',
    packages: ['your-app'],
  },
  {
    tone: 'adaptive',
    title: 'Adaptive',
    subtitle: 'Recommended public surface',
    description: 'Semantic standalone components that pick desktop or mobile renderers at runtime, with lazy chart and calendar entry points.',
    packages: ['@argfit-ui/adaptive', '@argfit-ui/adaptive/chart', '@argfit-ui/adaptive/calendar'],
  },
  {
    tone: 'renderer',
    title: 'Renderers',
    subtitle: 'Internal / opt-in bridges',
    description: 'Platform-specific implementations. Desktop renders with ArgFit code; Ionic stays encapsulated in mobile.',
    packages: ['@argfit-ui/desktop', '@argfit-ui/mobile'],
  },
  {
    tone: 'foundation',
    title: 'Foundation',
    subtitle: 'Bootstrap, theme & primitives',
    description: 'Theme & platform services, shared types, toast/command-palette orchestration, chart runtime and a11y primitives.',
    packages: ['@argfit-ui/core', '@argfit-ui/primitives', '@argfit-ui/chart-runtime'],
  },
];

const FRAMEWORK_PRINCIPLES: readonly FrameworkPrinciple[] = [
  {
    title: 'Adaptive first',
    description: 'Register Ionic once at bootstrap. Application screens use the same adaptive components on desktop and mobile.',
    icon: 'zap',
  },
  {
    title: 'Token-driven theming',
    description: 'Semantic --af-* CSS custom properties drive dark and light themes with WCAG AA contrast instead of brittle overrides.',
    icon: 'grid-2x2',
  },
  {
    title: 'Renderer discipline',
    description: 'Strict package boundaries between core, primitives, desktop, mobile and adaptive keep major upgrades predictable.',
    icon: 'layout-dashboard',
  },
  {
    title: 'Enterprise posture',
    description: 'Dense data tables, tree tables, Kanban boards, forms, charts and full calendar scheduling are first-class citizens.',
    icon: 'bar-chart-3',
  },
];

const OVERVIEW_TOC = [
  { id: 'pillars', label: 'Operating Pillars' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'packages', label: 'Public Packages' },
  { id: 'tracks', label: 'Documentation Tracks' },
  { id: 'validation', label: 'Quickstart & Validation' },
] as const;

@Component({
  selector: 'app-docs-overview-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-overview.page.scss',
  template: `
    <div class="docs-ov-layout">
      <div class="docs-ov-content">
        <nav class="docs-ov-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-ov-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>Overview</span>
        </nav>

        <header class="docs-ov-header">
          <div class="docs-ov-header__title-row">
            <h1>Overview</h1>
            <span class="docs-ov-version">{{ angularLabel }} &middot; Ionic 9</span>
          </div>
          <p class="docs-ov-header__lead">
            An adaptive Angular component framework with one vendor-neutral API across dense desktop dashboards
            and touch-first mobile surfaces &mdash; keeping Ionic encapsulated behind a stable bridge.
          </p>

          <div class="docs-ov-actions">
            <a routerLink="/quickstart" class="docs-ov-btn docs-ov-btn--primary">
              Start quickstart <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/components" class="docs-ov-btn">Explore {{ stableComponentCount }} components</a>
            <a routerLink="/api" class="docs-ov-btn docs-ov-btn--ghost">API reference</a>
          </div>
        </header>

        <dl class="docs-ov-metrics" aria-label="Framework snapshot">
          <div class="docs-ov-metric">
            <dt>Public components</dt>
            <dd>{{ stableComponentCount }}</dd>
          </div>
          <div class="docs-ov-metric">
            <dt>Component families</dt>
            <dd>{{ familyCount }}</dd>
          </div>
          <div class="docs-ov-metric">
            <dt>Core packages</dt>
            <dd>{{ packageCount }}</dd>
          </div>
          <div class="docs-ov-metric">
            <dt>Doc tracks</dt>
            <dd>{{ entryPoints.length }}</dd>
          </div>
        </dl>

        <section id="pillars" class="docs-ov-section" aria-labelledby="overview-pillars">
          <div class="docs-ov-section__head">
            <h2 id="overview-pillars">Operating pillars</h2>
            <p>Why engineering teams standardize on ArgFit UI for multi-device Angular products.</p>
          </div>

          <div class="docs-ov-pillars">
            @for (principle of principles; track principle.title) {
              <article class="docs-ov-pillar">
                <span class="docs-ov-pillar__icon">
                  <af-icon [name]="principle.icon" size="md" />
                </span>
                <div>
                  <h3>{{ principle.title }}</h3>
                  <p>{{ principle.description }}</p>
                </div>
              </article>
            }
          </div>
        </section>

        <section id="architecture" class="docs-ov-section" aria-labelledby="overview-architecture">
          <div class="docs-ov-section__head">
            <h2 id="overview-architecture">How the layers fit together</h2>
            <p>
              Dependencies flow strictly downward. Product code imports the adaptive layer; renderers stay isolated
              and foundation packages provide theming, accessibility and runtime services.
            </p>
          </div>

          <div class="docs-ov-layers">
            @for (layer of layers; track layer.title; let index = $index) {
              <article class="docs-ov-layer" [attr.data-tone]="layer.tone">
                <div class="docs-ov-layer__left">
                  <span class="docs-ov-layer__step">0{{ index + 1 }}</span>
                  <div>
                    <span class="docs-ov-layer__sub">{{ layer.subtitle }}</span>
                    <h3>{{ layer.title }}</h3>
                  </div>
                </div>
                <p class="docs-ov-layer__desc">{{ layer.description }}</p>
                <div class="docs-ov-layer__pkgs">
                  @for (pkg of layer.packages; track pkg) {
                    <code>{{ pkg }}</code>
                  }
                </div>
              </article>
            }
          </div>
        </section>

        <section id="packages" class="docs-ov-section" aria-labelledby="overview-packages">
          <div class="docs-ov-section__head">
            <h2 id="overview-packages">Public packages</h2>
            <p>
              Keep all <code>&#64;argfit-ui/*</code> dependencies aligned to the same version. Click any package to inspect its exports and guidance.
            </p>
          </div>

          <div class="docs-ov-table-wrap">
            <table class="docs-ov-table">
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Purpose</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (pkg of packages; track pkg.slug) {
                  <tr>
                    <td>
                      <a [routerLink]="pkg.route" class="docs-ov-pkg-link">
                        <code>{{ pkg.name }}</code>
                      </a>
                    </td>
                    <td>{{ pkg.purpose }}</td>
                    <td class="docs-ov-table__action">
                      <a [routerLink]="pkg.route">Docs &rarr;</a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section id="tracks" class="docs-ov-section" aria-labelledby="overview-tracks">
          <div class="docs-ov-section__head">
            <h2 id="overview-tracks">Where to go next</h2>
            <p>Jump straight into installation, live component docs, PWA architecture, AI endpoints or release gates.</p>
          </div>

          <div class="docs-ov-tracks">
            @for (entry of entryPoints; track entry.title) {
              <a [routerLink]="entry.route" class="docs-ov-track">
                <span class="docs-ov-track__icon">
                  <af-icon [name]="trackIcon(entry.route)" size="md" />
                </span>
                <div class="docs-ov-track__body">
                  <div class="docs-ov-track__top">
                    <h3>{{ entry.title }}</h3>
                    <span class="docs-ov-track__badge">{{ entry.badge }}</span>
                  </div>
                  <p>{{ entry.summary }}</p>
                </div>
                <af-icon class="docs-ov-track__arrow" name="arrow-right" size="xs" />
              </a>
            }
          </div>
        </section>

        <section id="validation" class="docs-ov-section" aria-labelledby="overview-validation">
          <div class="docs-ov-section__head">
            <h2 id="overview-validation">Quickstart &amp; validation</h2>
            <p>Three steps to adopt the productive contract and the local verification commands used in CI.</p>
          </div>

          <div class="docs-ov-split">
            <article class="docs-ov-card">
              <h3>Adopt in {{ quickstartSteps.length }} steps</h3>
              <ol class="docs-ov-steps">
                @for (step of quickstartSteps; track step) {
                  <li>{{ step }}</li>
                }
              </ol>
              <div class="docs-ov-card__foot">
                <a routerLink="/quickstart" class="docs-ov-link">Open quickstart guide &rarr;</a>
              </div>
            </article>

            <article class="docs-ov-card">
              <h3>Validation commands</h3>
              <docs-code-block
                [code]="validationCommands.join('\n')"
                language="bash"
                filename="terminal"
              />
              <div class="docs-ov-card__foot">
                <a routerLink="/release" class="docs-ov-link">See release contract &rarr;</a>
              </div>
            </article>
          </div>
        </section>
      </div>

      <aside class="docs-ov-rail" aria-label="Overview resources and table of contents">
        <div class="docs-ov-rail__inner">
          <section class="docs-ov-rail__group">
            <span class="docs-ov-rail__heading">Resources</span>
            <ul class="docs-ov-rail__list">
              <li><a routerLink="/quickstart" class="docs-ov-rail__item">Quickstart</a></li>
              <li>
                <a routerLink="/components" class="docs-ov-rail__item">
                  <span>Components</span>
                  <span class="docs-ov-rail__badge">{{ stableComponentCount }}</span>
                </a>
              </li>
              <li><a routerLink="/api" class="docs-ov-rail__item">API Reference</a></li>
              <li><a routerLink="/llms" class="docs-ov-rail__item">LLMs.txt</a></li>
              <li>
                <a href="/storybook/" class="docs-ov-rail__item">
                  <span>Storybook</span>
                  <span class="docs-ov-rail__ext" aria-hidden="true">&nearr;</span>
                </a>
              </li>
            </ul>
          </section>

          <section class="docs-ov-rail__group">
            <span class="docs-ov-rail__heading">On this page</span>
            <ul class="docs-ov-rail__list">
              @for (item of tocItems; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-ov-rail__item"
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
export class DocsOverviewPageComponent {
  protected readonly angularLabel = ANGULAR_LABEL;
  protected readonly entryPoints = PRODUCTIVE_ENTRY_POINTS;
  protected readonly quickstartSteps = PRODUCTIVE_QUICKSTART_STEPS;
  protected readonly validationCommands = PRODUCTIVE_VALIDATION_COMMANDS;
  protected readonly packages = PRODUCTIVE_PACKAGE_GUIDES;
  protected readonly layers = FRAMEWORK_LAYERS;
  protected readonly principles = FRAMEWORK_PRINCIPLES;
  protected readonly tocItems = OVERVIEW_TOC;
  protected readonly packageCount = PRODUCTIVE_PACKAGE_GUIDES.length;
  protected readonly familyCount = PRODUCTIVE_COMPONENT_FAMILIES.length;
  protected readonly stableComponentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly activeSection = signal<string>('pillars');

  protected trackIcon(route: string): AfIconName {
    return TRACK_ICONS[route] ?? 'file-text';
  }

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document === 'undefined') {
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
