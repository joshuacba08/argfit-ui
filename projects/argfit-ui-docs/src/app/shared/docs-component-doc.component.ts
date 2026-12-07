import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AfPlatformService, type AfPlatformPreference } from '@argfit-ui/core';

import { DocsComponentPreviewComponent } from '../docs-component-preview.component';
import {
  PRODUCTIVE_COMPONENT_DOCS,
  getProductiveFamilyGuide,
  type ProductiveComponentDoc,
  type ProductiveComponentVariation,
} from '../docs-data';
import { DocsCodeBlockComponent } from './code-block.component';

export type DocsResourceTab = 'features' | 'theming' | 'api';

export interface DocsTocItem {
  readonly id: string;
  readonly label: string;
  readonly nested?: boolean;
}

interface DocsComponentExample {
  readonly id: string;
  readonly title: string;
  readonly demoTag: string;
  readonly description: string;
  readonly highlightAttribute?: string;
  readonly highlightValues?: readonly string[];
  readonly kind: 'basic' | 'variation-multi' | 'variation-interactive' | 'states';
  readonly variation?: ProductiveComponentVariation;
  readonly booleanNames?: readonly string[];
  readonly code: string;
}

const MULTI_INSTANCE_INLINE_COMPONENTS = new Set([
  'AfButton',
  'AfBadge',
  'AfChip',
  'AfAvatar',
  'AfProgress',
  'AfSkeleton',
  'AfToggle',
  'AfCheckbox',
  'AfInlineMessage',
]);

const DESIGN_TOKEN_ROWS = [
  { token: '--af-bg-main', role: 'Canvas background surface across desktop and mobile shells.' },
  { token: '--af-bg-surface', role: 'Primary card, panel and control container surface.' },
  { token: '--af-bg-interactive', role: 'Hover and pressed state elevation for interactive elements.' },
  { token: '--af-text-main', role: 'Primary high-contrast foreground text.' },
  { token: '--af-text-soft', role: 'Secondary descriptions, helper text and metadata labels.' },
  { token: '--af-primary', role: 'Primary brand action accent and active control highlight.' },
  { token: '--af-border', role: 'Default hairline borders for containers and dividers.' },
  { token: '--af-focus-ring', role: 'Accessible keyboard focus indicator ring.' },
] as const;

function humanizeAttribute(attribute: string): string {
  return attribute
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/^\w/, (char) => char.toUpperCase());
}

function shortFamilyLabel(family: string): string {
  const map: Record<string, string> = {
    'Foundation and base composition': 'Foundation',
    'Analytics, feedback and status': 'Analytics & Feedback',
    'Overlay and identity': 'Overlay & Identity',
    'Forms and selection': 'Forms & Selection',
    'Data, hierarchy and workflow': 'Data & Workflow',
    'Calendar and scheduling': 'Calendar',
    'Layout and navigation': 'Layout & Navigation',
  };
  return map[family] ?? family;
}

