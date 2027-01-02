import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import {
  PRODUCTIVE_RELEASE_ASSETS,
  PRODUCTIVE_VALIDATION_COMMANDS,
  type ProductiveReleaseAsset,
} from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

interface ReleaseEntry {
  readonly version: string;
  readonly status: 'latest' | 'stable' | 'superseded';
  readonly asset: ProductiveReleaseAsset;
}

const POLICY_ICONS: Readonly<Record<string, AfIconName>> = {
  scope: 'target',
  'public-api': 'table',
  'semver-policy': 'repeat',
  'quality-gates': 'circle-check',
  'release-operations': 'settings',
  'release-checklist': 'check-square',
  'support-policy': 'clock',
};

function extractVersion(asset: ProductiveReleaseAsset): string {
  const match = /(\d+\.\d+\.\d+)/.exec(asset.sourcePath) ?? /(\d+\.\d+\.\d+)/.exec(asset.title);
  return match ? match[1] : asset.slug;
}

const RELEASE_ENTRIES: readonly ReleaseEntry[] = PRODUCTIVE_RELEASE_ASSETS
  .filter((asset) => asset.slug.startsWith('release-notes-'))
  .map((asset, index) => {
    const version = extractVersion(asset);
    const status: ReleaseEntry['status'] = index === 0
      ? 'latest'
      : asset.title.toLowerCase().includes('verification')
        ? 'superseded'
        : 'stable';
    return { version, status, asset };
  });

const GOVERNANCE_DOCS: readonly ProductiveReleaseAsset[] = PRODUCTIVE_RELEASE_ASSETS.filter(
  (asset) => !asset.slug.startsWith('release-notes-'),
);

const RELEASE_TOC = [
  { id: 'latest', label: 'Latest release' },
  { id: 'changelog', label: 'Release history' },
  { id: 'governance', label: 'Governance & policies' },
  { id: 'validation', label: 'Validation gate' },
] as const;

