import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  AfAvatar,
  AfBadge,
  AfButton,
  AfCalendarUpcoming,
  AfCalendarWeekLoad,
  AfCheckbox,
  AfChip,
  AfInlineMessage,
  AfInput,
  AfProgress,
  AfSegmentedControl,
  AfSelect,
  AfSkeleton,
  AfSlider,
  AfToggle,
} from '@argfit-ui/adaptive';
import {
  AfPlatformService,
  AfThemeService,
  type AfCalendarEvent,
  type AfIconName,
  type AfPlatformPreference,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { PRODUCTIVE_COMPONENT_DOCS, PRODUCTIVE_COMPONENT_GROUPS } from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

const FEATURES = [
  { slug: 'data-table', label: 'Data table', icon: 'table', detail: 'Sort, paginate and inspect dense operational datasets.' },
  { slug: 'calendar', label: 'Calendar suite', icon: 'calendar-days', detail: 'Day, week, month, agenda and resource scheduling views.' },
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

type DemoTab = 'dashboard' | 'forms' | 'calendar';
type PackageManager = 'pnpm' | 'npm' | 'yarn';

const DEMO_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'activity' },
  { id: 'forms', label: 'Forms', icon: 'check-square' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar-days' },
] as const satisfies readonly { id: DemoTab; label: string; icon: AfIconName }[];

const PERIOD_OPTIONS = [
  { value: 'week', label: '7 days' },
  { value: 'month', label: '30 days' },
] as const;

const TEAM_ROLE_OPTIONS = [
  { value: 'lead', label: 'Performance Lead', hint: 'Full analytics access' },
  { value: 'coach', label: 'Head Coach', hint: 'Planning & calendar' },
  { value: 'physio', label: 'Medical Staff', hint: 'Readiness & recovery' },
] as const;

const TRAINING_DATA = {
  week: {
    sessions: 28,
    distance: '172 km',
    readiness: '94%',
    goal: 84,
    delta: '+12% vs prev',
    bars: [
      { label: 'Mon', value: 44 },
      { label: 'Tue', value: 68 },
      { label: 'Wed', value: 56 },
      { label: 'Thu', value: 86 },
      { label: 'Fri', value: 72 },
      { label: 'Sat', value: 96 },
      { label: 'Sun', value: 60 },
    ],
  },
  month: {
    sessions: 114,
    distance: '681 km',
    readiness: '91%',
    goal: 92,
    delta: '+18% vs prev',
    bars: [
      { label: 'W1', value: 64 },
      { label: 'W2', value: 82 },
      { label: 'W3', value: 76 },
      { label: 'W4', value: 94 },
    ],
  },
} as const;

const HOME_CALENDAR_TIME_ZONE = 'America/Argentina/Buenos_Aires';
const HOME_CALENDAR_ANCHOR = '2026-08-12';
const HOME_CALENDAR_NOW = '2026-08-12T08:30:00';
const HOME_CALENDAR_EVENTS: readonly AfCalendarEvent[] = [
  {
    id: 'h-1',
    date: '2026-08-11',
    start: '08:30',
    end: '09:45',
    kind: 'timed',
    title: 'Strength & mobility',
    subtitle: 'Gym · Group A',
    colorToken: 'gym',
  },
  {
    id: 'h-2',
    date: '2026-08-12',
    start: '09:30',
    end: '11:00',
    kind: 'timed',
    title: 'Field technical block',
    subtitle: 'Pitch 1 · First squad',
    colorToken: 'training',
  },
  {
    id: 'h-3',
    date: '2026-08-12',
    start: '13:00',
    end: '14:00',
    kind: 'timed',
    title: 'Rival video analysis',
    subtitle: 'Room 2 · Staff',
    colorToken: 'video',
  },
  {
    id: 'h-4',
    date: '2026-08-13',
    start: '10:00',
    end: '11:15',
    kind: 'timed',
    title: 'Recovery check',
    subtitle: 'Medical room',
    colorToken: 'medical',
  },
  {
    id: 'h-5',
    date: '2026-08-14',
    start: '16:00',
    end: '17:45',
    kind: 'timed',
    title: 'Matchday fixture',
    subtitle: 'Main stadium',
    colorToken: 'match',
  },
];

const ADAPTIVE_CODE_EXAMPLE = [
  "import { Component, signal } from '@angular/core';",
  "import { AfButton, AfProgress, AfSelect, AfToggle } from '@argfit-ui/adaptive';",
  '',
  '@Component({',
  "  selector: 'app-session-card',",
  '  imports: [AfButton, AfProgress, AfSelect, AfToggle],',
  '  template: `',
  '    <af-select label="Squad role" [options]="roles" [(value)]="role" />',
  '    <af-toggle label="Offline sync" [(checked)]="offlineReady" />',
  '    <af-progress tone="success" [value]="84" />',
  '    <af-button variant="primary" icon="save">Save plan</af-button>',
  '  `,',
  '})',
  'export class SessionCardComponent {',
  "  role = signal('lead');",
  '  offlineReady = signal(true);',
  '}',
].join('\n');

@Component({
  selector: 'app-home-landing-page',
  imports: [
    RouterLink,
    AfIconComponent,
    AfAvatar,
    AfBadge,
    AfButton,
    AfCalendarUpcoming,
    AfCalendarWeekLoad,
    AfCheckbox,
    AfChip,
    AfInlineMessage,
    AfInput,
    AfProgress,
    AfSegmentedControl,
    AfSelect,
    AfSkeleton,
    AfSlider,
    AfToggle,
    DocsCodeBlockComponent,
  ],
  templateUrl: './home-landing.page.html',
  styleUrl: './home-landing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeLandingPageComponent {
  protected readonly theme = inject(AfThemeService);
  protected readonly platform = inject(AfPlatformService);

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
  protected readonly adaptiveCodeExample = ADAPTIVE_CODE_EXAMPLE;

  protected readonly demoTabs = DEMO_TABS;
  protected readonly activeDemoTab = signal<DemoTab>('dashboard');
  protected readonly periodOptions = PERIOD_OPTIONS;
  protected readonly period = signal<'week' | 'month'>('week');
  protected readonly training = computed(() => TRAINING_DATA[this.period()]);

  // Interactive form & bento states
  protected readonly workspaceName = signal('First Squad · Microcycle 14');
  protected readonly selectedRole = signal<string>('lead');
  protected readonly roleOptions = TEAM_ROLE_OPTIONS;
  protected readonly loadIntensity = signal(78);
  protected readonly offlineSync = signal(true);
  protected readonly notifyStaff = signal(true);
  protected readonly activeChips = signal<readonly string[]>(['Desktop', 'Mobile', 'WCAG AA', 'Angular 21']);
  protected readonly demoFeedback = signal('Live adaptive contract active');

  // Calendar demo data
  protected readonly calendarEvents = HOME_CALENDAR_EVENTS;
  protected readonly calendarTimeZone = HOME_CALENDAR_TIME_ZONE;
  protected readonly calendarAnchor = HOME_CALENDAR_ANCHOR;
  protected readonly calendarNow = HOME_CALENDAR_NOW;

  // Package manager install bar
  protected readonly packageManager = signal<PackageManager>('pnpm');
  protected readonly installCommand = [
    'pnpm add @argfit-ui/core @argfit-ui/primitives @argfit-ui/adaptive',
    'pnpm add @argfit-ui/desktop @argfit-ui/mobile @argfit-ui/chart-runtime',
  ].join('\n');
  protected readonly activeInstallCommand = computed(() => {
    const pm = this.packageManager();
    const verb = pm === 'npm' ? 'npm install' : `${pm} add`;
    return [
      `${verb} @argfit-ui/core @argfit-ui/primitives @argfit-ui/adaptive`,
      `${verb} @argfit-ui/desktop @argfit-ui/mobile @argfit-ui/chart-runtime`,
    ].join('\n');
  });
  protected readonly copyStatus = signal('Copy');
  protected readonly heroCopyStatus = signal<'idle' | 'copied'>('idle');

  protected setPlatform(pref: AfPlatformPreference): void {
    this.platform.setPreference(pref);
    this.demoFeedback.set(
      pref === 'mobile'
        ? 'Mobile renderer active (touch-first)'
        : pref === 'desktop'
          ? 'Desktop renderer active (dense layout)'
          : 'Auto renderer active (viewport-driven)',
    );
  }

  protected setPeriodFromControl(value: string): void {
    if (value === 'week' || value === 'month') {
      this.period.set(value);
    }
  }

  protected removeChip(chip: string): void {
    this.activeChips.update((items) => items.filter((item) => item !== chip));
  }

  protected resetChips(): void {
    this.activeChips.set(['Desktop', 'Mobile', 'WCAG AA', 'Angular 21']);
  }

  protected triggerDemoAction(message: string): void {
    this.demoFeedback.set(message);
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
      await navigator.clipboard.writeText('pnpm add @argfit-ui/core @argfit-ui/primitives @argfit-ui/adaptive');
      this.heroCopyStatus.set('copied');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => this.heroCopyStatus.set('idle'), 1800);
      }
    } catch {
      // ignore
    }
  }
}
