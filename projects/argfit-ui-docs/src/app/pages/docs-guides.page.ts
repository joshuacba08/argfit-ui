import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import {
  PRODUCTIVE_COMPONENT_DOCS,
  PRODUCTIVE_GUIDE_CARDS,
  PRODUCTIVE_MIGRATION_CHECKLIST,
  type ProductiveGuideCard,
} from '../docs-data';

interface GuideSection {
  readonly id: string;
  readonly title: string;
  readonly lead: string;
  readonly guides: readonly ProductiveGuideCard[];
}

const GUIDE_ICONS: Readonly<Record<string, AfIconName>> = {
  accessibility: 'eye',
  theming: 'panel-top',
  quickstart: 'download',
  'enterprise-readiness': 'layout-dashboard',
  'migration-beta-to-1-0': 'repeat',
  'migration-2-to-3': 'zap',
  'migration-1-to-2': 'zap',
  'quality-gates': 'circle-check',
  'release-operations': 'settings',
  'release-checklist': 'check-square',
  'support-policy': 'clock',
};

const ARCHITECTURE_SLUGS = new Set(['accessibility', 'theming', 'quickstart', 'enterprise-readiness']);
const MIGRATION_SLUGS = new Set(['migration-beta-to-1-0', 'migration-1-to-2', 'migration-2-to-3']);

function buildGuideSections(): readonly GuideSection[] {
  return [
    {
      id: 'architecture',
      title: 'Architecture & UX',
      lead: 'Accessibility baseline, token-first theming, installable PWAs and enterprise screen posture.',
      guides: PRODUCTIVE_GUIDE_CARDS.filter((g) => ARCHITECTURE_SLUGS.has(g.slug)),
    },
    {
      id: 'migrations',
      title: 'Migrations',
      lead: 'Upgrade playbooks for moving between prerelease, 1.x, 2.x and the current 3.x adaptive line.',
      guides: PRODUCTIVE_GUIDE_CARDS.filter((g) => MIGRATION_SLUGS.has(g.slug)),
    },
    {
      id: 'operations',
      title: 'Production & governance',
      lead: 'Quality gates, npm publishing rules, pre-tag release checklists and support commitments.',
      guides: PRODUCTIVE_GUIDE_CARDS.filter(
        (g) => !ARCHITECTURE_SLUGS.has(g.slug) && !MIGRATION_SLUGS.has(g.slug),
      ),
    },
  ];
}

const GUIDES_TOC = [
  { id: 'architecture', label: 'Architecture & UX' },
  { id: 'migrations', label: 'Migrations' },
  { id: 'operations', label: 'Production & governance' },
  { id: 'migration-posture', label: 'Migration posture' },
] as const;