@Component({
  selector: 'app-docs-component-doc',
  imports: [RouterLink, DocsComponentPreviewComponent, DocsCodeBlockComponent],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'docs-pm-layout',
  },
  template: `
    @if (component(); as comp) {
      <div class="docs-pm-content" aria-label="Component detail">
        <nav class="docs-pm-breadcrumb" aria-label="Breadcrumb">
          @if (showCatalogLink()) {
            <a routerLink="/components" [queryParams]="{ view: 'catalog' }">Components</a>
          } @else {
            <span>Components</span>
          }
          <span class="docs-pm-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>{{ familyShortLabel() }}</span>
        </nav>

        <header class="docs-pm-header">
          <div class="docs-pm-header__title-row">
            <h1>{{ comp.name }}</h1>
            <code class="docs-pm-header__selector">&lt;{{ comp.selector }}&gt;</code>
          </div>
          <p class="docs-pm-header__lead">{{ comp.summary }}</p>
        </header>

        <div class="docs-pm-mobile-tabs" role="tablist" aria-label="Component resources">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'features'"
            [class.is-active]="activeTab() === 'features'"
            (click)="selectTab('features')"
          >
            Features
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'theming'"
            [class.is-active]="activeTab() === 'theming'"
            (click)="selectTab('theming')"
          >
            Theming
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === 'api'"
            [class.is-active]="activeTab() === 'api'"
            (click)="selectTab('api')"
          >
            API
            <span class="docs-pm-mobile-tabs__count">{{ apiMemberCount() }}</span>
          </button>
          <button
            type="button"
            class="docs-pm-mobile-tabs__copy"
            (click)="copyMarkdown()"
          >
            {{ markdownCopyState() === 'copied' ? 'Copied MD' : 'Copy MD' }}
          </button>
        </div>

        @if (activeTab() === 'features') {
          <section class="docs-pm-hero-preview" aria-label="Interactive hero preview">
            <app-docs-component-preview
              [component]="comp"
              variant="hero"
              demoTag="PREVIEW"
              [codeOverride]="heroSnippet()"
              codeLanguage="typescript"
            />
          </section>

          <section id="usage" data-toc-section="usage" class="docs-pm-section">
            <h2>Usage</h2>
            <p class="docs-pm-section__desc">
              Import <code>{{ comp.name }}</code> from <code>{{ comp.importPath }}</code> and render the adaptive tag in your template.
            </p>
            <div class="docs-pm-usage-stack">
              <docs-code-block [code]="importLine()" language="typescript" [compact]="true" />
              <docs-code-block [code]="selectorLine()" language="html" [compact]="true" />
            </div>
          </section>

          <section id="examples" data-toc-section="examples" class="docs-pm-section">
            <h2>Examples</h2>

            <div class="docs-pm-example-list">
              @for (example of examples(); track example.id) {
                <article [id]="example.id" [attr.data-toc-section]="example.id" class="docs-pm-example">
                  <div class="docs-pm-example__head">
                    <h3>{{ example.title }}</h3>
                    <p class="docs-pm-example__desc">
                      {{ example.description }}
                      @if (example.highlightAttribute) {
                        Configure the <code>{{ example.highlightAttribute }}</code> input
                        @if (example.highlightValues && example.highlightValues.length > 0) {
                          with
                          @for (val of example.highlightValues; track val; let last = $last) {
                            <code>{{ val }}</code>@if (!last) {<span>, </span>}
                          }.
                        }
                      }
                    </p>
                  </div>

                  <div class="docs-pm-demo-card">
                    <div
                      class="docs-pm-demo-card__stage"
                      [class.docs-pm-demo-card__stage--multi]="example.kind === 'variation-multi'"
                    >
                      @if (example.kind === 'variation-multi' && example.variation; as variation) {
                        <div class="docs-pm-multi-row">
                          @for (val of variation.values.slice(0, 5); track val) {
                            <div class="docs-pm-multi-item">
                              <app-docs-component-preview
                                [component]="comp"
                                variant="stage"
                                [presetValues]="singlePreset(variation.attribute, val)"
                              />
                              <span class="docs-pm-multi-item__label">{{ val }}</span>
                            </div>
                          }
                        </div>
                      } @else if (example.kind === 'variation-interactive' && example.variation; as variation) {
                        <div class="docs-pm-interactive-demo">
                          <div class="docs-pm-option-bar" role="group" [attr.aria-label]="example.title + ' options'">
                            @for (val of variation.values; track val) {
                              <button
                                type="button"
                                class="docs-pm-option-pill"
                                [class.is-active]="activeExampleValue(example.id, variation.values) === val"
                                (click)="setExampleValue(example.id, val)"
                              >
                                {{ val }}
                              </button>
                            }
                          </div>
                          <div class="docs-pm-interactive-demo__canvas">
                            <app-docs-component-preview
                              [component]="comp"
                              variant="stage"
                              [presetValues]="singlePreset(variation.attribute, activeExampleValue(example.id, variation.values))"
                            />
                          </div>
                        </div>
                      } @else if (example.kind === 'states' && example.booleanNames; as bools) {
                        <div class="docs-pm-interactive-demo">
                          <div class="docs-pm-option-bar" role="group" aria-label="Component state toggles">
                            @for (boolName of bools; track boolName) {
                              <button
                                type="button"
                                class="docs-pm-option-pill"
                                [class.is-active]="isExampleBoolOn(boolName)"
                                (click)="toggleExampleBool(boolName)"
                              >
                                {{ boolName }}: {{ isExampleBoolOn(boolName) ? 'true' : 'false' }}
                              </button>
                            }
                          </div>
                          <div class="docs-pm-interactive-demo__canvas">
                            <app-docs-component-preview
                              [component]="comp"
                              variant="stage"
                              [presetBooleans]="exampleBoolState()"
                            />
                          </div>
                        </div>
                      } @else {
                        <app-docs-component-preview
                          [component]="comp"
                          variant="stage"
                        />
                      }
                    </div>

                    <div class="docs-pm-demo-bar">
                      <div class="docs-pm-demo-bar__left">
                        <span class="docs-pm-demo-bar__pill">{{ example.demoTag }}</span>
                      </div>
                      <div class="docs-pm-demo-bar__actions">
                        <button
                          type="button"
                          class="docs-pm-demo-bar__btn docs-pm-demo-bar__btn--icon"
                          [class.is-active]="isExampleExpanded(example.id)"
                          (click)="toggleExampleExpanded(example.id)"
                          [attr.aria-expanded]="isExampleExpanded(example.id)"
                          [attr.aria-label]="isExampleExpanded(example.id) ? 'Collapse code' : 'Expand code'"
                          [title]="isExampleExpanded(example.id) ? 'Collapse code' : 'Expand code'"
                        >
                          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            @if (isExampleExpanded(example.id)) {
                              <path d="M6 10 2.5 13.5M10 6l3.5-3.5M6 10v3M6 10H3M10 6V3M10 6h3" />
                            } @else {
                              <path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9" />
                            }
                          </svg>
                        </button>
                        <button
                          type="button"
                          class="docs-pm-demo-bar__btn docs-pm-demo-bar__btn--icon"
                          [attr.data-state]="exampleCopyStatus(example.id)"
                          (click)="copyExampleCode(example.id, example.code)"
                          [attr.aria-label]="exampleCopyStatus(example.id) === 'copied' ? 'Copied' : 'Copy snippet'"
                          [title]="exampleCopyStatus(example.id) === 'copied' ? 'Copied' : 'Copy snippet'"
                        >
                          @if (exampleCopyStatus(example.id) === 'copied') {
                            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                            </svg>
                          } @else {
                            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                              <path d="M10.5 5.5V3.75A1.25 1.25 0 0 0 9.25 2.5h-5.5A1.25 1.25 0 0 0 2.5 3.75v5.5A1.25 1.25 0 0 0 3.75 10.5H5.5" />
                            </svg>
                          }
                        </button>
                      </div>
                    </div>

                    <div class="docs-pm-demo-code">
                      <docs-code-block
                        [code]="example.code"
                        language="typescript"
                        [compact]="true"
                        [frameless]="true"
                        [showLineNumbers]="true"
                        [maxHeight]="isExampleExpanded(example.id) ? null : '260px'"
                      />
                    </div>
                  </div>
                </article>
              }
            </div>
          </section>

          <section id="accessibility" data-toc-section="accessibility" class="docs-pm-section">
            <h2>Accessibility</h2>
            <div class="docs-pm-prose-card">
              <div class="docs-pm-prose-card__row">
                <h3>Screen Reader &amp; Keyboard Posture</h3>
                <p>{{ familyGuide()?.a11y }}</p>
              </div>
              <div class="docs-pm-prose-card__row">
                <h3>Recommended Usage</h3>
                <p>{{ familyGuide()?.usage }}</p>
              </div>
            </div>
          </section>
        }

        @if (activeTab() === 'api') {
          <section id="api-inputs" data-toc-section="api-inputs" class="docs-pm-section">
            <div class="docs-pm-section__head">
              <h2>Inputs</h2>
              <span class="docs-pm-count">{{ comp.api.inputs.length }}</span>
            </div>
            @if (comp.api.inputs.length > 0) {
              <div class="docs-pm-table-wrap">
                <table class="docs-pm-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Required</th>
                      <th>Values</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (input of comp.api.inputs; track input.name) {
                      <tr>
                        <td><code class="docs-pm-token docs-pm-token--primary">{{ input.name }}</code></td>
                        <td><code class="docs-pm-token">{{ input.type }}</code></td>
                        <td>{{ input.required ? 'Yes' : 'No' }}</td>
                        <td>
                          @if (input.values.length > 0) {
                            <div class="docs-pm-value-list">
                              @for (val of input.values; track val) {
                                <code class="docs-pm-token">{{ val }}</code>
                              }
                            </div>
                          } @else {
                            <span class="docs-pm-muted">&mdash;</span>
                          }
                        </td>
                        <td>{{ input.description }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="docs-pm-empty">This component does not expose public inputs.</p>
            }
          </section>

          <section id="api-outputs" data-toc-section="api-outputs" class="docs-pm-section">
            <div class="docs-pm-section__head">
              <h2>Outputs</h2>
              <span class="docs-pm-count">{{ comp.api.outputs.length }}</span>
            </div>
            @if (comp.api.outputs.length > 0) {
              <div class="docs-pm-table-wrap">
                <table class="docs-pm-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Payload</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (output of comp.api.outputs; track output.name) {
                      <tr>
                        <td><code class="docs-pm-token docs-pm-token--primary">{{ output.name }}</code></td>
                        <td><code class="docs-pm-token">{{ output.type }}</code></td>
                        <td>{{ output.description }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="docs-pm-empty">No emitted outputs &mdash; configured through inputs, slots or service state.</p>
            }
          </section>

          <section id="api-slots" data-toc-section="api-slots" class="docs-pm-section">
            <div class="docs-pm-section__head">
              <h2>Slots &amp; Template Directives</h2>
              <span class="docs-pm-count">{{ comp.api.slots.length }}</span>
            </div>
            @if (comp.api.slots.length > 0) {
              <div class="docs-pm-table-wrap">
                <table class="docs-pm-table">
                  <thead>
                    <tr>
                      <th>Directive Selector</th>
                      <th>Purpose</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (slot of comp.api.slots; track slot.selector) {
                      <tr>
                        <td><code class="docs-pm-token docs-pm-token--primary">{{ slot.selector }}</code></td>
                        <td>{{ slot.purpose }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="docs-pm-empty">No dedicated slot directives. Project default content or bind data inputs directly.</p>
            }
          </section>

          <section id="api-variations" data-toc-section="api-variations" class="docs-pm-section">
            <div class="docs-pm-section__head">
              <h2>Variations</h2>
              <span class="docs-pm-count">{{ comp.api.variations.length }}</span>
            </div>
            @if (comp.api.variations.length > 0) {
              <div class="docs-pm-table-wrap">
                <table class="docs-pm-table">
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      <th>Supported Values</th>
                      <th>Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (variation of comp.api.variations; track variation.attribute) {
                      <tr>
                        <td><code class="docs-pm-token docs-pm-token--primary">{{ variation.attribute }}</code></td>
                        <td>
                          <div class="docs-pm-value-list">
                            @for (val of variation.values; track val) {
                              <code class="docs-pm-token">{{ val }}</code>
                            }
                          </div>
                        </td>
                        <td>{{ variation.summary }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="docs-pm-empty">Configured primarily via data inputs or projected content.</p>
            }
          </section>
        }

        @if (activeTab() === 'theming') {
          <section id="theming-adaptive" data-toc-section="theming-adaptive" class="docs-pm-section">
            <h2>Adaptive Runtime</h2>
            <p class="docs-pm-section__desc">
              <code>{{ comp.name }}</code> exposes a single vendor-neutral API from <code>{{ comp.importPath }}</code> and switches between desktop density and touch-first mobile rendering via <code>AfPlatformService</code>.
            </p>
            <div class="docs-pm-prose-card">
              <div class="docs-pm-prose-card__row">
                <h3>Preview Renderer</h3>
                <p>Switch the active platform mode to verify both desktop and mobile adaptations live.</p>
                <div class="docs-pm-option-bar" role="group" aria-label="Switch platform renderer">
                  <button type="button" class="docs-pm-option-pill" [class.is-active]="platform.preference() === 'auto'" (click)="setPlatform('auto')">Auto</button>
                  <button type="button" class="docs-pm-option-pill" [class.is-active]="platform.preference() === 'desktop'" (click)="setPlatform('desktop')">Desktop</button>
                  <button type="button" class="docs-pm-option-pill" [class.is-active]="platform.preference() === 'mobile'" (click)="setPlatform('mobile')">Mobile</button>
                </div>
              </div>
              <div class="docs-pm-prose-card__row">
                <h3>Package Source</h3>
                <p><code>{{ comp.sourcePath }}</code></p>
              </div>
            </div>
          </section>

          <section id="theming-tokens" data-toc-section="theming-tokens" class="docs-pm-section">
            <h2>Design Tokens</h2>
            <p class="docs-pm-section__desc">
              Customize appearance using semantic CSS custom properties instead of targeting internal renderer selectors.
            </p>
            <div class="docs-pm-table-wrap">
              <table class="docs-pm-table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of designTokenRows; track row.token) {
                    <tr>
                      <td><code class="docs-pm-token docs-pm-token--primary">{{ row.token }}</code></td>
                      <td>{{ row.role }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          <section id="theming-related" data-toc-section="theming-related" class="docs-pm-section">
            <h2>Related components</h2>
            <p class="docs-pm-section__desc">
              Other public components in the <strong>{{ comp.family }}</strong> family.
            </p>
            <div class="docs-pm-related-grid" aria-label="Related components">
              @for (sibling of siblingComponents(); track sibling.slug) {
                <a [routerLink]="sibling.route" class="docs-pm-related-card">
                  <strong>{{ sibling.name }}</strong>
                  <code>&lt;{{ sibling.selector }}&gt;</code>
                  <span>{{ sibling.summary }}</span>
                </a>
              }
            </div>
          </section>
        }

        <footer class="docs-pm-pager" aria-label="Component pagination">
          @if (prevComponent(); as prev) {
            <a [routerLink]="prev.route" class="docs-pm-pager__link">
              <span class="docs-pm-pager__dir">&larr; Previous</span>
              <strong>{{ prev.name }}</strong>
            </a>
          } @else {
            <span></span>
          }

          @if (nextComponent(); as next) {
            <a [routerLink]="next.route" class="docs-pm-pager__link docs-pm-pager__link--next">
              <span class="docs-pm-pager__dir">Next &rarr;</span>
              <strong>{{ next.name }}</strong>
            </a>
          }
        </footer>
      </div>

      <aside class="docs-pm-rail" aria-label="Page resources and table of contents">
        <div class="docs-pm-rail__inner">
          <section class="docs-pm-rail__group">
            <span class="docs-pm-rail__heading">Resources</span>
            <ul class="docs-pm-rail__list">
              <li>
                <button
                  type="button"
                  class="docs-pm-rail__item"
                  [class.is-active]="activeTab() === 'features'"
                  (click)="selectTab('features')"
                >
                  Features
                </button>
              </li>
              <li>
                <button
                  type="button"
                  class="docs-pm-rail__item"
                  [class.is-active]="activeTab() === 'theming'"
                  (click)="selectTab('theming')"
                >
                  Theming
                </button>
              </li>
              <li>
                <button
                  type="button"
                  class="docs-pm-rail__item"
                  [class.is-active]="activeTab() === 'api'"
                  (click)="selectTab('api')"
                >
                  <span>API</span>
                  <span class="docs-pm-rail__badge">{{ apiMemberCount() }}</span>
                </button>
              </li>
              <li>
                <a [href]="comp.storybookUrl" class="docs-pm-rail__item">
                  <span>Storybook</span>
                  <span class="docs-pm-rail__ext" aria-hidden="true">&nearr;</span>
                </a>
              </li>
              <li>
                <button
                  type="button"
                  class="docs-pm-rail__item"
                  [class.is-copied]="markdownCopyState() === 'copied'"
                  (click)="copyMarkdown()"
                >
                  <span>{{ markdownCopyState() === 'copied' ? 'Copied Markdown' : 'Copy Markdown' }}</span>
                  <span class="docs-pm-rail__ext" aria-hidden="true">&hellip;</span>
                </button>
              </li>
            </ul>
          </section>

          <section class="docs-pm-rail__group">
            <span class="docs-pm-rail__heading">On this page</span>
            <ul class="docs-pm-rail__list">
              @for (item of tocItems(); track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-pm-rail__item"
                    [class.docs-pm-rail__item--nested]="item.nested"
                    [class.is-active]="activeAnchor() === item.id"
                    (click)="scrollToSection(item.id)"
                  >
                    {{ item.label }}
                  </button>
                </li>
              }
            </ul>
          </section>
        </div>
      </aside>
    }
  `,
  styleUrl: './docs-component-doc.component.scss',
})
export class DocsComponentDocComponent implements AfterViewInit, OnDestroy {
  readonly component = input.required<ProductiveComponentDoc>();
  readonly showCatalogLink = input(true);

