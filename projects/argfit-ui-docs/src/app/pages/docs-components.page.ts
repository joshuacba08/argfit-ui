import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import {
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_COMPONENT_GROUPS,
  type ProductiveComponentCategory,
  type ProductiveComponentDoc,
} from '../docs-data';
import { DocsComponentDocComponent } from '../shared/docs-component-doc.component';

const SHORT_FAMILY_LABELS: Readonly<Record<string, string>> = {
  'Foundation and base composition': 'Foundation',
  'Analytics, feedback and status': 'Analytics & Feedback',
  'Overlay and identity': 'Overlay & Identity',
  'Forms and selection': 'Forms & Selection',
  'Data, hierarchy and workflow': 'Data & Workflow',
  'Calendar and scheduling': 'Calendar',
  'Layout and navigation': 'Layout & Navigation',
};

@Component({
  selector: 'app-docs-components-page',
  imports: [DocsComponentDocComponent],
  host: {
    class: 'docs-page',
  },
  template: `
    @if (viewMode() === 'catalog') {
      <div class="docs-pm-layout docs-pm-layout--catalog">
        <div class="docs-pm-content">
          <nav class="docs-pm-breadcrumb" aria-label="Breadcrumb">
            <span>Components</span>
            <span class="docs-pm-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
            <span>Catalog</span>
          </nav>

          <header class="docs-pm-header">
            <span class="docs-kicker">Stable component catalog</span>
            <h1>Components</h1>
            <p class="docs-pm-header__lead">
              Browse the catalog of {{ stableComponentCount() }} adaptive public components across {{ familyCount }} families.
              Select any component to inspect its live preview, usage snippets, examples and API reference.
            </p>
          </header>

          <section class="docs-pm-catalog-controls" aria-label="Component discovery controls">
            <div class="docs-pm-catalog-pills" role="group" aria-label="Filter by family">
              <button
                type="button"
                class="docs-pm-option-pill"
                [class.is-active]="activeFamily() === 'all'"
                (click)="setFamily('all')"
              >
                All ({{ stableComponentCount() }})
              </button>
              @for (group of groups; track group.family) {
                <button
                  type="button"
                  class="docs-pm-option-pill"
                  [class.is-active]="activeFamily() === group.family"
                  (click)="setFamily(group.family)"
                >
                  {{ familyShortLabel(group.family) }}
                </button>
              }
            </div>

            <div class="docs-pm-catalog-meta">
              <label class="docs-pm-catalog-select">
                <span>Category</span>
                <select [value]="activeCategory()" (change)="setCategoryFromEvent($event)" aria-label="Filter components by category">
                  <option value="all">All categories</option>
                  @for (category of categories; track category) {
                    <option [value]="category">{{ category }}</option>
                  }
                </select>
              </label>

              @if (activeFamily() !== 'all' || activeCategory() !== 'all') {
                <button type="button" class="docs-pm-option-pill" (click)="resetFilters()">
                  Clear filters
                </button>
              }
            </div>
          </section>

          @if (visibleGroups().length > 0) {
            <div class="docs-pm-catalog-groups" aria-label="Component index">
              @for (group of visibleGroups(); track group.family) {
                <section [id]="familyAnchorId(group.family)" class="docs-pm-section">
                  <div class="docs-pm-section__head">
                    <h2>{{ familyShortLabel(group.family) }}</h2>
                    <span class="docs-pm-count">{{ group.components.length }}</span>
                  </div>
                  <p class="docs-pm-section__desc">{{ group.summary }}</p>

                  <div class="docs-pm-catalog-grid">
                    @for (component of group.components; track component.slug) {
                      <button
                        type="button"
                        class="docs-pm-catalog-card"
                        (click)="selectComponent(component.slug)"
                      >
                        <div class="docs-pm-catalog-card__top">
                          <strong>{{ component.name }}</strong>
                          <code>&lt;{{ component.selector }}&gt;</code>
                        </div>
                        <p class="docs-pm-catalog-card__summary">{{ component.summary }}</p>
                        <div class="docs-pm-catalog-card__foot">
                          <span>{{ component.category }}</span>
                          <span>{{ component.api.inputs.length }} inputs &middot; {{ component.api.outputs.length }} outputs</span>
                        </div>
                      </button>
                    }
                  </div>
                </section>
              }
            </div>
          } @else {
            <section class="docs-empty-state" aria-live="polite">
              <span class="docs-kicker">No matching components</span>
              <strong>Try a broader filter combination</strong>
              <p class="docs-page__lead">The current family and category filters do not overlap in the public component catalog.</p>
              <button type="button" class="docs-pm-option-pill" (click)="resetFilters()">Reset filters</button>
            </section>
          }
        </div>

        <aside class="docs-pm-rail" aria-label="Component families">
          <div class="docs-pm-rail__inner">
            <section class="docs-pm-rail__group">
              <span class="docs-pm-rail__heading">Catalog</span>
              <ul class="docs-pm-rail__list">
                <li>
                  <button
                    type="button"
                    class="docs-pm-rail__item"
                    (click)="selectComponent(defaultComponentSlug)"
                  >
                    Back to component view
                  </button>
                </li>
              </ul>
            </section>

            <section class="docs-pm-rail__group">
              <span class="docs-pm-rail__heading">On this page</span>
              <ul class="docs-pm-rail__list">
                @for (group of visibleGroups(); track group.family) {
                  <li>
                    <button
                      type="button"
                      class="docs-pm-rail__item"
                      (click)="scrollToFamily(group.family)"
                    >
                      <span>{{ familyShortLabel(group.family) }}</span>
                      <span class="docs-pm-rail__badge">{{ group.components.length }}</span>
                    </button>
                  </li>
                }
              </ul>
            </section>
          </div>
        </aside>
      </div>
    } @else if (selectedComponent(); as component) {
      <app-docs-component-doc [component]="component" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsComponentsPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly components = PRODUCTIVE_COMPONENT_DOCS;
  protected readonly groups = PRODUCTIVE_COMPONENT_GROUPS;
  protected readonly categories = Array.from(new Set(PRODUCTIVE_COMPONENT_DOCS.map((component) => component.category))).sort();
  protected readonly defaultComponentSlug = 'button';
  protected readonly viewMode = signal<'doc' | 'catalog'>('doc');
  protected readonly activeFamily = signal<string | 'all'>('all');
  protected readonly activeCategory = signal<ProductiveComponentCategory | 'all'>('all');
  protected readonly selectedSlug = signal<string | null>(null);
  private readonly knownFamilies = new Set(PRODUCTIVE_COMPONENT_GROUPS.map((group) => group.family));
  private readonly knownCategories = new Set<ProductiveComponentCategory>(this.categories);
  private readonly knownSlugs = new Set(PRODUCTIVE_COMPONENT_DOCS.map((component) => component.slug));
  protected readonly familyCount = PRODUCTIVE_COMPONENT_GROUPS.length;
  protected readonly stableComponentCount = computed(() =>
    PRODUCTIVE_COMPONENT_GROUPS.reduce((total, group) => total + group.components.length, 0),
  );
  protected readonly filteredComponents = computed(() =>
    this.components.filter((component) => this.matchesActiveFilters(component)),
  );
  protected readonly visibleGroups = computed(() =>
    this.groups.map((group) => ({
      ...group,
      components: group.components.filter((component) => this.matchesActiveFilters(component)),
    })).filter((group) => group.components.length > 0),
  );
  protected readonly selectedComponent = computed(() => {
    const slug = this.selectedSlug();
    if (slug) {
      const exact = this.components.find((component) => component.slug === slug);
      if (exact) {
        return exact;
      }
    }
    return this.components.find((component) => component.slug === this.defaultComponentSlug) ?? this.components[0] ?? null;
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const view = params.get('view');
      const family = params.get('family');
      const category = params.get('category');
      const component = params.get('component');

      this.viewMode.set(view === 'catalog' || Boolean(family) || Boolean(category) ? 'catalog' : 'doc');
      this.activeFamily.set(family && this.knownFamilies.has(family) ? family : 'all');
      this.activeCategory.set(category && this.isKnownCategory(category) ? category : 'all');
      this.selectedSlug.set(component && this.knownSlugs.has(component) ? component : null);
    });
  }

  protected setFamily(family: string | 'all'): void {
    this.activeFamily.set(family);
    this.updateFilterUrl();
  }

  protected setCategory(category: ProductiveComponentCategory | 'all'): void {
    this.activeCategory.set(category);
    this.updateFilterUrl();
  }

  protected setCategoryFromEvent(event: Event): void {
    const value = event.target instanceof HTMLSelectElement ? event.target.value : 'all';
    if (value === 'all') {
      this.setCategory('all');
      return;
    }
    this.setCategory(this.isKnownCategory(value) ? value : 'all');
  }

  protected resetFilters(): void {
    this.activeFamily.set('all');
    this.activeCategory.set('all');
    this.updateFilterUrl();
  }

  protected selectComponent(slug: string): void {
    this.selectedSlug.set(slug);
    void this.router.navigate(['/components', slug]);
  }

  protected familyShortLabel(family: string): string {
    return SHORT_FAMILY_LABELS[family] ?? family;
  }

  protected familyAnchorId(family: string): string {
    return `family-${family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  }

  protected scrollToFamily(family: string): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.getElementById(this.familyAnchorId(family))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private matchesActiveFilters(component: ProductiveComponentDoc): boolean {
    return (this.activeFamily() === 'all' || component.family === this.activeFamily())
      && (this.activeCategory() === 'all' || component.category === this.activeCategory());
  }

  private updateFilterUrl(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        view: 'catalog',
        family: this.activeFamily() === 'all' ? null : this.activeFamily(),
        category: this.activeCategory() === 'all' ? null : this.activeCategory(),
        component: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  private isKnownCategory(category: string): category is ProductiveComponentCategory {
    return this.knownCategories.has(category as ProductiveComponentCategory);
  }
}