@Component({
  selector: 'app-docs-guides-page',
  imports: [RouterLink, AfIconComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-guides.page.scss',
  template: `
    <div class="docs-guides-layout">
      <div class="docs-guides-content">
        <nav class="docs-guides-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-guides-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>Guides</span>
        </nav>

        <header class="docs-guides-header">
          <div class="docs-guides-header__title-row">
            <h1>Guides</h1>
            <span class="docs-guides-pill">{{ totalGuides }} operational guides</span>
          </div>
          <p class="docs-guides-header__lead">
            Deep-dive guidance for accessibility, token theming, PWA architecture, migrations and production release
            operations across the ArgFit UI contract.
          </p>
          <div class="docs-guides-actions">
            <a routerLink="/docs/theming" class="docs-guides-btn docs-guides-btn--primary">
              Theming guide <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/docs/accessibility" class="docs-guides-btn">Accessibility</a>
            <a routerLink="/release" class="docs-guides-btn docs-guides-btn--ghost">Release notes</a>
          </div>
        </header>

        @for (section of sections; track section.id) {
          <section [id]="section.id" class="docs-guides-section" [attr.aria-labelledby]="'guides-' + section.id">
            <div class="docs-guides-section__head">
              <div>
                <h2 [id]="'guides-' + section.id">{{ section.title }}</h2>
                <p class="docs-guides-section__lead">{{ section.lead }}</p>
              </div>
              <span class="docs-guides-count">{{ section.guides.length }} guides</span>
            </div>

            <div class="docs-guides-grid">
              @for (guide of section.guides; track guide.sourcePath) {
                <a [routerLink]="guide.route" class="docs-guides-card">
                  <div class="docs-guides-card__top">
                    <span class="docs-guides-card__icon" aria-hidden="true">
                      <af-icon [name]="iconFor(guide.slug)" size="sm" />
                    </span>
                    <div class="docs-guides-card__title-wrap">
                      <h3>{{ guide.title }}</h3>
                      <p class="docs-guides-card__summary">{{ guide.summary }}</p>
                    </div>
                    <af-icon class="docs-guides-card__arrow" name="arrow-right" size="xs" />
                  </div>

                  <ul class="docs-guides-card__bullets">
                    @for (bullet of guide.bullets; track bullet) {
                      <li>{{ bullet }}</li>
                    }
                  </ul>
                </a>
              }
            </div>
          </section>
        }

        <section id="migration-posture" class="docs-guides-section" aria-labelledby="guides-migration-heading">
          <div class="docs-guides-section__head">
            <div>
              <h2 id="guides-migration-heading">Migration posture</h2>
              <p class="docs-guides-section__lead">
                Beta and Beta+ to 1.0 checklist for aligning package versions and removing experimental assumptions.
              </p>
            </div>
            <span class="docs-guides-source">docs/productive/migration-beta-to-1-0.md</span>
          </div>

          <ul class="docs-guides-checklist">
            @for (step of migrationChecklist; track step) {
              <li>
                <af-icon name="circle-check" size="xs" />
                <span>{{ step }}</span>
              </li>
            }
          </ul>

          <div class="docs-guides-posture-foot">
            <a routerLink="/docs/migration-beta-to-1-0" class="docs-guides-inline-link">
              Read full migration guide <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/docs/migration-1-to-2" class="docs-guides-inline-link">
              Read 1.x to 2.0 guide <af-icon name="arrow-right" size="xs" />
            </a>
          </div>

          <div class="docs-guides-note">
            <af-icon name="info" size="sm" />
            <span>
              The authored Markdown corpus under <code>docs/productive/</code> remains the repository source of truth
              for release reviews, CI guards and consumer documentation.
            </span>
          </div>
        </section>
      </div>

      <aside class="docs-guides-rail" aria-label="On this page">
        <div class="docs-guides-rail__inner">
          <div class="docs-guides-rail__group">
            <span class="docs-guides-rail__heading">Resources</span>
            <ul class="docs-guides-rail__list">
              <li><a routerLink="/quickstart" class="docs-guides-rail__item">Quickstart</a></li>
              <li><a routerLink="/pwa" class="docs-guides-rail__item">PWA setup</a></li>
              <li>
                <a routerLink="/components" class="docs-guides-rail__item">
                  <span>Components</span>
                  <span class="docs-guides-rail__badge">{{ componentCount }}</span>
                </a>
              </li>
              <li><a routerLink="/api" class="docs-guides-rail__item">API reference</a></li>
              <li><a routerLink="/release" class="docs-guides-rail__item">Release gate</a></li>
            </ul>
          </div>

          <div class="docs-guides-rail__group">
            <span class="docs-guides-rail__heading">On this page</span>
            <ul class="docs-guides-rail__list">
              @for (item of toc; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-guides-rail__item"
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
export class DocsGuidesPageComponent {
  protected readonly sections = buildGuideSections();
  protected readonly totalGuides = PRODUCTIVE_GUIDE_CARDS.length;
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly migrationChecklist = PRODUCTIVE_MIGRATION_CHECKLIST;
  protected readonly toc = GUIDES_TOC;

  protected readonly activeSection = signal<string>('architecture');

  protected iconFor(slug: string): AfIconName {
    return GUIDE_ICONS[slug] ?? 'file-text';
  }

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
