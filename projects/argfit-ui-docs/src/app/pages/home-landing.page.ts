import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  AfBadge,
  AfButton,
  AfChip,
  AfInlineMessage,
  AfProgress,
  AfSkeleton,
} from '@argfit-ui/adaptive';
import type { AfIconName } from '@argfit-ui/core';
import { ThemePickerComponent } from '../shared/theme-picker.component';
import { AfIconComponent } from '@argfit-ui/primitives';

import { version } from '../../../../../package.json';
import { ANGULAR_LABEL, PRODUCTIVE_COMPONENT_DOCS, PRODUCTIVE_COMPONENT_GROUPS } from '../docs-data';
import { LandingAdaptivePwaShowcaseComponent } from './landing/landing-adaptive-pwa-showcase.component';
import { LandingConsoleShowcaseComponent } from './landing/landing-console-showcase.component';
import { LandingThemingShowcaseComponent } from './landing/landing-theming-showcase.component';

const DEFAULT_CHIPS = ['Desktop', 'Mobile', 'WCAG AA', ANGULAR_LABEL];

const FEATURES = [
  { slug: 'data-table', label: 'Data table', icon: 'table', detail: 'Sort, paginate and inspect dense operational datasets.' },
  { slug: 'calendar', label: 'Calendar PRO', icon: 'calendar-days', detail: 'Plan events, check availability and book resources across calendar and timeline views.' },
  { slug: 'page-shell', label: 'Page shell', icon: 'layout-dashboard', detail: 'Collapsible sidebar, breadcrumbs, search and mobile tabs.' },
  { slug: 'select', label: 'Select & Forms', icon: 'list', detail: 'Searchable selects, sliders, toggles and accessible fields.' },
  { slug: 'kanban', label: 'Kanban', icon: 'kanban', detail: 'Stateful workflow boards with filters and keyboard moves.' },
  { slug: 'command-palette', label: 'Command palette', icon: 'search', detail: 'Keyboard-first Ctrl+K launcher for actions and entities.' },
] as const satisfies readonly { slug: string; label: string; icon: AfIconName; detail: string }[];

const SHORT_FAMILY_META: Readonly<Record<string, { readonly label: string; readonly icon: AfIconName }>> = {
  'Foundation and base composition': { label: 'Foundation', icon: 'layout-dashboard' },
  'Analytics, feedback and status': { label: 'Analytics & Feedback', icon: 'activity' },
  'Overlay and identity': { label: 'Overlay & Identity', icon: 'panel-top' },
  'Forms and selection': { label: 'Forms & Selection', icon: 'check-square' },
  'Data, hierarchy and workflow': { label: 'Data & Workflow', icon: 'table' },
  'Calendar and scheduling': { label: 'Calendar & Scheduling', icon: 'calendar-days' },
  'Layout and navigation': { label: 'Layout & Navigation', icon: 'columns-3' },
};

type PackageManager = 'pnpm' | 'npm' | 'yarn';

@Component({
  selector: 'app-home-landing-page',
  imports: [
    RouterLink,
    ThemePickerComponent,
    AfIconComponent,
    AfBadge,
    AfButton,
    AfChip,
    AfInlineMessage,
    AfProgress,
    AfSkeleton,
    LandingAdaptivePwaShowcaseComponent,
    LandingConsoleShowcaseComponent,
    LandingThemingShowcaseComponent,
  ],
  templateUrl: './home-landing.page.html',
  styleUrl: './home-landing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeLandingPageComponent {
  protected readonly angularLabel = ANGULAR_LABEL;
  protected readonly version = version;
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly familyCount = PRODUCTIVE_COMPONENT_GROUPS.length;
  protected readonly featuredComponents = FEATURES.flatMap((feature) => {
    const component = PRODUCTIVE_COMPONENT_DOCS.find(({ slug }) => slug === feature.slug);
    return component ? [{ ...feature, route: component.route, selector: component.selector }] : [];
  });
  protected readonly familyCards = PRODUCTIVE_COMPONENT_GROUPS.map((group) => ({
    family: group.family,
    label: SHORT_FAMILY_META[group.family]?.label ?? group.family,
    icon: SHORT_FAMILY_META[group.family]?.icon ?? ('grid-2x2' as AfIconName),
    summary: group.summary,
    count: group.components.length,
    sampleComponents: group.components.slice(0, 4),
  }));

  protected readonly storybookMcp = '/storybook/?path=/docs/getting-started-ai-mcp--docs';

  // Interactive bento states
  protected readonly loadIntensity = signal(78);
  protected readonly activeChips = signal<readonly string[]>(DEFAULT_CHIPS);

  // Package manager install bar
  protected readonly packageManager = signal<PackageManager>('pnpm');
  protected readonly installCommand = `pnpm add @argfit-ui/adaptive@${version}`;
  protected readonly activeInstallCommand = computed(() => {
    const pm = this.packageManager();
    const verb = pm === 'npm' ? 'npm install' : `${pm} add`;
    return [
      `${verb} @argfit-ui/core@${version} @argfit-ui/primitives@${version} @argfit-ui/adaptive@${version}`,
      `${verb} @argfit-ui/desktop@${version} @argfit-ui/mobile@${version} @argfit-ui/chart-runtime@${version}`,
    ].join('\n');
  });
  protected readonly copyStatus = signal('Copy');
  protected readonly heroCopyStatus = signal<'idle' | 'copied'>('idle');

  protected removeChip(chip: string): void {
    this.activeChips.update((items) => items.filter((item) => item !== chip));
  }

  protected resetChips(): void {
    this.activeChips.set(DEFAULT_CHIPS);
  }

  protected async copyInstallCommand(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.activeInstallCommand());
      this.copyStatus.set('Copied');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => this.copyStatus.set('Copy'), 1800);
      }
    } catch {
      this.copyStatus.set('Copy failed');
    }
  }

  protected async copyQuickInstall(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.installCommand);
      this.heroCopyStatus.set('copied');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => this.heroCopyStatus.set('idle'), 1800);
      }
    } catch {
      // ignore
    }
  }
}