@Component({
  selector: 'app-docs-release-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-release.page.scss',
  template: `
    <div class="docs-rel-layout">
      <div class="docs-rel-content">
        <nav class="docs-rel-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-rel-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>Release</span>
        </nav>

        <header class="docs-rel-header">
          <div class="docs-rel-header__title-row">
            <h1>Release</h1>
            @if (latestRelease) {
              <span class="docs-rel-pill">v{{ latestRelease.version }} &middot; Latest stable</span>
            }
          </div>
          <p class="docs-rel-header__lead">
            Track version history, semver commitments and the production quality gate. Every stable release aligns the
            public npm packages, documentation portal and MCP server under a single verified version.
          </p>
          <div class="docs-rel-actions">
            @if (latestRelease) {
              <a [routerLink]="latestRelease.asset.route" class="docs-rel-btn docs-rel-btn--primary">
                Read v{{ latestRelease.version }} notes <af-icon name="arrow-right" size="xs" />
              </a>
            }
            <a routerLink="/docs/release-checklist" class="docs-rel-btn">Release checklist</a>
            <a routerLink="/docs/semver-policy" class="docs-rel-btn docs-rel-btn--ghost">Semver policy</a>
          </div>
        </header>

        @if (latestRelease; as current) {
          <section id="latest" class="docs-rel-section" aria-labelledby="rel-latest-heading">
            <h2 id="rel-latest-heading">Latest release</h2>
            <article class="docs-rel-spotlight">
              <div class="docs-rel-spotlight__top">
                <div>
                  <div class="docs-rel-spotlight__badges">
                    <span class="docs-rel-version-tag docs-rel-version-tag--latest">v{{ current.version }}</span>
                    <span class="docs-rel-meta-tag">npm latest</span>
                    <span class="docs-rel-meta-tag">release:production:check</span>
                  </div>
                  <h3>{{ current.asset.title }}</h3>
                  <p>{{ current.asset.summary }}</p>
                </div>
                <a [routerLink]="current.asset.route" class="docs-rel-spotlight__cta">
                  Full release notes <af-icon name="arrow-right" size="xs" />
                </a>
              </div>

              <dl class="docs-rel-strip">
                <div class="docs-rel-strip__cell">
                  <dt>Current line</dt>
                  <dd>{{ current.version }} stable</dd>
                </div>
                <div class="docs-rel-strip__cell">
                  <dt>Aligned artifacts</dt>
                  <dd>7 npm packages + MCP</dd>
                </div>
                <div class="docs-rel-strip__cell">
                  <dt>Release gate</dt>
                  <dd>release:production:check</dd>
                </div>
              </dl>
            </article>
          </section>
        }

        <section id="changelog" class="docs-rel-section" aria-labelledby="rel-changelog-heading">
          <div class="docs-rel-section__head">
            <div>
              <h2 id="rel-changelog-heading">Release history</h2>
              <p class="docs-rel-section__lead">
                Chronological notes for published versions and tagged verification builds across major versions.
              </p>
            </div>
            <span class="docs-rel-count">{{ releases.length }} versions</span>
          </div>

          <div class="docs-rel-list">
            @for (entry of releases; track entry.asset.sourcePath) {
              <a [routerLink]="entry.asset.route" class="docs-rel-row">
                <div class="docs-rel-row__version">
                  <span
                    class="docs-rel-version-tag"
                    [class.docs-rel-version-tag--latest]="entry.status === 'latest'"
                    [class.docs-rel-version-tag--muted]="entry.status === 'superseded'"
                  >
                    v{{ entry.version }}
                  </span>
                  @if (entry.status === 'latest') {
                    <span class="docs-rel-status docs-rel-status--latest">Latest</span>
                  } @else if (entry.status === 'superseded') {
                    <span class="docs-rel-status docs-rel-status--muted">Superseded</span>
                  }
                </div>

                <div class="docs-rel-row__body">
                  <h3>{{ entry.asset.title }}</h3>
                  <p>{{ entry.asset.summary }}</p>
                </div>

                <span class="docs-rel-row__action">
                  Notes <af-icon name="arrow-right" size="xs" />
                </span>
              </a>
            }
          </div>
        </section>

        <section id="governance" class="docs-rel-section" aria-labelledby="rel-governance-heading">
          <div class="docs-rel-section__head">
            <div>
              <h2 id="rel-governance-heading">Governance &amp; policies</h2>
              <p class="docs-rel-section__lead">
                Scope boundaries, semver rules, quality budgets and publish operations that govern every release.
              </p>
            </div>
            <span class="docs-rel-count">{{ governanceDocs.length }} documents</span>
          </div>

          <div class="docs-rel-policy-list">
            @for (doc of governanceDocs; track doc.sourcePath) {
              <a [routerLink]="doc.route" class="docs-rel-policy">
                <span class="docs-rel-policy__icon" aria-hidden="true">
                  <af-icon [name]="policyIcon(doc.slug)" size="sm" />
                </span>
                <div class="docs-rel-policy__body">
                  <h3>{{ doc.title }}</h3>
                  <p>{{ doc.summary }}</p>
                </div>
                <af-icon class="docs-rel-policy__arrow" name="chevron-right" size="xs" />
              </a>
            }
          </div>
        </section>

        <section id="validation" class="docs-rel-section" aria-labelledby="rel-validation-heading">
          <h2 id="rel-validation-heading">Validation gate &amp; publish reality</h2>
          <p class="docs-rel-section__lead">
            Run the local production gate before tagging a release or publishing packages to npm.
          </p>

          <docs-code-block
            [code]="commandsText"
            language="bash"
            filename="terminal"
          />

          <ul class="docs-rel-facts">
            <li>
              <af-icon name="circle-check" size="xs" />
              <span>The docs app is now its own Angular project.</span>
            </li>
            <li>
              <af-icon name="circle-check" size="xs" />
              <span>The productive markdown corpus under <code>docs/productive/</code> remains the authored source of truth.</span>
            </li>
            <li>
              <af-icon name="circle-check" size="xs" />
              <span><code>pnpm release:production:check</code> rebuilds stable packages and validates production tarballs, bundle budgets and smoke tests.</span>
            </li>
          </ul>
        </section>
      </div>

      <aside class="docs-rel-rail" aria-label="On this page">
        <div class="docs-rel-rail__inner">
          <div class="docs-rel-rail__group">
            <span class="docs-rel-rail__heading">Versions</span>
            <ul class="docs-rel-rail__list">
              @for (entry of releases; track entry.asset.sourcePath) {
                <li>
                  <a [routerLink]="entry.asset.route" class="docs-rel-rail__item docs-rel-rail__item--mono">
                    <span>v{{ entry.version }}</span>
                    @if (entry.status === 'latest') {
                      <span class="docs-rel-rail__badge">latest</span>
                    }
                  </a>
                </li>
              }
            </ul>
          </div>

          <div class="docs-rel-rail__group">
            <span class="docs-rel-rail__heading">On this page</span>
            <ul class="docs-rel-rail__list">
              @for (item of toc; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-rel-rail__item"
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
export class DocsReleasePageComponent {
  protected readonly releases = RELEASE_ENTRIES;
  protected readonly latestRelease = RELEASE_ENTRIES[0] ?? null;
  protected readonly governanceDocs = GOVERNANCE_DOCS;
  protected readonly commandsText = PRODUCTIVE_VALIDATION_COMMANDS.join('\n');
  protected readonly toc = RELEASE_TOC;

  protected readonly activeSection = signal<string>('latest');

  protected policyIcon(slug: string): AfIconName {
    return POLICY_ICONS[slug] ?? 'file-text';
  }

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
