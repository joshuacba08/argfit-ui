import { ChangeDetectionStrategy, Component, HostListener, ViewEncapsulation, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { AfPlatformService, AfThemeService, type AfPlatformPreference } from '@argfit-ui/core';

import { DOCS_NAV_ITEMS, PRODUCTIVE_COMPONENT_GROUPS, searchDocsAdvanced, searchProductiveComponents } from './docs-data';

const SHORT_FAMILY_LABELS: Readonly<Record<string, string>> = {
  'Foundation and base composition': 'Foundation',
  'Analytics, feedback and status': 'Analytics & Feedback',
  'Overlay and identity': 'Overlay & Identity',
  'Forms and selection': 'Forms & Selection',
  'Data, hierarchy and workflow': 'Data & Workflow',
  'Calendar and scheduling': 'Calendar',
  'Layout and navigation': 'Layout & Navigation',
};

const COMPACT_NAV_ROUTES = new Set(['/overview', '/quickstart', '/components', '/api']);

@Component({
  selector: 'app-docs-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocsLayoutComponent {
  protected readonly navItems = DOCS_NAV_ITEMS;
  protected readonly primaryNavItems = DOCS_NAV_ITEMS.filter((item) => COMPACT_NAV_ROUTES.has(item.route));
  protected readonly secondaryNavItems = DOCS_NAV_ITEMS.filter((item) => !COMPACT_NAV_ROUTES.has(item.route));
  protected readonly platform = inject(AfPlatformService);
  protected readonly theme = inject(AfThemeService);
  private readonly router = inject(Router);
  private readonly routeSearchQuery = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.readInitialSearchQuery()),
    ),
    { initialValue: this.readInitialSearchQuery() },
  );
  private readonly navigationCount = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((_, index) => index + 1),
    ),
    { initialValue: 0 },
  );
  private readonly currentUrlPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );
  protected readonly isComponentsSection = computed(() => this.currentUrlPath().startsWith('/components'));
  protected readonly isDefaultComponentRoot = computed(() => {
    const parsed = this.router.parseUrl(this.currentUrlPath());
    const segments = parsed.root.children['primary']?.segments.map((segment) => segment.path) ?? [];
    const view = parsed.queryParams['view'];
    return segments.length === 1 && segments[0] === 'components' && view !== 'catalog';
  });
  protected readonly activeComponentSlugFromRoot = computed(() => {
    const parsed = this.router.parseUrl(this.currentUrlPath());
    const componentParam = parsed.queryParams['component'];
    if (typeof componentParam === 'string' && componentParam.length > 0) {
      return componentParam;
    }
    return this.isDefaultComponentRoot() ? 'button' : null;
  });
  protected readonly searchQuery = signal(this.readInitialSearchQuery());
  protected readonly componentFilter = signal('');
  protected readonly mobileNavOpen = signal(false);
  protected readonly quickSearchResults = computed(() => {
    const query = this.searchQuery().trim();

    return query.length > 0 ? searchDocsAdvanced(query, { limit: 4 }) : [];
  });
  protected readonly componentNavItems = computed(() => {
    const combinedQuery = this.componentFilter().trim() || this.searchQuery().trim();
    return searchProductiveComponents(combinedQuery);
  });
  protected readonly componentNavGroups = computed(() => {
    const matches = new Set(this.componentNavItems().map((component) => component.name));

    return PRODUCTIVE_COMPONENT_GROUPS.map((group) => ({
      ...group,
      shortLabel: SHORT_FAMILY_LABELS[group.family] ?? group.family,
      components: group.components.filter((component) => matches.has(component.name)),
    })).filter((group) => group.components.length > 0);
  });
  private readonly syncSearchQuery = effect(() => {
    this.searchQuery.set(this.routeSearchQuery());
  });
  private readonly closeMobileNavOnNavigate = effect(() => {
    if (this.navigationCount() > 0) {
      this.mobileNavOpen.set(false);
    }
  });
  private readonly lockScrollWhileNavOpen = effect(() => {
    document.body.classList.toggle('docs-nav-open', this.mobileNavOpen());
  });

  protected setPlatform(preference: AfPlatformPreference): void {
    this.platform.setPreference(preference);
  }

  protected toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  protected closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected handleEscape(): void {
    this.closeMobileNav();
  }

  protected updateSearch(query: string): void {
    this.searchQuery.set(query);
  }

  protected updateComponentFilter(query: string): void {
    this.componentFilter.set(query);
  }

  protected openSearch(): void {
    const query = this.searchQuery().trim();

    void this.router.navigate(['/search'], {
      queryParams: query.length > 0 ? { q: query } : {},
    });
  }

  protected toggleTheme(): void {
    this.theme.toggleTheme();
  }

  private readInitialSearchQuery(): string {
    const query = this.router.parseUrl(this.router.url).queryParams['q'];
    return typeof query === 'string' ? query : '';
  }
}
