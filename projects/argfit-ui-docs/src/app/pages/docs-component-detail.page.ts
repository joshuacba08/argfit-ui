import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { findProductiveComponentDoc, PRODUCTIVE_COMPONENT_DOCS } from '../docs-data';
import { DocsComponentDocComponent } from '../shared/docs-component-doc.component';

@Component({
  selector: 'app-docs-component-detail-page',
  imports: [RouterLink, DocsComponentDocComponent],
  host: {
    class: 'docs-page',
  },
  template: `
    @if (componentDoc(); as component) {
      <app-docs-component-doc [component]="component" />
    } @else {
      <section class="docs-empty-state" aria-label="Component detail">
        <span class="docs-kicker">Component detail</span>
        <h1>Component not found</h1>
        <p class="docs-page__lead">The requested component route does not exist in the productive catalog.</p>
        <div class="docs-action-row">
          <a routerLink="/components" [queryParams]="{ view: 'catalog' }" class="docs-action-link">Back to components</a>
          <a routerLink="/search" class="docs-action-link docs-action-link--secondary">Search docs</a>
        </div>
        @if (fallbackComponents.length > 0) {
          <div class="docs-pm-related-grid" aria-label="Related components">
            @for (item of fallbackComponents; track item.slug) {
              <a [routerLink]="item.route" class="docs-pm-related-card">
                <strong>{{ item.name }}</strong>
                <code>&lt;{{ item.selector }}&gt;</code>
              </a>
            }
          </div>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsComponentDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('slug') ?? '' },
  );

  protected readonly componentDoc = computed(() => findProductiveComponentDoc(this.slug()) ?? null);
  protected readonly fallbackComponents = PRODUCTIVE_COMPONENT_DOCS.slice(0, 4);
}
