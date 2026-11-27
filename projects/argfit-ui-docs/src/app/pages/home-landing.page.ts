import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AfBadge, AfProgress } from '@argfit-ui/adaptive';
import { AfThemeService, type AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { PRODUCTIVE_COMPONENT_DOCS } from '../docs-data';

const FEATURES = [
  { slug: 'data-table', label: 'Data table', icon: 'table', detail: 'Browse, sort and filter structured data.' },
  { slug: 'select', label: 'Select', icon: 'list', detail: 'Search and select from local or remote options.' },
  { slug: 'kanban', label: 'Kanban', icon: 'kanban', detail: 'Organize work into stages and swimlanes.' },
  { slug: 'dialog', label: 'Dialog', icon: 'panel-top', detail: 'Present actions and forms in a focused overlay.' },
  { slug: 'page-shell', label: 'Page shell', icon: 'layout-dashboard', detail: 'Compose navigation and content for adaptive layouts.' },
  { slug: 'progress', label: 'Progress', icon: 'activity', detail: 'Show measurable progress or an in-flight task.' },
] as const satisfies readonly { slug: string; label: string; icon: AfIconName; detail: string }[];

const PERIODS = [
  { id: 'week', label: '7 days' },
  { id: 'month', label: '30 days' },
] as const;

type Period = typeof PERIODS[number]['id'];

const TRAINING_DATA = {
  week: {
    sessions: 28,
    distance: '172 km',
    goal: 82,
    bars: [
      { label: 'Mon', value: 40 }, { label: 'Tue', value: 66 }, { label: 'Wed', value: 51 },
      { label: 'Thu', value: 83 }, { label: 'Fri', value: 69 }, { label: 'Sat', value: 96 },
      { label: 'Sun', value: 57 },
    ],
  },
  month: {
    sessions: 114,
    distance: '681 km',
    goal: 91,
    bars: [
      { label: 'Week 1', value: 62 }, { label: 'Week 2', value: 81 },
      { label: 'Week 3', value: 74 }, { label: 'Week 4', value: 94 },
    ],
  },
} as const;

@Component({
  selector: 'app-home-landing-page',
  imports: [RouterLink, AfIconComponent, AfBadge, AfProgress],
  templateUrl: './home-landing.page.html',
  styleUrl: './home-landing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeLandingPageComponent {
  protected readonly theme = inject(AfThemeService);
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly featuredComponents = FEATURES.flatMap((feature) => {
    const component = PRODUCTIVE_COMPONENT_DOCS.find(({ slug }) => slug === feature.slug);
    return component ? [{ ...feature, route: component.route }] : [];
  });
  protected readonly storybookMcp = '/storybook/?path=/docs/getting-started-ai-mcp--docs';
  protected readonly installCommand = [
    'pnpm add @argfit-ui/core @argfit-ui/primitives @argfit-ui/adaptive',
    'pnpm add @argfit-ui/desktop @argfit-ui/mobile @argfit-ui/chart-runtime',
  ].join('\n');
  protected readonly periods = PERIODS;
  protected readonly period = signal<Period>('week');
  protected readonly training = computed(() => TRAINING_DATA[this.period()]);
  protected readonly copyStatus = signal('Copy');

  protected async copyInstallCommand(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.installCommand);
      this.copyStatus.set('Copied');
    } catch {
      this.copyStatus.set('Copy failed');
    }
  }
}