  protected readonly platform = inject(AfPlatformService);
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly designTokenRows = DESIGN_TOKEN_ROWS;
  protected readonly activeTab = signal<DocsResourceTab>('features');
  protected readonly activeAnchor = signal<string>('usage');
  protected readonly markdownCopyState = signal<'idle' | 'copied'>('idle');
  protected readonly expandedExamples = signal<Readonly<Record<string, boolean>>>({});
  protected readonly exampleSelectedValues = signal<Readonly<Record<string, string>>>({});
  protected readonly exampleBoolState = signal<Readonly<Record<string, boolean>>>({});
  protected readonly exampleCopyState = signal<Readonly<Record<string, 'idle' | 'copied'>>>({});

  private observer: IntersectionObserver | null = null;
  private observerTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly familyShortLabel = computed(() => shortFamilyLabel(this.component().family));
  protected readonly familyGuide = computed(() => getProductiveFamilyGuide(this.component().family));

  protected readonly apiMemberCount = computed(() => {
    const api = this.component().api;
    return api.inputs.length + api.outputs.length + api.slots.length;
  });

  protected readonly importLine = computed(() => {
    const comp = this.component();
    return `import { ${comp.name} } from '${comp.importPath}';`;
  });

  protected readonly selectorLine = computed(() => {
    const comp = this.component();
    return `<${comp.selector} />`;
  });

