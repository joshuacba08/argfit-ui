import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AfIconComponent } from '@argfit-ui/primitives';

import {
  PRODUCTIVE_ADAPTIVE_EXAMPLE,
  PRODUCTIVE_BOOTSTRAP_EXAMPLE,
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_PACKAGE_GUIDES,
  type ProductivePackageGuide,
} from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

interface SecondaryEntryPoint {
  readonly importPath: string;
  readonly tag: string;
  readonly summary: string;
  readonly exports: readonly string[];
}

const SECONDARY_ENTRY_POINTS: readonly SecondaryEntryPoint[] = [
  {
    importPath: '@argfit-ui/adaptive/chart',
    tag: 'Lazy-friendly',
    summary: 'Keeps the ECharts runtime out of your main application chunk until a chart surface renders.',
    exports: ['AfChart', 'AfChartCard'],
  },
  {
    importPath: '@argfit-ui/adaptive/calendar',
    tag: 'Tree-shakeable',
    summary: 'Dedicated scheduling suite for month/week/day grids, timelines, mini-months and workload summaries.',
    exports: ['AfCalendar', 'AfCalendarDayTimeline', 'AfCalendarWeekLoad', 'AfCalendarMiniMonth'],
  },
];

const PACKAGE_POSTURE: Record<string, { readonly label: string; readonly tone: 'primary' | 'neutral' | 'muted' }> = {
  adaptive: { label: 'Recommended', tone: 'primary' },
  core: { label: 'Foundation', tone: 'neutral' },
  primitives: { label: 'A11y & Icons', tone: 'neutral' },
  desktop: { label: 'Opt-in renderer', tone: 'muted' },
  mobile: { label: 'Opt-in renderer', tone: 'muted' },
};

const API_TOC = [
  { id: 'packages', label: 'Public packages' },
  { id: 'entry-points', label: 'Secondary entry points' },
  { id: 'bootstrap', label: 'Runtime bootstrap' },
  { id: 'adaptive-usage', label: 'Adaptive imports' },
] as const;

