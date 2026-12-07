import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { AfIconComponent } from '@argfit-ui/primitives';

import {
  findProductivePackageGuide,
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_PACKAGE_GUIDES,
} from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

@Component({
  selector: 'app-docs-api-detail-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-api-detail.page.scss',
  template: `
    <div class="docs-apid-layout">
      <div class="docs-apid-content">
        @if (packageGuide(); as pkg) {
          <nav class="docs-apid-breadcrumb" aria-label="Breadcrumb">
            <a routerLink="/api">API Reference</a>
            <span class="docs-apid-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
            <span>Package detail</span>
          </nav>

          <header class="docs-apid-header">
            <div class="docs-apid-header__title-row">
              <h1>{{ pkg.name }}</h1>
              <span class="docs-apid-pill">{{ pkg.slug === 'adaptive' ? 'Recommended' : pkg.slug }}</span>
            </div>
            <p class="docs-apid-header__lead">{{ pkg.purpose }}</p>
            <div class="docs-apid-actions">
              <a routerLink="/api" class="docs-apid-btn">
                <af-icon name="arrow-left" size="xs" /> Back to API index
              </a>
              <a routerLink="/components" class="docs-apid-btn docs-apid-btn--primary">
                Browse components <af-icon name="arrow-right" size="xs" />
              </a>
            </div>
          </header>

          <section id="responsibility" class="docs-apid-section" aria-labelledby="apid-resp-heading">
            <div class="docs-apid-section__head">
              <h2 id="apid-resp-heading">What belongs here</h2>
              <span class="docs-apid-source">{{ pkg.sourcePath }}</span>
            </div>
            <ul class="docs-apid-list">
              @for (highlight of pkg.highlights; track highlight) {
                <li>
                  <af-icon name="circle-check" size="xs" />
                  <span>{{ highlight }}</span>
                </li>
              }
            </ul>
          </section>

          <section id="import-posture" class="docs-apid-section" aria-labelledby="apid-import-heading">
            <h2 id="apid-import-heading">How to enter the API</h2>
            <p class="docs-apid-section__lead">
              Packages stay scoped and semantic. Use renderer-specific packages only when the application intentionally
              needs that lower-level boundary.
            </p>
            <docs-code-block
              [code]="importExample()"
              language="typescript"
              [filename]="pkg.importPath"
              [showLineNumbers]="true"
            />
          </section>

          @if (pkg.slug === 'adaptive') {
            <section id="examples" class="docs-apid-section" aria-labelledby="apid-examples-heading">
              <div class="docs-apid-section__head">
                <h2 id="apid-examples-heading">Popular adaptive components</h2>
                <a routerLink="/components" class="docs-apid-inline-link">
                  View all {{ totalComponentCount }} <af-icon name="arrow-right" size="xs" />
                </a>
              </div>
              <div class="docs-apid-comp-grid">
                @for (component of adaptiveExamples(); track component.slug) {
                  <a [routerLink]="component.route" class="docs-apid-comp-chip">
                    <span>{{ component.name }}</span>
                    <code>{{ component.selector }}</code>
                  </a>
                }
              </div>
            </section>
          }
        } @else {
          <section class="docs-apid-empty">
            <span class="docs-apid-breadcrumb">Package detail</span>
            <h1>Package not found</h1>
            <p class="docs-apid-header__lead">
              The requested API package route does not exist in the productive documentation app.
            </p>
            <div class="docs-apid-actions">
              <a routerLink="/api" class="docs-apid-btn docs-apid-btn--primary">Back to API index</a>
              <a routerLink="/search" class="docs-apid-btn">Search docs</a>
            </div>
          </section>
        }
      </div>

      <aside class="docs-apid-rail" aria-label="Public packages">
        <div class="docs-apid-rail__inner">
          <div class="docs-apid-rail__group">
            <span class="docs-apid-rail__heading">Packages</span>
            <ul class="docs-apid-rail__list">
              @for (item of allPackages; track item.slug) {
                <li>
                  <a
                    [routerLink]="item.route"
                    class="docs-apid-rail__item"
                    [class.is-active]="packageGuide()?.slug === item.slug"
                  >
                    {{ item.name }}
                  </a>
                </li>
              }
            </ul>
          </div>

          <div class="docs-apid-rail__group">
            <span class="docs-apid-rail__heading">Resources</span>
            <ul class="docs-apid-rail__list">
              <li><a routerLink="/api" class="docs-apid-rail__item">All packages</a></li>
              <li><a routerLink="/components" class="docs-apid-rail__item">Components</a></li>
              <li><a routerLink="/quickstart" class="docs-apid-rail__item">Quickstart</a></li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsApiDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('slug') ?? '' },
  );

  protected readonly allPackages = PRODUCTIVE_PACKAGE_GUIDES;
  protected readonly totalComponentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly packageGuide = computed(() => findProductivePackageGuide(this.slug()) ?? null);
  protected readonly adaptiveExamples = computed(() => PRODUCTIVE_COMPONENT_DOCS.slice(0, 12));
  protected readonly importExample = computed(() => this.packageGuide()?.example ?? '');
}