  protected readonly heroSnippet = computed(() => {
    const comp = this.component();
    return this.buildStandaloneComponentSnippet(comp, 'Demo', comp.api.example);
  });

  protected readonly examples = computed<readonly DocsComponentExample[]>(() => {
    const comp = this.component();
    const list: DocsComponentExample[] = [];

    list.push({
      id: 'example-basic',
      title: 'Basic',
      demoTag: 'BASIC-DEMO',
      description: `Default adaptive ${comp.name} configuration ready for desktop and mobile.`,
      kind: 'basic',
      code: this.buildStandaloneComponentSnippet(comp, 'BasicDemo', comp.api.example),
    });

    const isMultiInline = MULTI_INSTANCE_INLINE_COMPONENTS.has(comp.name);
    const nonBooleanVariations = comp.api.variations
      .filter((variation) => !this.isBooleanValues(variation.values) && variation.values.length > 1)
      .slice(0, 4);

    for (const variation of nonBooleanVariations) {
      const title = humanizeAttribute(variation.attribute);
      const slug = variation.attribute.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
      const values = variation.values.slice(0, 5);
      const template = isMultiInline
        ? this.buildMultiVariationTemplate(comp, variation.attribute, values)
        : this.buildSingleVariationTemplate(comp, variation.attribute, values[0] ?? '');

      list.push({
        id: `example-${slug}`,
        title,
        demoTag: `${slug.toUpperCase()}-DEMO`,
        description: variation.summary.endsWith('.') ? variation.summary : `${variation.summary}.`,
        highlightAttribute: variation.attribute,
        highlightValues: variation.values,
        kind: isMultiInline ? 'variation-multi' : 'variation-interactive',
        variation,
        code: this.buildStandaloneComponentSnippet(comp, `${title.replace(/\s+/g, '')}Demo`, template),
      });
    }

    const booleanInputs = comp.api.inputs
      .filter((apiInput) => this.isBooleanValues(apiInput.values))
      .map((apiInput) => apiInput.name)
      .slice(0, 5);

    if (booleanInputs.length > 0) {
      const bindings = booleanInputs.slice(0, 3).map((name) => `[${name}]="true"`).join(' ');
      const statesTemplate = `<${comp.selector} ${bindings}></${comp.selector}>`;
      list.push({
        id: 'example-states',
        title: 'States',
        demoTag: 'STATES-DEMO',
        description: `Toggle boolean state flags interactively to preview ${comp.name} behavior.`,
        highlightAttribute: booleanInputs[0],
        highlightValues: booleanInputs,
        kind: 'states',
        booleanNames: booleanInputs,
        code: this.buildStandaloneComponentSnippet(comp, 'StatesDemo', statesTemplate),
      });
    }

    return list;
  });

