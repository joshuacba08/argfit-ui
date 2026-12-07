import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  AfAvatar,
  AfButton,
  AfCalendarUpcoming,
  AfCalendarWeekLoad,
  AfCheckbox,
  AfInput,
  AfSelect,
  AfSlider,
  AfToggle,
} from '@argfit-ui/adaptive';
import {
  AfPlatformService,
  type AfCalendarEvent,
  type AfIconName,
  type AfPlatformPreference,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

type ConsoleView = 'overview' | 'forms' | 'calendar';
type Timeframe = 'weekly' | 'monthly' | 'yearly';

interface BarPoint {
  readonly label: string;
  readonly personal: number;
  readonly corporate: number;
  readonly investment: number;
}

interface ActivityRow {
  readonly id: string;
  readonly initials: string;
  readonly tone: 'primary' | 'accent' | 'success' | 'neutral';
  readonly name: string;
  readonly asset: 'BTC' | 'ETH' | 'USD';
  readonly date: string;
  readonly process: 'Buy' | 'Sell';
  readonly amount: string;
}

interface TimeframeSnapshot {
  readonly range: string;
  readonly totalBalance: string;
  readonly totalDelta: string;
  readonly netFlow: string;
  readonly netDelta: string;
  readonly openOrders: string;
  readonly riskScore: string;
  readonly riskLabel: string;
  readonly bars: readonly BarPoint[];
  readonly mix: readonly {
    readonly code: string;
    readonly pct: number;
    readonly value: string;
    readonly color: string;
  }[];
}

const TIMEFRAME_DATA: Readonly<Record<Timeframe, TimeframeSnapshot>> = {
  weekly: {
    range: '06/15/2026 - 06/22/2026',
    totalBalance: '$1.39M',
    totalDelta: '+4.8%',
    netFlow: '$68.4K',
    netDelta: '+3.1%',
    openOrders: '42',
    riskScore: '19%',
    riskLabel: 'Low',
    bars: [
      { label: 'Mon', personal: 4200, corporate: 5800, investment: 4100 },
      { label: 'Tue', personal: 6100, corporate: 7200, investment: 5400 },
      { label: 'Wed', personal: 5200, corporate: 6400, investment: 4900 },
      { label: 'Thu', personal: 7400, corporate: 8900, investment: 6200 },
      { label: 'Fri', personal: 6800, corporate: 8100, investment: 5700 },
      { label: 'Sat', personal: 4100, corporate: 5200, investment: 3600 },
      { label: 'Sun', personal: 3600, corporate: 4400, investment: 3100 },
    ],
    mix: [
      { code: 'BTC', pct: 26, value: '26.410', color: '#f59e0b' },
      { code: 'GBP', pct: 33, value: '£ 139.210,00', color: '#10b981' },
      { code: 'USD', pct: 41, value: '$ 131.820,40', color: '#38bdf8' },
    ],
  },
  monthly: {
    range: '06/11/2026 - 06/22/2026',
    totalBalance: '$1.42M',
    totalDelta: '+12.4%',
    netFlow: '$284.6K',
    netDelta: '+8.2%',
    openOrders: '128',
    riskScore: '24%',
    riskLabel: 'Low',
    bars: [
      { label: 'Jan', personal: 4000, corporate: 3500, investment: 2600 },
      { label: 'Feb', personal: 9800, corporate: 8400, investment: 5200 },
      { label: 'Mar', personal: 7600, corporate: 7200, investment: 4800 },
      { label: 'Apr', personal: 4200, corporate: 9200, investment: 5400 },
      { label: 'May', personal: 9500, corporate: 6800, investment: 5500 },
      { label: 'Jun', personal: 7800, corporate: 6200, investment: 4400 },
      { label: 'Jul', personal: 11800, corporate: 8400, investment: 6200 },
      { label: 'Aug', personal: 13200, corporate: 8000, investment: 8400 },
      { label: 'Sep', personal: 10800, corporate: 8800, investment: 6600 },
      { label: 'Oct', personal: 5200, corporate: 11400, investment: 6400 },
      { label: 'Nov', personal: 10600, corporate: 9400, investment: 6900 },
      { label: 'Dec', personal: 5800, corporate: 4600, investment: 3800 },
    ],
    mix: [
      { code: 'BTC', pct: 24, value: '27.215', color: '#f59e0b' },
      { code: 'GBP', pct: 35, value: '£ 147.562,32', color: '#10b981' },
      { code: 'USD', pct: 41, value: '$ 133.364,12', color: '#38bdf8' },
    ],
  },
  yearly: {
    range: '01/01/2026 - 12/31/2026',
    totalBalance: '$4.86M',
    totalDelta: '+34.2%',
    netFlow: '$1.18M',
    netDelta: '+21.6%',
    openOrders: '394',
    riskScore: '21%',
    riskLabel: 'Low',
    bars: [
      { label: 'Q1', personal: 8400, corporate: 9600, investment: 7200 },
      { label: 'Q2', personal: 10200, corporate: 10800, investment: 7800 },
      { label: 'Q3', personal: 11600, corporate: 10200, investment: 7900 },
      { label: 'Q4', personal: 12400, corporate: 9800, investment: 7600 },
    ],
    mix: [
      { code: 'BTC', pct: 29, value: '84.920', color: '#f59e0b' },
      { code: 'GBP', pct: 32, value: '£ 482.110,18', color: '#10b981' },
      { code: 'USD', pct: 39, value: '$ 412.640,00', color: '#38bdf8' },
    ],
  },
};

const ACTIVITY_ROWS: readonly ActivityRow[] = [
  { id: '#1254', initials: 'AE', tone: 'primary', name: 'Amy Elsner', asset: 'BTC', date: 'May 5th', process: 'Buy', amount: '3.005 BTC' },
  { id: '#2355', initials: 'AF', tone: 'accent', name: 'Anna Fali', asset: 'ETH', date: 'Mar 17th', process: 'Buy', amount: '0.050 ETH' },
  { id: '#1235', initials: 'SS', tone: 'neutral', name: 'Stephen Shaw', asset: 'BTC', date: 'May 24th', process: 'Sell', amount: '3.050 BTC' },
  { id: '#1289', initials: 'MC', tone: 'success', name: 'Maya Chen', asset: 'USD', date: 'May 28th', process: 'Buy', amount: '$42,500' },
  { id: '#1302', initials: 'LP', tone: 'primary', name: 'Lucas Perez', asset: 'ETH', date: 'Jun 2nd', process: 'Buy', amount: '12.40 ETH' },
  { id: '#1318', initials: 'AR', tone: 'accent', name: 'Ana Ruiz', asset: 'BTC', date: 'Jun 9th', process: 'Sell', amount: '1.120 BTC' },
];

const NAV_ITEMS: readonly { readonly id: ConsoleView; readonly icon: AfIconName; readonly label: string }[] = [
  { id: 'overview', icon: 'home', label: 'Portfolio overview' },
  { id: 'forms', icon: 'check-square', label: 'Adaptive forms' },
  { id: 'calendar', icon: 'calendar-days', label: 'Scheduling suite' },
];

const TEAM_ROLE_OPTIONS = [
  { value: 'lead', label: 'Portfolio Lead', hint: 'Full execution access' },
  { value: 'risk', label: 'Risk Analyst', hint: 'Exposure & guardrails' },
  { value: 'ops', label: 'Treasury Ops', hint: 'Settlements & ledger' },
] as const;

const SAMPLE_CALENDAR_EVENTS: readonly AfCalendarEvent[] = [
  { id: 'c-1', date: '2026-08-11', start: '09:00', end: '10:30', kind: 'timed', title: 'Liquidity settlement review', subtitle: 'Treasury desk', colorToken: 'training' },
  { id: 'c-2', date: '2026-08-12', start: '11:00', end: '12:00', kind: 'timed', title: 'Q3 Risk committee', subtitle: 'Boardroom A', colorToken: 'match' },
  { id: 'c-3', date: '2026-08-13', start: '14:30', end: '15:45', kind: 'timed', title: 'Custody audit sync', subtitle: 'Compliance', colorToken: 'video' },
];

@Component({
  selector: 'app-landing-console-showcase',
  imports: [
    RouterLink,
    AfIconComponent,
    AfAvatar,
    AfButton,
    AfCalendarUpcoming,
    AfCalendarWeekLoad,
    AfCheckbox,
    AfInput,
    AfSelect,
    AfSlider,
    AfToggle,
  ],
  styleUrl: './landing-console-showcase.component.scss',
  template: `
    <div class="console-shell" aria-label="Interactive ArgFit UI application shell showcase">
      <!-- Left slim icon rail -->
      <aside class="console-rail" aria-label="Console views">
        <div class="console-rail__logo" aria-hidden="true">AF</div>

        <nav class="console-rail__nav">
          @for (item of navItems; track item.id) {
            <button
              type="button"
              class="console-rail__btn"
              [class.is-active]="activeView() === item.id"
              [attr.aria-label]="item.label"
              [title]="item.label"
              (click)="activeView.set(item.id)"
            >
              <af-icon [name]="item.icon" size="sm" />
            </button>
          }
          <a routerLink="/components" class="console-rail__btn" aria-label="Browse all components" title="All 72 components">
            <af-icon name="grid-2x2" size="sm" />
          </a>
          <a routerLink="/api" class="console-rail__btn" aria-label="API reference" title="API reference">
            <af-icon name="table" size="sm" />
          </a>
        </nav>

        <div class="console-rail__foot">
          <button
            type="button"
            class="console-rail__btn"
            [attr.aria-label]="platform.isMobile() ? 'Switch to Desktop bridge' : 'Switch to Mobile bridge'"
            [title]="platform.isMobile() ? 'Renderer: Mobile (click for Desktop)' : 'Renderer: Desktop (click for Mobile)'"
            (click)="togglePlatform()"
          >
            <af-icon [name]="platform.isMobile() ? 'cpu' : 'monitor'" size="sm" />
          </button>
          <af-avatar size="sm" initials="AF" tone="primary" ariaLabel="Workspace owner" />
        </div>
      </aside>

      <!-- Main workspace surface -->
      <div class="console-main">
        <!-- Header row -->
        <header class="console-head">
          <div class="console-head__title">
            <div class="console-head__eyebrow">
              <span>{{ activeView() === 'overview' ? 'Overview' : activeView() === 'forms' ? 'Adaptive Forms' : 'Calendar Suite' }}</span>
              <span class="console-live-pill">
                <span class="console-live-pill__dot" aria-hidden="true"></span>
                Live
              </span>
            </div>
            <h2>
              {{
                activeView() === 'overview'
                  ? 'Portfolio command'
                  : activeView() === 'forms'
                    ? 'Adaptive form controls'
                    : 'Scheduling & workload'
              }}
            </h2>
            <p>
              {{
                activeView() === 'overview'
                  ? 'Monitor wallet exposure, settlement flow, and recent activity in one adaptive surface.'
                  : activeView() === 'forms'
                    ? 'Switch between Desktop and Mobile bridges to feel the same semantic Angular controls adapt.'
                    : 'Civil-date scheduling widgets from @argfit-ui/adaptive/calendar.'
              }}
            </p>
          </div>

          <div class="console-head__tools">
            <label class="console-search">
              <af-icon name="search" size="xs" />
              <input
                type="search"
                placeholder="Search assets"
                [value]="searchQuery()"
                (input)="onSearchInput($event)"
                aria-label="Search recent activity"
              />
            </label>

            <div class="console-bridge-switch" role="group" aria-label="Switch renderer">
              <button
                type="button"
                [class.is-active]="!platform.isMobile()"
                (click)="setPlatform('desktop')"
              >Desktop</button>
              <button
                type="button"
                [class.is-active]="platform.isMobile()"
                (click)="setPlatform('mobile')"
              >Mobile</button>
            </div>

            <button type="button" class="console-bell" aria-label="Notifications" (click)="exportNotice.set('All systems nominal · 0 alerts')">
              <af-icon name="bell" size="sm" />
              <span class="console-bell__dot" aria-hidden="true"></span>
            </button>
          </div>
        </header>

        @if (activeView() === 'overview') {
          <!-- Toolbar -->
          <div class="console-toolbar">
            <div class="console-seg" role="tablist" aria-label="Timeframe">
              <button type="button" role="tab" [attr.aria-selected]="timeframe() === 'weekly'" [class.is-active]="timeframe() === 'weekly'" (click)="setTimeframe('weekly')">Weekly</button>
              <button type="button" role="tab" [attr.aria-selected]="timeframe() === 'monthly'" [class.is-active]="timeframe() === 'monthly'" (click)="setTimeframe('monthly')">Monthly</button>
              <button type="button" role="tab" [attr.aria-selected]="timeframe() === 'yearly'" [class.is-active]="timeframe() === 'yearly'" (click)="setTimeframe('yearly')">Yearly</button>
            </div>

            <div class="console-toolbar__right">
              <button type="button" class="console-action-light" (click)="exportSnapshot()">
                <span>{{ exportNotice() || 'Download' }}</span>
                <af-icon name="download" size="xs" />
              </button>
              <span class="console-date-pill">
                <span>{{ snapshot().range }}</span>
                <af-icon name="calendar" size="xs" />
              </span>
            </div>
          </div>

          <!-- 4 KPI Cards -->
          <div class="console-kpis">
            <article class="console-kpi">
              <div class="console-kpi__top">
                <span>Total balance</span>
                <span class="console-kpi__icon console-kpi__icon--neutral"><af-icon name="panel-top" size="xs" /></span>
              </div>
              <div class="console-kpi__bottom">
                <strong>{{ snapshot().totalBalance }}</strong>
                <span class="console-pill console-pill--success">{{ snapshot().totalDelta }}</span>
              </div>
            </article>

            <article class="console-kpi">
              <div class="console-kpi__top">
                <span>Net flow</span>
                <span class="console-kpi__icon console-kpi__icon--success"><af-icon name="repeat" size="xs" /></span>
              </div>
              <div class="console-kpi__bottom">
                <strong>{{ snapshot().netFlow }}</strong>
                <span class="console-pill console-pill--success">{{ snapshot().netDelta }}</span>
              </div>
            </article>

            <article class="console-kpi">
              <div class="console-kpi__top">
                <span>Open orders</span>
                <span class="console-kpi__icon console-kpi__icon--primary"><af-icon name="zap" size="xs" /></span>
              </div>
              <div class="console-kpi__bottom">
                <strong>{{ snapshot().openOrders }}</strong>
                <span class="console-pill console-pill--primary">Live</span>
              </div>
            </article>

            <article class="console-kpi">
              <div class="console-kpi__top">
                <span>Risk score</span>
                <span class="console-kpi__icon console-kpi__icon--success"><af-icon name="circle-check" size="xs" /></span>
              </div>
              <div class="console-kpi__bottom">
                <strong>{{ snapshot().riskScore }}</strong>
                <span class="console-pill console-pill--success">{{ snapshot().riskLabel }}</span>
              </div>
            </article>
          </div>

          <!-- Stacked Activity Chart -->
          <section class="console-chart-card" aria-label="Portfolio activity chart">
            <div class="console-chart-card__head">
              <h3>Portfolio activity</h3>
              <ul class="console-legend">
                <li><span class="console-legend__dot console-legend__dot--p"></span>Personal Wallet</li>
                <li><span class="console-legend__dot console-legend__dot--c"></span>Corporate Wallet</li>
                <li><span class="console-legend__dot console-legend__dot--i"></span>Investment Wallet</li>
              </ul>
            </div>

            <div class="console-chart-body">
              <div class="console-yaxis" aria-hidden="true">
                <span>30.000</span>
                <span>25.000</span>
                <span>20.000</span>
                <span>15.000</span>
                <span>10.000</span>
                <span>5.000</span>
                <span>0</span>
              </div>

              <div class="console-bars-wrap">
                @if (focusedBar(); as tip) {
                  <div class="console-tooltip" role="status">
                    <span class="console-tooltip__dot"></span>
                    <span class="console-tooltip__series">Corporate Wallet &middot; {{ tip.label }}</span>
                    <strong>{{ formatK(tip.corporate) }}</strong>
                  </div>
                }

                <div class="console-bars" [style.--bar-cols]="snapshot().bars.length">
                  @for (bar of snapshot().bars; track bar.label; let idx = $index) {
                    <button
                      type="button"
                      class="console-bar-col"
                      [class.is-focused]="focusedBarIndex() === idx"
                      (mouseenter)="focusedBarIndex.set(idx)"
                      (focus)="focusedBarIndex.set(idx)"
                      [attr.aria-label]="bar.label + ': Corporate Wallet ' + formatK(bar.corporate)"
                    >
                      <span class="console-bar-stack">
                        <span class="console-bar-seg console-bar-seg--i" [style.height.%]="barPct(bar.investment)"></span>
                        <span class="console-bar-seg console-bar-seg--c" [style.height.%]="barPct(bar.corporate)"></span>
                        <span class="console-bar-seg console-bar-seg--p" [style.height.%]="barPct(bar.personal)"></span>
                      </span>
                      <span class="console-bar-label">{{ bar.label }}</span>
                    </button>
                  }
                </div>
              </div>
            </div>
          </section>

          <!-- Bottom 2-column split: Recent activity + Wallet mix -->
          <div class="console-bottom">
            <section class="console-panel console-panel--table" aria-label="Recent activity">
              <div class="console-panel__head">
                <h3>Recent activity</h3>
                <span class="console-pending-badge">10 pending</span>
              </div>

              <div class="console-table-wrap">
                <table class="console-table">
                  <thead>
                    <tr>
                      <th>Id</th>
                      <th>Name</th>
                      <th>Coin</th>
                      <th>Date</th>
                      <th>Process</th>
                      <th class="is-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of pagedRows(); track row.id) {
                      <tr>
                        <td class="is-mono is-soft">{{ row.id }}</td>
                        <td>
                          <span class="console-person">
                            <af-avatar size="sm" [initials]="row.initials" [tone]="row.tone" [ariaLabel]="row.name" />
                            <span>{{ row.name }}</span>
                          </span>
                        </td>
                        <td>
                          <span class="console-coin" [attr.data-coin]="row.asset">{{ row.asset }}</span>
                        </td>
                        <td class="is-soft">{{ row.date }}</td>
                        <td>
                          <span class="console-pill" [class.console-pill--success]="row.process === 'Buy'" [class.console-pill--danger]="row.process === 'Sell'">
                            {{ row.process }}
                          </span>
                        </td>
                        <td class="is-right is-mono">{{ row.amount }}</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="6" class="console-empty-cell">No activity matches "{{ searchQuery() }}".</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <footer class="console-pager">
                <span>Showing {{ pageRangeLabel() }} of {{ filteredRows().length }} entries</span>
                <div class="console-pager__nums" role="navigation" aria-label="Table pages">
                  <button type="button" [class.is-active]="activityPage() === 1" (click)="activityPage.set(1)">1</button>
                  <button type="button" [class.is-active]="activityPage() === 2" (click)="activityPage.set(2)">2</button>
                </div>
              </footer>
            </section>

            <section class="console-panel console-panel--mix" aria-label="Wallet mix">
              <div class="console-panel__head">
                <h3>Wallet mix</h3>
                <span class="console-panel__dots" aria-hidden="true">&hellip;</span>
              </div>

              <div class="console-mix-total">
                <strong>{{ snapshot().totalBalance }}</strong>
                <span class="console-pill console-pill--success">{{ snapshot().totalDelta }}</span>
              </div>

              <div class="console-mix-bar" role="img" aria-label="Allocation breakdown">
                @for (item of snapshot().mix; track item.code) {
                  <span [style.width.%]="item.pct" [style.background]="item.color"></span>
                }
              </div>

              <ul class="console-mix-list">
                @for (item of snapshot().mix; track item.code) {
                  <li>
                    <span class="console-mix-list__label">
                      <span class="console-mix-list__dot" [style.background]="item.color"></span>
                      {{ item.code }} ({{ item.pct }}%)
                    </span>
                    <strong class="is-mono">{{ item.value }}</strong>
                  </li>
                }
              </ul>

              <a routerLink="/components/data-table" class="console-mix-cta">
                View ledger &amp; DataTable <af-icon name="arrow-right" size="xs" />
              </a>
            </section>
          </div>
        } @else if (activeView() === 'forms') {
          <div class="console-subpane">
            <div class="console-subpane__grid">
              <af-input label="Desk name" size="sm" [value]="deskName()" (valueChange)="deskName.set($event)" />
              <af-select label="Assigned role" size="sm" [options]="roleOptions" [value]="selectedRole()" (valueChange)="selectedRole.set($event)" />
            </div>
            <af-slider
              label="Max exposure guardrail (%)"
              [min]="0"
              [max]="100"
              [step]="2"
              size="sm"
              valueDisplay="inline"
              [value]="exposureLimit()"
              (valueChange)="exposureLimit.set($event)"
            />
            <div class="console-subpane__switches">
              <af-toggle label="Real-time settlement alerts" size="sm" [checked]="realtimeAlerts()" (checkedChange)="realtimeAlerts.set($event)" />
              <af-checkbox label="Require dual approval on large orders" size="sm" [checked]="dualApproval()" (checkedChange)="dualApproval.set($event)" />
            </div>
            <div class="console-subpane__actions">
              <af-button variant="primary" size="sm" icon="check" (pressed)="activeView.set('overview')">Save &amp; return to overview</af-button>
              <a routerLink="/components/select" class="console-subpane__link">Inspect Forms API <af-icon name="arrow-right" size="xs" /></a>
            </div>
          </div>
        } @else {
          <div class="console-subpane console-subpane--calendar">
            <af-calendar-week-load
              heading="Desk schedule load"
              [events]="calendarEvents"
              anchorDate="2026-08-12"
              now="2026-08-12T08:30:00"
              [goalMinutes]="300"
            />
            <af-calendar-upcoming
              heading="Upcoming reviews"
              [events]="calendarEvents"
              timeZone="America/Argentina/Buenos_Aires"
              now="2026-08-12T08:30:00"
              [limit]="3"
            />
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingConsoleShowcaseComponent {
  protected readonly platform = inject(AfPlatformService);

  protected readonly navItems = NAV_ITEMS;
  protected readonly activeView = signal<ConsoleView>('overview');
  protected readonly timeframe = signal<Timeframe>('monthly');
  protected readonly focusedBarIndex = signal<number>(7);
  protected readonly searchQuery = signal('');
  protected readonly activityPage = signal<1 | 2>(1);
  protected readonly exportNotice = signal('');

  // Forms sub-view state
  protected readonly deskName = signal('Institutional Treasury · Desk A');
  protected readonly roleOptions = TEAM_ROLE_OPTIONS;
  protected readonly selectedRole = signal('lead');
  protected readonly exposureLimit = signal(64);
  protected readonly realtimeAlerts = signal(true);
  protected readonly dualApproval = signal(true);
  protected readonly calendarEvents = SAMPLE_CALENDAR_EVENTS;

  protected readonly snapshot = computed(() => TIMEFRAME_DATA[this.timeframe()]);

  protected readonly focusedBar = computed(() => {
    const bars = this.snapshot().bars;
    const idx = Math.min(this.focusedBarIndex(), bars.length - 1);
    return bars[idx] ?? null;
  });

  protected readonly filteredRows = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) {
      return ACTIVITY_ROWS;
    }
    return ACTIVITY_ROWS.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.asset.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        row.process.toLowerCase().includes(q),
    );
  });

  protected readonly pagedRows = computed(() => {
    const rows = this.filteredRows();
    const start = (this.activityPage() - 1) * 3;
    return rows.slice(start, start + 3);
  });

  protected readonly pageRangeLabel = computed(() => {
    const total = this.filteredRows().length;
    if (total === 0) {
      return '0';
    }
    const start = (this.activityPage() - 1) * 3 + 1;
    const end = Math.min(start + 2, total);
    return `${start} to ${end}`;
  });

  protected barPct(value: number): number {
    return Math.min(100, Math.round((value / 30000) * 100));
  }

  protected formatK(value: number): string {
    return value.toLocaleString('de-DE');
  }

  protected setTimeframe(next: Timeframe): void {
    this.timeframe.set(next);
    const len = TIMEFRAME_DATA[next].bars.length;
    this.focusedBarIndex.set(Math.min(Math.floor(len * 0.6), len - 1));
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.activityPage.set(1);
  }

  protected exportSnapshot(): void {
    this.exportNotice.set('Exported CSV');
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.exportNotice.set(''), 1800);
    }
  }

  protected setPlatform(pref: AfPlatformPreference): void {
    this.platform.setPreference(pref);
  }

  protected togglePlatform(): void {
    this.platform.setPreference(this.platform.isMobile() ? 'desktop' : 'mobile');
  }
}