@Component({
  selector: 'app-docs-api-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-api.page.scss',
  template: `
    <div class="docs-api-layout">
      <div class="docs-api-content">
        <nav class="docs-api-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-api-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>API</span>
        </nav>

        <header class="docs-api-header">
          <div class="docs-api-header__title-row">
            <h1>API Reference</h1>
            <span class="docs-api-pill">{{ packages.length }} public packages &middot; 2 sub-entries</span>
          </div>
          <p class="docs-api-header__lead">
            The public surface is organized by package responsibility, import posture and ArgFit-owned runtime
            contracts. Default application code enters through <code>@argfit-ui/adaptive</code>.
          </p>
          <div class="docs-api-actions">
            <a routerLink="/components" class="docs-api-btn docs-api-btn--primary">
              Browse {{ componentCount }} components <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/quickstart" class="docs-api-btn">Quickstart</a>
            <a routerLink="/llms" class="docs-api-btn docs-api-btn--ghost">LLMs.txt</a>
          </div>
        </header>

        <section id="packages" class="docs-api-section" aria-labelledby="api-packages-heading">
          <div class="docs-api-section__head">
            <div>
              <h2 id="api-packages-heading">Public packages</h2>
              <p class="docs-api-section__lead">
                Every package has a dedicated contract page with its scope, highlights and import boundaries.
              </p>
            </div>
          </div>

          @if (featuredPackage(); as adaptive) {
            <article class="docs-api-pkg docs-api-pkg--featured">
              <div class="docs-api-pkg__head">
                <div class="docs-api-pkg__title">
                  <h3>{{ adaptive.name }}</h3>
                  <span class="docs-api-posture docs-api-posture--primary">Recommended</span>
                </div>
                <a [routerLink]="adaptive.route" class="docs-api-pkg__link">
                  Open package page <af-icon name="arrow-right" size="xs" />
                </a>
              </div>
              <p class="docs-api-pkg__purpose">{{ adaptive.purpose }}</p>
              <div class="docs-api-chips">
                @for (highlight of adaptive.highlights; track highlight) {
                  <span class="docs-api-chip">{{ highlight }}</span>
                }
              </div>
            </article>
          }

          <div class="docs-api-pkg-grid">
            @for (pkg of supportingPackages(); track pkg.importPath) {
              <article class="docs-api-pkg">
                <div class="docs-api-pkg__head">
                  <h3>{{ pkg.name }}</h3>
                  <span
                    class="docs-api-posture"
                    [class.docs-api-posture--neutral]="postureOf(pkg).tone === 'neutral'"
                    [class.docs-api-posture--muted]="postureOf(pkg).tone === 'muted'"
                  >
                    {{ postureOf(pkg).label }}
                  </span>
                </div>
                <p class="docs-api-pkg__purpose">{{ pkg.purpose }}</p>
                <ul class="docs-api-pkg__list">
                  @for (highlight of pkg.highlights; track highlight) {
                    <li>{{ highlight }}</li>
                  }
                </ul>
                <div class="docs-api-pkg__foot">
                  <a [routerLink]="pkg.route" class="docs-api-pkg__link">
                    Open package page <af-icon name="arrow-right" size="xs" />
                  </a>
                </div>
              </article>
            }
          </div>
        </section>

        <section id="entry-points" class="docs-api-section" aria-labelledby="api-subentries-heading">
          <h2 id="api-subentries-heading">Secondary entry points</h2>
          <p class="docs-api-section__lead">
            Heavy data visualization and scheduling families ship under dedicated subpaths to keep initial bundles lean.
          </p>
          <div class="docs-api-sub-grid">
            @for (entry of secondaryEntryPoints; track entry.importPath) {
              <article class="docs-api-sub">
                <div class="docs-api-sub__head">
                  <code>{{ entry.importPath }}</code>
                  <span class="docs-api-posture docs-api-posture--neutral">{{ entry.tag }}</span>
                </div>
                <p>{{ entry.summary }}</p>
                <div class="docs-api-chips">
                  @for (sym of entry.exports; track sym) {
                    <span class="docs-api-chip docs-api-chip--mono">{{ sym }}</span>
                  }
                </div>
              </article>
            }
          </div>
        </section>

        <section id="bootstrap" class="docs-api-section" aria-labelledby="api-bootstrap-heading">
          <div class="docs-api-section__head">
            <div>
              <h2 id="api-bootstrap-heading">Runtime bootstrap</h2>
              <p class="docs-api-section__lead">
                Configure theme tokens, runtime platform detection and global toast orchestration once via
                <code>@argfit-ui/core</code>.
              </p>
            </div>
            <a routerLink="/api/core" class="docs-api-inline-link">
              @argfit-ui/core <af-icon name="arrow-right" size="xs" />
            </a>
          </div>
          <docs-code-block
            [code]="bootstrapExample"
            language="typescript"
            filename="src/app/app.config.ts"
            [showLineNumbers]="true"
          />
        </section>

        <section id="adaptive-usage" class="docs-api-section" aria-labelledby="api-adaptive-heading">
          <div class="docs-api-section__head">
            <div>
              <h2 id="api-adaptive-heading">Application-level semantic imports</h2>
              <p class="docs-api-section__lead">
                Import standalone components directly from <code>@argfit-ui/adaptive</code> so desktop and mobile
                renderers resolve automatically without vendor coupling.
              </p>
            </div>
            <a routerLink="/api/adaptive" class="docs-api-inline-link">
              @argfit-ui/adaptive <af-icon name="arrow-right" size="xs" />
            </a>
          </div>
          <docs-code-block
            [code]="adaptiveExample"
            language="typescript"
            filename="src/app/pages/dashboard.page.ts"
            [showLineNumbers]="true"
          />
        </section>
      </div>

      <aside class="docs-api-rail" aria-label="On this page">
        <div class="docs-api-rail__inner">
          <div class="docs-api-rail__group">
            <span class="docs-api-rail__heading">Packages</span>
            <ul class="docs-api-rail__list">
              @for (pkg of packages; track pkg.slug) {
                <li>
                  <a [routerLink]="pkg.route" class="docs-api-rail__item docs-api-rail__item--mono">
                    {{ pkg.name }}
                  </a>
                </li>
              }
            </ul>
          </div>

          <div class="docs-api-rail__group">
            <span class="docs-api-rail__heading">On this page</span>
            <ul class="docs-api-rail__list">
              @for (item of toc; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-api-rail__item"
                    [class.is-active]="activeSection() === item.id"
                    (click)="scrollTo(item.id)"
                  >
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          </div>
        </div>
      </aside>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsApiPageComponent {
  protected readonly packages = PRODUCTIVE_PACKAGE_GUIDES;
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly bootstrapExample = PRODUCTIVE_BOOTSTRAP_EXAMPLE;
  protected readonly adaptiveExample = PRODUCTIVE_ADAPTIVE_EXAMPLE;
  protected readonly secondaryEntryPoints = SECONDARY_ENTRY_POINTS;
  protected readonly toc = API_TOC;

  protected readonly activeSection = signal<string>('packages');

  protected readonly featuredPackage = computed(
    () => this.packages.find((pkg) => pkg.slug === 'adaptive') ?? null,
  );

  protected readonly supportingPackages = computed(() =>
    this.packages.filter((pkg) => pkg.slug !== 'adaptive'),
  );

  protected postureOf(pkg: ProductivePackageGuide): { readonly label: string; readonly tone: 'primary' | 'neutral' | 'muted' } {
    return PACKAGE_POSTURE[pkg.slug] ?? { label: 'Public', tone: 'neutral' };
  }

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