  protected readonly tocItems = computed<readonly DocsTocItem[]>(() => {
    const tab = this.activeTab();
    if (tab === 'api') {
      return [
        { id: 'api-inputs', label: 'Inputs' },
        { id: 'api-outputs', label: 'Outputs' },
        { id: 'api-slots', label: 'Slots & Directives' },
        { id: 'api-variations', label: 'Variations' },
      ];
    }

    if (tab === 'theming') {
      return [
        { id: 'theming-adaptive', label: 'Adaptive Runtime' },
        { id: 'theming-tokens', label: 'Design Tokens' },
        { id: 'theming-related', label: 'Related Components' },
      ];
    }

    return [
      { id: 'usage', label: 'Usage' },
      { id: 'examples', label: 'Examples' },
      ...this.examples().map((example) => ({
        id: example.id,
        label: example.title,
        nested: true,
      })),
      { id: 'accessibility', label: 'Accessibility' },
    ];
  });

  protected readonly siblingComponents = computed(() => {
    const comp = this.component();
    return PRODUCTIVE_COMPONENT_DOCS.filter(
      (candidate) => candidate.family === comp.family && candidate.slug !== comp.slug,
    );
  });

  protected readonly prevComponent = computed(() => {
    const index = PRODUCTIVE_COMPONENT_DOCS.findIndex((item) => item.slug === this.component().slug);
    return index > 0 ? PRODUCTIVE_COMPONENT_DOCS[index - 1] : null;
  });

