import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';

import { AfIconComponent } from '@argfit-ui/primitives';

import {
  findProductiveDoc,
  PRODUCTIVE_GUIDE_CARDS,
  PRODUCTIVE_RELEASE_ASSETS,
} from '../docs-data';
import { DocsMarkdownComponent } from '../shared/docs-markdown.component';
import type { MarkdownLinkResolver } from '../shared/markdown';

const WELL_KNOWN_DOC_ROUTES: Readonly<Record<string, string>> = {
  components: '/components',
  'api-reference': '/api',
  quickstart: '/quickstart',
};

type ContentState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly markdown: string };

const INITIAL_CONTENT_STATE: ContentState = { status: 'loading' };

@Component({
  selector: 'app-docs-content-detail-page',
  imports: [RouterLink, AfIconComponent, DocsMarkdownComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-content-detail.page.scss',
  template: `
    <div class="docs-doc-layout">
      <div class="docs-doc-content">
        @if (doc(); as ref) {
          <nav class="docs-doc-breadcrumb" aria-label="Breadcrumb">
            <a [routerLink]="ref.backRoute">{{ ref.section === 'guide' ? 'Guides' : 'Release' }}</a>
            <span class="docs-doc-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
            <span>{{ ref.title }}</span>
          </nav>

          <header class="docs-doc-header">
            <div class="docs-doc-header__title-row">
              <h1>{{ ref.title }}</h1>
            </div>
            <p class="docs-doc-header__lead">{{ ref.summary }}</p>
            <div class="docs-doc-meta">
              <a [routerLink]="ref.backRoute" class="docs-doc-back">
                <af-icon name="arrow-left" size="xs" /> {{ ref.backLabel }}
              </a>
              <span class="docs-doc-source">{{ ref.sourcePath }}</span>
            </div>
          </header>

          @switch (content().status) {
            @case ('loading') {
              <div class="docs-doc-state">
                <strong>Loading content&hellip;</strong>
                <span>Fetching <code>{{ ref.sourcePath }}</code>.</span>
              </div>
            }
            @case ('error') {
              <div class="docs-doc-state">
                <strong>Could not load this document</strong>
                <span>
                  <code>{{ ref.sourcePath }}</code> did not respond. Run <code>pnpm sync:docs-content</code>
                  and reload, or open the file directly in the repository.
                </span>
              </div>
            }
            @case ('ready') {
              <article class="docs-doc-article">
                <docs-markdown [source]="contentMarkdown()" [linkResolver]="linkResolver" />
              </article>
            }
          }
        } @else {
          <section class="docs-doc-state">
            <h1>Document not found</h1>
            <p>This guide or release asset does not exist or may have moved.</p>
            <a routerLink="/guides" class="docs-doc-back">
              <af-icon name="arrow-left" size="xs" /> Browse guides
            </a>
          </section>
        }
      </div>

      <aside class="docs-doc-rail" aria-label="Related documents">
        <div class="docs-doc-rail__inner">
          <div class="docs-doc-rail__group">
            <span class="docs-doc-rail__heading">
              {{ doc()?.section === 'release' ? 'Release docs' : 'Guides' }}
            </span>
            <ul class="docs-doc-rail__list">
              @for (item of siblingDocs(); track item.route) {
                <li>
                  <a
                    [routerLink]="item.route"
                    class="docs-doc-rail__item"
                    [class.is-active]="doc()?.slug === item.slug"
                  >
                    {{ item.title }}
                  </a>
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
export class DocsContentDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);

  protected readonly doc = toSignal(
    this.route.paramMap.pipe(map((params) => findProductiveDoc(params.get('slug') ?? ''))),
    { initialValue: findProductiveDoc(this.route.snapshot.paramMap.get('slug') ?? '') },
  );

  protected readonly siblingDocs = computed(() => {
    const current = this.doc();
    if (current?.section === 'release') {
      return PRODUCTIVE_RELEASE_ASSETS.slice(0, 12);
    }
    return PRODUCTIVE_GUIDE_CARDS;
  });

  protected readonly content = toSignal(
    this.route.paramMap.pipe(
      map((params) => findProductiveDoc(params.get('slug') ?? '')),
      switchMap((ref) => {
        if (!ref) {
          return of<ContentState>({ status: 'error' });
        }

        return this.http.get(ref.contentUrl, { responseType: 'text' }).pipe(
          map((markdown): ContentState => ({ status: 'ready', markdown })),
          catchError(() => of<ContentState>({ status: 'error' })),
        );
      }),
    ),
    { initialValue: INITIAL_CONTENT_STATE },
  );

  protected readonly contentMarkdown = computed(() => {
    const state = this.content();
    return state.status === 'ready' ? state.markdown : '';
  });

  protected readonly linkResolver: MarkdownLinkResolver = (relativePath) => {
    const match = /^\.?\/?([\w.-]+)\.md$/.exec(relativePath.trim());
    if (!match) {
      return null;
    }

    const slug = match[1];
    if (slug in WELL_KNOWN_DOC_ROUTES) {
      return WELL_KNOWN_DOC_ROUTES[slug];
    }

    const target = findProductiveDoc(slug);
    return target ? `/docs/${target.slug}` : null;
  };
}