  protected readonly nextComponent = computed(() => {
    const index = PRODUCTIVE_COMPONENT_DOCS.findIndex((item) => item.slug === this.component().slug);
    return index >= 0 && index < PRODUCTIVE_COMPONENT_DOCS.length - 1
      ? PRODUCTIVE_COMPONENT_DOCS[index + 1]
      : null;
  });

  private readonly resetOnComponentChange = effect(() => {
    this.component().slug;
    this.activeTab.set('features');
    this.activeAnchor.set('usage');
    this.expandedExamples.set({});
    this.exampleSelectedValues.set({});
    this.exampleBoolState.set({});
    this.scheduleObserverRefresh();
  });

  private readonly refreshOnTabChange = effect(() => {
    const tab = this.activeTab();
    this.activeAnchor.set(tab === 'api' ? 'api-inputs' : tab === 'theming' ? 'theming-adaptive' : 'usage');
    this.scheduleObserverRefresh();
  });

  ngAfterViewInit(): void {
    this.scheduleObserverRefresh();
  }

  ngOnDestroy(): void {
    this.disconnectObserver();
    if (this.observerTimer) {
      clearTimeout(this.observerTimer);
      this.observerTimer = null;
    }
  }

  protected selectTab(tab: DocsResourceTab): void {
    this.activeTab.set(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  protected setPlatform(preference: AfPlatformPreference): void {
    this.platform.setPreference(preference);
  }

  protected scrollToSection(id: string): void {
    this.activeAnchor.set(id);
    if (typeof document === 'undefined') {
      return;
    }
    const target = this.hostRef.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected singlePreset(attribute: string, value: string): Readonly<Record<string, string>> {
    return { [attribute]: value };
  }

  protected activeExampleValue(exampleId: string, values: readonly string[]): string {
    return this.exampleSelectedValues()[exampleId] ?? values[0] ?? '';
  }

  protected setExampleValue(exampleId: string, value: string): void {
    this.exampleSelectedValues.update((current) => ({ ...current, [exampleId]: value }));
  }

  protected isExampleBoolOn(name: string): boolean {
    const explicit = this.exampleBoolState()[name];
    if (explicit !== undefined) {
      return explicit;
    }
    return [
      'allowCrossColumnMove',
      'allowManualInput',
      'allowReorder',
      'checked',
      'clearable',
      'closeOnBackdrop',
      'closeOnEscape',
      'collapsible',
      'dismissible',
      'interactive',
      'legend',
      'searchable',
      'showControls',
      'showGrid',
      'showSearch',
    ].includes(name);
  }

  protected toggleExampleBool(name: string): void {
    const next = !this.isExampleBoolOn(name);
    this.exampleBoolState.update((current) => ({ ...current, [name]: next }));
  }

  protected isExampleExpanded(exampleId: string): boolean {
    return this.expandedExamples()[exampleId] ?? false;
  }

  protected toggleExampleExpanded(exampleId: string): void {
    this.expandedExamples.update((current) => ({ ...current, [exampleId]: !(current[exampleId] ?? false) }));
  }

  protected exampleCopyStatus(exampleId: string): 'idle' | 'copied' {
    return this.exampleCopyState()[exampleId] ?? 'idle';
  }

  protected copyExampleCode(exampleId: string, code: string): void {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard) {
      return;
    }
    clipboard.writeText(code).then(() => {
      this.exampleCopyState.update((current) => ({ ...current, [exampleId]: 'copied' }));
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          this.exampleCopyState.update((current) => ({ ...current, [exampleId]: 'idle' }));
        }, 1800);
      }
    }).catch(() => undefined);
  }

  protected copyMarkdown(): void {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard) {
      return;
    }
    const markdown = this.buildComponentMarkdown(this.component());
    clipboard.writeText(markdown).then(() => {
      this.markdownCopyState.set('copied');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => this.markdownCopyState.set('idle'), 1800);
      }
    }).catch(() => undefined);
  }

  private scheduleObserverRefresh(): void {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    if (this.observerTimer) {
      clearTimeout(this.observerTimer);
    }
    this.observerTimer = setTimeout(() => this.attachObserver(), 60);
  }

  private attachObserver(): void {
    this.disconnectObserver();
    const sections = Array.from(
      this.hostRef.nativeElement.querySelectorAll<HTMLElement>('[data-toc-section]'),
    );
    if (sections.length === 0) {
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0];
        const id = top?.target.getAttribute('data-toc-section');
        if (id) {
          this.activeAnchor.set(id);
        }
      },
      {
        rootMargin: '-84px 0px -62% 0px',
        threshold: 0,
      },
    );

    for (const section of sections) {
      this.observer.observe(section);
    }
  }

  private disconnectObserver(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  private isBooleanValues(values: readonly string[]): boolean {
    return values.length === 2 && values.includes('false') && values.includes('true');
  }

  private buildStandaloneComponentSnippet(
    comp: ProductiveComponentDoc,
    classSuffix: string,
    templateBody: string,
  ): string {
    const indented = templateBody
      .trim()
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n');

    return [
      "import { Component } from '@angular/core';",
      `import { ${comp.name} } from '${comp.importPath}';`,
      '',
      '@Component({',
      `  selector: '${comp.slug}-${classSuffix.toLowerCase()}',`,
      `  imports: [${comp.name}],`,
      '  template: `',
      indented,
      '  `,',
      '})',
      `export class ${comp.name}${classSuffix} {}`,
    ].join('\n');
  }

  private buildMultiVariationTemplate(
    comp: ProductiveComponentDoc,
    attribute: string,
    values: readonly string[],
  ): string {
    const labelFor = (val: string): string => humanizeAttribute(val);
    const items = values.map((val) => {
      if (comp.name === 'AfButton' || comp.name === 'AfBadge' || comp.name === 'AfChip') {
        return `  <${comp.selector} ${attribute}="${val}">${labelFor(val)}</${comp.selector}>`;
      }
      if (comp.name === 'AfInlineMessage') {
        return `  <${comp.selector} ${attribute}="${val}" title="${labelFor(val)}"></${comp.selector}>`;
      }
      return `  <${comp.selector} ${attribute}="${val}"></${comp.selector}>`;
    });

    return ['<div class="flex flex-wrap items-center gap-3">', ...items, '</div>'].join('\n');
  }

  private buildSingleVariationTemplate(
    comp: ProductiveComponentDoc,
    attribute: string,
    value: string,
  ): string {
    const requiredAttrs = comp.api.inputs
      .filter((apiInput) => apiInput.required && apiInput.name !== attribute)
      .slice(0, 2)
      .map((apiInput) => `[${apiInput.name}]="${apiInput.name}"`);
    const attrs = [`${attribute}="${value}"`, ...requiredAttrs].join(' ');
    return `<${comp.selector} ${attrs}></${comp.selector}>`;
  }

  private buildComponentMarkdown(comp: ProductiveComponentDoc): string {
    const guide = getProductiveFamilyGuide(comp.family);
    const lines: string[] = [
      `# ${comp.name}`,
      '',
      comp.summary,
      '',
      `- **Family:** ${comp.family}`,
      `- **Selector:** \`<${comp.selector}>\``,
      `- **Import:** \`import { ${comp.name} } from '${comp.importPath}';\``,
      '',
      '## Usage',
      '',
      '```ts',
      `import { ${comp.name} } from '${comp.importPath}';`,
      '```',
      '',
      '```html',
      comp.api.example,
      '```',
      '',
    ];

    if (comp.api.inputs.length > 0) {
      lines.push('## Inputs', '', '| Name | Type | Required | Values | Description |', '| --- | --- | --- | --- | --- |');
      for (const inp of comp.api.inputs) {
        const vals = inp.values.length > 0 ? inp.values.map((v) => `\`${v}\``).join(', ') : '-';
        lines.push(`| \`${inp.name}\` | \`${inp.type}\` | ${inp.required ? 'Yes' : 'No'} | ${vals} | ${inp.description} |`);
      }
      lines.push('');
    }

    if (comp.api.outputs.length > 0) {
      lines.push('## Outputs', '', '| Name | Payload | Description |', '| --- | --- | --- |');
      for (const out of comp.api.outputs) {
        lines.push(`| \`${out.name}\` | \`${out.type}\` | ${out.description} |`);
      }
      lines.push('');
    }

    if (comp.api.slots.length > 0) {
      lines.push('## Slots', '', '| Selector | Purpose |', '| --- | --- |');
      for (const slot of comp.api.slots) {
        lines.push(`| \`${slot.selector}\` | ${slot.purpose} |`);
      }
      lines.push('');
    }

    if (guide) {
      lines.push('## Accessibility', '', guide.a11y, '', '## Guidance', '', guide.usage, '');
    }

    return lines.join('\n');
  }
}
