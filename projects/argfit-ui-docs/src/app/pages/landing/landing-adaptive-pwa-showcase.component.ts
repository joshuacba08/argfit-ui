import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  AfAvatar,
  AfBadge,
  AfButton,
  AfInlineMessage,
  AfProgress,
  AfToggle,
} from '@argfit-ui/adaptive';
import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { DocsCodeBlockComponent } from '../../shared/code-block.component';

type DeviceMode = 'ios' | 'android' | 'tablet';
type PhoneTab = 'returns' | 'activity' | 'balance';
type TabletNav = 'overview' | 'devices' | 'sync';
type RangeKey = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y';
type PlaygroundTab = 'sheet' | 'calendar' | 'dialog' | 'progress';

interface RangeSeries {
  readonly balance: string;
  readonly delta: string;
  readonly path: string;
  readonly area: string;
}

const RANGE_SERIES: Readonly<Record<RangeKey, RangeSeries>> = {
  '1D': {
    balance: '$2,389.08',
    delta: '+$5.36 (0.2%)',
    path: 'M 4 72 L 26 66 L 48 70 L 72 58 L 96 62 L 122 50 L 148 54 L 174 40 L 198 46 L 222 36',
    area: 'M 4 72 L 26 66 L 48 70 L 72 58 L 96 62 L 122 50 L 148 54 L 174 40 L 198 46 L 222 36 L 222 96 L 4 96 Z',
  },
  '1W': {
    balance: '$2,412.40',
    delta: '+$28.60 (1.2%)',
    path: 'M 4 78 L 28 74 L 52 60 L 76 64 L 100 52 L 126 56 L 152 42 L 176 36 L 200 44 L 222 28',
    area: 'M 4 78 L 28 74 L 52 60 L 76 64 L 100 52 L 126 56 L 152 42 L 176 36 L 200 44 L 222 28 L 222 96 L 4 96 Z',
  },
  '1M': {
    balance: '$2,518.90',
    delta: '+$114.20 (4.7%)',
    path: 'M 4 82 L 26 70 L 50 74 L 74 58 L 98 48 L 122 54 L 146 34 L 172 40 L 196 24 L 222 30',
    area: 'M 4 82 L 26 70 L 50 74 L 74 58 L 98 48 L 122 54 L 146 34 L 172 40 L 196 24 L 222 30 L 222 96 L 4 96 Z',
  },
  '3M': {
    balance: '$2,690.15',
    delta: '+$286.10 (11.9%)',
    path: 'M 4 86 L 28 78 L 52 66 L 78 68 L 104 46 L 128 38 L 154 44 L 178 26 L 200 20 L 222 26',
    area: 'M 4 86 L 28 78 L 52 66 L 78 68 L 104 46 L 128 38 L 154 44 L 178 26 L 200 20 L 222 26 L 222 96 L 4 96 Z',
  },
  '6M': {
    balance: '$2,389.08',
    delta: '+$185.36 (8.4%)',
    path: 'M 4 74 L 22 68 L 40 76 L 58 60 L 76 64 L 94 48 L 112 52 L 130 28 L 148 16 L 166 26 L 184 18 L 202 36 L 222 58',
    area: 'M 4 74 L 22 68 L 40 76 L 58 60 L 76 64 L 94 48 L 112 52 L 130 28 L 148 16 L 166 26 L 184 18 L 202 36 L 222 58 L 222 96 L 4 96 Z',
  },
  '1Y': {
    balance: '$3,142.80',
    delta: '+$742.50 (30.9%)',
    path: 'M 4 88 L 28 80 L 52 72 L 76 60 L 100 64 L 124 44 L 148 36 L 172 30 L 196 18 L 222 14',
    area: 'M 4 88 L 28 80 L 52 72 L 76 60 L 100 64 L 124 44 L 148 36 L 172 30 L 196 18 L 222 14 L 222 96 L 4 96 Z',
  },
};

const RANGES: readonly RangeKey[] = ['1D', '1W', '1M', '3M', '6M', '1Y'];

const TICKER_ITEMS = [
  { symbol: 'AAPL', company: 'Apple Inc.', price: '158.82', change: '-0.87', up: false },
  { symbol: 'GOOG', company: 'Alphabet Inc.', price: '2,584.97', change: '+0.16', up: true },
  { symbol: 'MSFT', company: 'Microsoft Corp.', price: '418.40', change: '+1.42', up: true },
] as const;

const MOBILE_ACTIVITY = [
  { title: 'Buy BTC', meta: 'Today · 09:14', amount: '+0.42 BTC', positive: true },
  { title: 'USD Settlement', meta: 'Yesterday · 17:40', amount: '+$4,250', positive: true },
  { title: 'Sell ETH', meta: 'Jun 18 · 11:05', amount: '-1.20 ETH', positive: false },
  { title: 'Yield payout', meta: 'Jun 16 · 08:00', amount: '+$184.20', positive: true },
] as const;

const MOBILE_ALLOCATION = [
  { label: 'USD Cash', pct: 44, amount: '$1,051.20', color: '#00D4FF' },
  { label: 'Equities', pct: 34, amount: '$812.28', color: '#00C853' },
  { label: 'Digital Assets', pct: 22, amount: '$525.60', color: '#FFB300' },
] as const;

const PLAYGROUND_TABS: readonly { readonly id: PlaygroundTab; readonly label: string }[] = [
  { id: 'sheet', label: 'Drawer / Sheet' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'dialog', label: 'Dialog' },
  { id: 'progress', label: 'Offline Sync' },
];

const PLAYGROUND_SNIPPETS: Readonly<Record<PlaygroundTab, { readonly filename: string; readonly code: string }>> = {
  sheet: {
    filename: 'workspace-drawer.component.ts',
    code: [
      "import { Component, signal } from '@angular/core';",
      "import { AfBadge, AfButton, AfDrawer, AfInlineMessage } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-workspace-drawer',",
      '  imports: [AfBadge, AfButton, AfDrawer, AfInlineMessage],',
      '  template: `',
      '    <af-inline-message severity="info" title="Ready to publish" />',
      '    <af-button variant="primary" icon="share-2" (pressed)="open.set(true)">',
      '      Open Actions',
      '    </af-button>',
      '',
      '    <!-- Mobile: bottom action sheet | Tablet: side drawer -->',
      '    <af-drawer title="Workspace Actions" [(open)]="open">',
      '      <p>Share PWA link, export JSON or archive draft.</p>',
      '    </af-drawer>',
      '  `,',
      '})',
      'export class WorkspaceDrawerComponent {',
      '  open = signal(false);',
      '}',
    ].join('\n'),
  },
  calendar: {
    filename: 'schedule-picker.component.ts',
    code: [
      "import { Component, signal } from '@angular/core';",
      "import { AfCalendarMiniMonth } from '@argfit-ui/adaptive/calendar';",
      '',
      '@Component({',
      "  selector: 'app-schedule-picker',",
      '  imports: [AfCalendarMiniMonth],',
      '  template: `',
      '    <!-- Mobile: compact month | Tablet: month + day agenda -->',
      '    <af-calendar-mini-month',
      '      [selectedDate]="selected()"',
      '      (dateSelected)="selected.set($event)"',
      '    />',
      '  `,',
      '})',
      'export class SchedulePickerComponent {',
      "  selected = signal('2026-08-12');",
      '}',
    ].join('\n'),
  },
  dialog: {
    filename: 'confirm-dialog.component.ts',
    code: [
      "import { Component, signal } from '@angular/core';",
      "import { AfBadge, AfButton, AfDialog } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-confirm-dialog',",
      '  imports: [AfBadge, AfButton, AfDialog],',
      '  template: `',
      '    <af-badge tone="primary" dot>v2.7.0 ready</af-badge>',
      '    <af-button variant="primary" icon="refresh-cw" (pressed)="open.set(true)">',
      '      Publish PWA Build',
      '    </af-button>',
      '',
      '    <!-- Mobile: native alert | Tablet: centered dialog -->',
      '    <af-dialog title="Update Service Worker?" tone="info" [(open)]="open">',
      '      Clients will receive v2.7.0 on their next safe reload.',
      '    </af-dialog>',
      '  `,',
      '})',
      'export class ConfirmDialogComponent {',
      '  open = signal(false);',
      '}',
    ].join('\n'),
  },
  progress: {
    filename: 'offline-sync.component.ts',
    code: [
      "import { Component, signal } from '@angular/core';",
      "import { AfButton, AfProgress, AfToggle } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-offline-sync',",
      '  imports: [AfButton, AfProgress, AfToggle],',
      '  template: `',
      '    <af-progress tone="primary" [value]="progress()" />',
      '    <af-toggle label="Background sync" [(checked)]="bgSync" />',
      '    <af-button variant="primary" icon="download" (pressed)="sync()">',
      '      Sync Offline Shell',
      '    </af-button>',
      '  `,',
      '})',
      'export class OfflineSyncComponent {',
      '  progress = signal(72);',
      '  bgSync = signal(true);',
      '}',
    ].join('\n'),
  },
};

const PWA_PILLARS: readonly { readonly icon: AfIconName; readonly title: string; readonly body: string }[] = [
  {
    icon: 'download',
    title: 'Installable PWA shell',
    body: 'Ship a single Angular app with manifest metadata, service worker app-shell caching and safe offline fallbacks.',
  },
  {
    icon: 'monitor',
    title: 'Desktop, Tablet & Mobile',
    body: 'One @argfit-ui/adaptive contract adapts automatically from compact mobile sheets to tablet split-views and desktop consoles.',
  },
  {
    icon: 'bluetooth',
    title: 'Browser-safe device APIs',
    body: 'Capability-aware patterns for Web Bluetooth, passive install prompts and non-disruptive worker updates.',
  },
];

const CALENDAR_DAYS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as const;

const DAY_AGENDA: Readonly<Record<number, readonly { readonly time: string; readonly title: string; readonly tag: string }[]>> = {
  12: [
    { time: '09:30', title: 'Pitch Telemetry Sync', tag: 'BLE' },
    { time: '14:00', title: 'PWA Release Review', tag: 'v2.7' },
  ],
};

@Component({
  selector: 'app-landing-adaptive-pwa-showcase',
  imports: [
    RouterLink,
    AfIconComponent,
    AfAvatar,
    AfBadge,
    AfButton,
    AfInlineMessage,
    AfProgress,
    AfToggle,
    DocsCodeBlockComponent,
  ],
  styleUrl: './landing-adaptive-pwa-showcase.component.scss',
  template: `
    <div class="pwa-showcase">
      <!-- PART A: Adaptive Mobile + Tablet Showcase -->
      <div class="pwa-hero">
        <div class="pwa-hero__copy">
          <span class="pwa-eyebrow">Adaptive PWA &middot; Mobile, Tablet &amp; Desktop</span>
          <h2 id="portal-pwa-heading">
            UIs that feel at home on every device.
          </h2>
          <p class="pwa-lead">
            Write one Angular template with <code>&#64;argfit-ui/adaptive</code>. Switch between
            <strong>iOS</strong>, <strong>Android Material</strong>, and <strong>Tablet split-view</strong> below to
            see how ArgFit&rsquo;s dark-first tokens, navigation, and layouts adapt automatically.
          </p>

          <!-- Platform + Theme Switcher -->
          <div class="pwa-controls">
            <div class="pwa-platform-group" role="radiogroup" aria-label="Preview device mode">
              <button
                type="button"
                role="radio"
                class="pwa-plat-btn"
                [attr.aria-checked]="deviceMode() === 'ios'"
                [class.is-active]="deviceMode() === 'ios'"
                (click)="deviceMode.set('ios')"
              >
                <span class="pwa-plat-btn__box" aria-hidden="true">
                  <af-icon name="panel-top" size="md" />
                </span>
                <span>iOS</span>
              </button>

              <button
                type="button"
                role="radio"
                class="pwa-plat-btn"
                [attr.aria-checked]="deviceMode() === 'android'"
                [class.is-active]="deviceMode() === 'android'"
                (click)="deviceMode.set('android')"
              >
                <span class="pwa-plat-btn__box" aria-hidden="true">
                  <af-icon name="cpu" size="md" />
                </span>
                <span>Android</span>
              </button>

              <button
                type="button"
                role="radio"
                class="pwa-plat-btn"
                [attr.aria-checked]="deviceMode() === 'tablet'"
                [class.is-active]="deviceMode() === 'tablet'"
                (click)="deviceMode.set('tablet')"
              >
                <span class="pwa-plat-btn__box" aria-hidden="true">
                  <af-icon name="columns-3" size="md" />
                </span>
                <span>Tablet</span>
              </button>
            </div>

            <span class="pwa-controls__sep" aria-hidden="true"></span>

            <button
              type="button"
              class="pwa-theme-switch"
              [class.is-dark]="previewDark()"
              [attr.aria-pressed]="previewDark()"
              aria-label="Toggle device preview theme"
              (click)="previewDark.set(!previewDark())"
            >
              <span class="pwa-theme-switch__thumb" aria-hidden="true"></span>
              <span class="pwa-theme-switch__label">{{ previewDark() ? 'Dark' : 'Light' }}</span>
            </button>
          </div>

          <a routerLink="/pwa" class="pwa-guide-link">
            Read PWA architecture guide <af-icon name="arrow-right" size="xs" />
          </a>
        </div>

        <!-- Stage: Interactive Mobile Phone OR Tablet Split-View PWA -->
        <div
          class="pwa-device-stage"
          [attr.data-mode]="deviceMode()"
          [class.is-light]="!previewDark()"
        >
          @if (deviceMode() === 'tablet') {
            <!-- TABLET SPLIT-VIEW PWA FRAME -->
            <div class="tablet-frame" aria-label="Interactive Tablet PWA split-view demo">
              <div class="tablet-status">
                <span>9:41 &middot; ArgFit Field PWA</span>
                <span class="tablet-status__right">
                  <span class="tablet-status__badge">Offline cached</span>
                  <af-icon name="wifi" size="xs" />
                  <af-icon name="battery" size="xs" />
                </span>
              </div>

              <div class="tablet-split">
                <aside class="tablet-sidebar" aria-label="Tablet navigation">
                  <div class="tablet-brand">
                    <span class="tablet-brand__mark">AF</span>
                    <div>
                      <strong>ArgFit</strong>
                      <span>Tablet PWA</span>
                    </div>
                  </div>

                  <nav class="tablet-nav">
                    <button type="button" [class.is-active]="tabletNav() === 'overview'" (click)="tabletNav.set('overview')">
                      <af-icon name="activity" size="xs" />
                      <span>Portfolio</span>
                    </button>
                    <button type="button" [class.is-active]="tabletNav() === 'devices'" (click)="tabletNav.set('devices')">
                      <af-icon name="bluetooth" size="xs" />
                      <span>BLE Devices</span>
                    </button>
                    <button type="button" [class.is-active]="tabletNav() === 'sync'" (click)="tabletNav.set('sync')">
                      <af-icon name="download" size="xs" />
                      <span>Offline Shell</span>
                    </button>
                  </nav>

                  <div class="tablet-sidebar__foot">
                    <span class="tablet-dot"></span>
                    <span>SW v2.7 active</span>
                  </div>
                </aside>

                <div class="tablet-main">
                  @if (tabletNav() === 'overview') {
                    <div class="tablet-head">
                      <div>
                        <strong>Portfolio overview</strong>
                        <span>Split-view layout activates automatically on tablet</span>
                      </div>
                      <div class="phone-ranges phone-ranges--compact" role="group" aria-label="Tablet chart range">
                        @for (r of ranges; track r) {
                          <button type="button" [class.is-active]="activeRange() === r" (click)="activeRange.set(r)">{{ r }}</button>
                        }
                      </div>
                    </div>

                    <div class="tablet-kpis">
                      <div class="tablet-kpi">
                        <span>Total Balance</span>
                        <strong>{{ activeSeries().balance }}</strong>
                        <em>&#8593; {{ activeSeries().delta }}</em>
                      </div>
                      <div class="tablet-kpi">
                        <span>Active Sensors</span>
                        <strong>4 BLE</strong>
                        <em>Secure origin</em>
                      </div>
                    </div>

                    <div class="tablet-chart-box">
                      <svg class="phone-spark" viewBox="0 0 226 98" fill="none" aria-hidden="true">
                        <defs>
                          <linearGradient id="argfitTabletSpark" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="currentColor" stop-opacity="0.24" />
                            <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
                          </linearGradient>
                        </defs>
                        <path [attr.d]="activeSeries().area" fill="url(#argfitTabletSpark)" />
                        <path [attr.d]="activeSeries().path" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </div>

                    <div class="tablet-tickers">
                      @for (item of tickers; track item.symbol) {
                        <div class="tablet-ticker">
                          <strong>{{ item.symbol }}</strong>
                          <span>{{ item.price }}</span>
                          <em [class.is-up]="item.up">{{ item.change }}</em>
                        </div>
                      }
                    </div>
                  } @else if (tabletNav() === 'devices') {
                    <div class="tablet-head">
                      <div>
                        <strong>Web Bluetooth devices</strong>
                        <span>Capability-aware transport on HTTPS / localhost</span>
                      </div>
                    </div>
                    <div class="tablet-device-list">
                      <div class="tablet-device-row">
                        <span class="tablet-device-row__icon"><af-icon name="bluetooth" size="xs" /></span>
                        <div>
                          <strong>Polar H10 #4821</strong>
                          <span>Battery 92% &middot; Heart rate service</span>
                        </div>
                        <span class="tablet-pill-ok">Connected</span>
                      </div>
                      <div class="tablet-device-row">
                        <span class="tablet-device-row__icon"><af-icon name="activity" size="xs" /></span>
                        <div>
                          <strong>GPS Pod · Squad A</strong>
                          <span>Battery 81% &middot; 10Hz telemetry</span>
                        </div>
                        <span class="tablet-pill-ok">Streaming</span>
                      </div>
                      <div class="tablet-device-row">
                        <span class="tablet-device-row__icon"><af-icon name="wifi-off" size="xs" /></span>
                        <div>
                          <strong>Force Plate #02</strong>
                          <span>Standby &middot; Tap to pair</span>
                        </div>
                        <span class="tablet-pill-idle">Ready</span>
                      </div>
                    </div>
                  } @else {
                    <div class="tablet-head">
                      <div>
                        <strong>Offline shell &amp; cache</strong>
                        <span>ngsw-worker.js pre-caches routes and static assets</span>
                      </div>
                    </div>
                    <div class="tablet-sync-cards">
                      <div class="tablet-sync-row">
                        <span>App Shell (HTML / CSS / JS)</span>
                        <strong>100% cached</strong>
                      </div>
                      <div class="tablet-sync-row">
                        <span>Component Fonts &amp; Icons</span>
                        <strong>100% cached</strong>
                      </div>
                      <div class="tablet-sync-row">
                        <span>Pending Offline Queue</span>
                        <strong>0 mutations</strong>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>
          } @else {
            <!-- MOBILE PHONE FRAME (ArgFit UI Dark/Light + iOS / Material chrome) -->
            <div class="phone-frame phone-frame--hero" [attr.data-os]="deviceMode()">
              <div class="phone-status">
                <span>9:41</span>
                <span class="phone-status__notch" aria-hidden="true"></span>
                <span class="phone-status__icons" aria-hidden="true">
                  <af-icon name="wifi" size="xs" />
                  <af-icon name="battery" size="xs" />
                </span>
              </div>

              <div class="phone-appbar" [class.phone-appbar--ios]="deviceMode() === 'ios'">
                <strong>Portfolio</strong>
                <span class="phone-os-chip">{{ deviceMode() === 'ios' ? 'iOS' : 'Material' }}</span>
              </div>

              <div class="phone-tabs" [class.phone-tabs--ios]="deviceMode() === 'ios'" role="tablist" aria-label="Portfolio sections">
                <button type="button" [class.is-active]="phoneTab() === 'returns'" (click)="phoneTab.set('returns')">Returns</button>
                <button type="button" [class.is-active]="phoneTab() === 'activity'" (click)="phoneTab.set('activity')">Activity</button>
                <button type="button" [class.is-active]="phoneTab() === 'balance'" (click)="phoneTab.set('balance')">Balance</button>
              </div>

              <div class="phone-body">
                @if (phoneTab() === 'returns') {
                  <div class="phone-balance">
                    <span class="phone-balance__label">Your Balance</span>
                    <strong>{{ activeSeries().balance }}</strong>
                    <span class="phone-balance__delta">&#8593; {{ activeSeries().delta }}</span>
                  </div>

                  <svg class="phone-spark" viewBox="0 0 226 98" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="argfitSparkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="currentColor" stop-opacity="0.24" />
                        <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
                      </linearGradient>
                    </defs>
                    <path [attr.d]="activeSeries().area" fill="url(#argfitSparkFill)" />
                    <path [attr.d]="activeSeries().path" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>

                  <div class="phone-ranges" role="group" aria-label="Chart range">
                    @for (r of ranges; track r) {
                      <button type="button" [class.is-active]="activeRange() === r" (click)="activeRange.set(r)">{{ r }}</button>
                    }
                  </div>

                  <div class="phone-list-head">Positions</div>
                  <ul class="phone-tickers">
                    @for (item of tickers; track item.symbol) {
                      <li>
                        <div class="phone-tickers__left">
                          <strong>{{ item.symbol }}</strong>
                          <span>{{ item.company }}</span>
                        </div>
                        <div class="phone-tickers__right">
                          <span class="phone-tickers__price">{{ item.price }}</span>
                          <span class="phone-tickers__delta" [class.is-up]="item.up">{{ item.change }}</span>
                        </div>
                      </li>
                    }
                  </ul>
                } @else if (phoneTab() === 'activity') {
                  <div class="phone-list-head">Recent mobile settlements</div>
                  <ul class="phone-tickers">
                    @for (act of mobileActivity; track act.title) {
                      <li>
                        <div class="phone-tickers__left">
                          <strong>{{ act.title }}</strong>
                          <span>{{ act.meta }}</span>
                        </div>
                        <span class="phone-tickers__delta" [class.is-up]="act.positive">{{ act.amount }}</span>
                      </li>
                    }
                  </ul>
                } @else {
                  <div class="phone-balance">
                    <span class="phone-balance__label">Available Equity</span>
                    <strong>{{ activeSeries().balance }}</strong>
                    <span class="phone-balance__delta">Offline balance snapshot</span>
                  </div>

                  <div class="phone-alloc-bar">
                    @for (alloc of mobileAllocation; track alloc.label) {
                      <span [style.width.%]="alloc.pct" [style.background]="alloc.color"></span>
                    }
                  </div>

                  <ul class="phone-tickers">
                    @for (alloc of mobileAllocation; track alloc.label) {
                      <li>
                        <div class="phone-tickers__left">
                          <strong>{{ alloc.label }}</strong>
                          <span>{{ alloc.pct }}% of wallet</span>
                        </div>
                        <span class="phone-tickers__price">{{ alloc.amount }}</span>
                      </li>
                    }
                  </ul>
                }
              </div>

              <nav class="phone-tabbar" [class.phone-tabbar--md]="deviceMode() === 'android'" aria-label="Mobile bottom navigation">
                <span class="is-active"><af-icon name="activity" size="xs" /><em>Portfolio</em></span>
                <span><af-icon name="calendar" size="xs" /><em>Schedule</em></span>
                <span><af-icon name="bluetooth" size="xs" /><em>Devices</em></span>
                <span><af-icon name="user" size="xs" /><em>Profile</em></span>
              </nav>

              @if (deviceMode() === 'ios') {
                <span class="phone-home-bar" aria-hidden="true"></span>
              }
            </div>
          }
        </div>
      </div>

      <!-- PART B: Interactive Code Window + Live ArgFit UI Device Playground -->
      <div class="pwa-playground" [class.is-tablet]="deviceMode() === 'tablet'">
        <div class="pwa-editor">
          <header class="pwa-editor__bar">
            <div class="pwa-editor__dots" aria-hidden="true">
              <span></span><span></span><span></span>
            </div>

            <div class="pwa-editor__tabs" role="tablist" aria-label="Adaptive component examples">
              @for (tab of playgroundTabs; track tab.id) {
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="playgroundTab() === tab.id"
                  [class.is-active]="playgroundTab() === tab.id"
                  (click)="selectPlaygroundTab(tab.id)"
                >
                  {{ tab.label }}
                </button>
              }
              <a routerLink="/components" class="pwa-editor__all">See all &rarr;</a>
            </div>
          </header>

          <div class="pwa-editor__code">
            <docs-code-block
              [code]="activeSnippet().code"
              language="typescript"
              [filename]="activeSnippet().filename"
              [showLineNumbers]="true"
              [compact]="true"
              [frameless]="true"
            />
          </div>
        </div>

        <div class="pwa-live-device">
          <div class="pwa-live-device__controls">
            <div class="pwa-live-device__seg" role="group" aria-label="Playground device target">
              <button type="button" [class.is-active]="deviceMode() === 'ios'" (click)="deviceMode.set('ios')">iOS</button>
              <button type="button" [class.is-active]="deviceMode() === 'android'" (click)="deviceMode.set('android')">Android</button>
              <button type="button" [class.is-active]="deviceMode() === 'tablet'" (click)="deviceMode.set('tablet')">Tablet</button>
            </div>
            <button
              type="button"
              class="pwa-live-device__theme"
              (click)="previewDark.set(!previewDark())"
              [attr.aria-label]="previewDark() ? 'Switch preview to light' : 'Switch preview to dark'"
            >
              {{ previewDark() ? 'Dark' : 'Light' }}
            </button>
          </div>

          <div
            class="phone-frame phone-frame--playground"
            [class.phone-frame--tablet]="deviceMode() === 'tablet'"
            [attr.data-os]="deviceMode()"
            [class.is-light]="!previewDark()"
          >
            <div class="phone-status">
              <span>9:41</span>
              @if (deviceMode() !== 'tablet') {
                <span class="phone-status__notch" aria-hidden="true"></span>
              }
              <span class="phone-status__icons" aria-hidden="true">
                <af-icon name="wifi" size="xs" />
                <af-icon name="battery" size="xs" />
              </span>
            </div>

            <div class="phone-appbar" [class.phone-appbar--center]="deviceMode() === 'ios'">
              <strong>
                {{
                  playgroundTab() === 'sheet'
                    ? (deviceMode() === 'tablet' ? 'Side Drawer' : 'Action Sheet')
                    : playgroundTab() === 'calendar'
                      ? 'Calendar'
                      : playgroundTab() === 'dialog'
                        ? 'PWA Update'
                        : 'Offline Sync'
                }}
              </strong>
              <span class="phone-os-chip">{{ deviceMode() === 'tablet' ? 'Tablet' : deviceMode() === 'ios' ? 'iOS' : 'Material' }}</span>
            </div>

            <div class="phone-play-body">
              @if (playgroundTab() === 'sheet') {
                <!-- Rich ArgFit UI screen context -->
                <div class="af-demo-card">
                  <div class="af-demo-card__head">
                    <af-avatar size="sm" initials="AF" tone="primary" ariaLabel="Squad A" />
                    <div class="af-demo-card__meta">
                      <strong>Microcycle 14</strong>
                      <span>Squad A &middot; 14 athletes</span>
                    </div>
                    <af-badge tone="success" size="sm" dot>Synced</af-badge>
                  </div>
                  <div class="af-demo-stats">
                    <div><span>Readiness</span><strong>94%</strong></div>
                    <div><span>Load</span><strong>86%</strong></div>
                  </div>
                </div>

                <af-inline-message
                  severity="info"
                  title="Ready to publish"
                  description="Tap below to test the adaptive ArgFit drawer."
                />

                <af-button
                  variant="primary"
                  size="sm"
                  icon="share-2"
                  [fullWidth]="true"
                  (pressed)="sheetOpen.set(true)"
                >
                  {{ deviceMode() === 'tablet' ? 'Open Side Drawer' : 'Open Action Sheet' }}
                </af-button>

                @if (lastAction()) {
                  <span class="af-demo-toast">{{ lastAction() }}</span>
                }

                @if (sheetOpen()) {
                  <div
                    class="phone-backdrop"
                    [class.phone-backdrop--drawer]="deviceMode() === 'tablet'"
                    (click)="sheetOpen.set(false)"
                  >
                    @if (deviceMode() === 'tablet') {
                      <div class="tablet-drawer" (click)="$event.stopPropagation()">
                        <div class="tablet-drawer__head">
                          <strong>Workspace Actions</strong>
                          <button type="button" (click)="sheetOpen.set(false)" aria-label="Close drawer">&times;</button>
                        </div>
                        <button type="button" class="tablet-drawer__item" (click)="runAction('PWA link copied')">
                          <af-icon name="share-2" size="xs" /> Share PWA Link
                        </button>
                        <button type="button" class="tablet-drawer__item" (click)="runAction('Exported JSON snapshot')">
                          <af-icon name="download" size="xs" /> Export JSON Snapshot
                        </button>
                        <button type="button" class="tablet-drawer__item is-danger" (click)="runAction('Draft archived')">
                          <af-icon name="trash" size="xs" /> Delete Draft
                        </button>
                      </div>
                    } @else {
                      <div class="phone-sheet" [class.phone-sheet--md]="deviceMode() === 'android'" (click)="$event.stopPropagation()">
                        <div class="phone-sheet__group">
                          <span class="phone-sheet__title">Workspace Actions</span>
                          <button type="button" class="phone-sheet__item" (click)="runAction('PWA link copied')">
                            <af-icon name="share-2" size="xs" /> Share PWA Link
                          </button>
                          <button type="button" class="phone-sheet__item" (click)="runAction('Exported JSON snapshot')">
                            <af-icon name="download" size="xs" /> Export JSON
                          </button>
                          <button type="button" class="phone-sheet__item is-danger" (click)="runAction('Draft archived')">
                            <af-icon name="trash" size="xs" /> Delete Draft
                          </button>
                        </div>
                        @if (deviceMode() === 'ios') {
                          <button type="button" class="phone-sheet__cancel" (click)="sheetOpen.set(false)">Cancel</button>
                        }
                      </div>
                    }
                  </div>
                }
              } @else if (playgroundTab() === 'calendar') {
                <div class="phone-cal-layout" [class.is-split]="deviceMode() === 'tablet'">
                  <div class="phone-cal">
                    <div class="phone-cal__head">
                      <strong>August 2026</strong>
                      <span>Aug {{ selectedDay() }}</span>
                    </div>
                    <div class="phone-cal__grid">
                      @for (day of calendarDays; track day) {
                        <button
                          type="button"
                          class="phone-cal__day"
                          [class.is-selected]="selectedDay() === day"
                          (click)="selectedDay.set(day)"
                        >
                          {{ day }}
                        </button>
                      }
                    </div>
                  </div>

                  <div class="tablet-agenda">
                    <strong>Agenda &middot; Aug {{ selectedDay() }}</strong>
                    @for (ev of selectedAgenda(); track ev.title) {
                      <div class="tablet-agenda__item">
                        <span>{{ ev.time }}</span>
                        <strong>{{ ev.title }}</strong>
                        <em>{{ ev.tag }}</em>
                      </div>
                    }
                  </div>
                </div>
              } @else if (playgroundTab() === 'dialog') {
                <div class="af-demo-card">
                  <div class="af-demo-card__head">
                    <div class="af-demo-card__meta">
                      <strong>Service Worker v2.7.0</strong>
                      <span>App shell update verified</span>
                    </div>
                    <af-badge tone="primary" size="sm" dot>Ready</af-badge>
                  </div>
                  <div class="af-demo-stats">
                    <div><span>Bundle</span><strong>224 kB</strong></div>
                    <div><span>BLE State</span><strong>Idle</strong></div>
                  </div>
                </div>

                <af-button
                  variant="primary"
                  size="sm"
                  icon="refresh-cw"
                  [fullWidth]="true"
                  (pressed)="dialogOpen.set(true)"
                >
                  Publish PWA Build
                </af-button>

                @if (dialogOpen()) {
                  <div class="phone-backdrop phone-backdrop--center" (click)="dialogOpen.set(false)">
                    <div class="phone-dialog" [class.phone-dialog--tablet]="deviceMode() === 'tablet'" (click)="$event.stopPropagation()">
                      <strong>Update Service Worker?</strong>
                      <p>Clients will receive v2.7.0 on their next safe reload without interrupting active BLE sessions.</p>
                      <div class="phone-dialog__actions">
                        <button type="button" (click)="dialogOpen.set(false)">Later</button>
                        <button type="button" class="is-primary" (click)="dialogOpen.set(false)">Reload now</button>
                      </div>
                    </div>
                  </div>
                }
              } @else {
                <div class="phone-sync">
                  <div class="af-demo-card">
                    <div class="phone-sync__row">
                      <span>App shell cache</span>
                      <strong>{{ syncProgress() }}%</strong>
                    </div>
                    <af-progress tone="primary" size="sm" [value]="syncProgress()" ariaLabel="App shell cache" />
                  </div>

                  <div class="tablet-sync-cards">
                    <div class="tablet-sync-row">
                      <span>Static bundle &amp; fonts</span>
                      <strong>Cached</strong>
                    </div>
                    <div class="tablet-sync-row">
                      <span>Offline mutation queue</span>
                      <strong>0 pending</strong>
                    </div>
                  </div>

                  <af-toggle
                    label="Background sync"
                    size="sm"
                    [checked]="bgSync()"
                    (checkedChange)="bgSync.set($event)"
                  />

                  <af-button
                    variant="primary"
                    size="sm"
                    icon="download"
                    [fullWidth]="true"
                    (pressed)="runSync()"
                  >
                    {{ syncProgress() === 100 ? 'Shell Cached ✓' : 'Sync Offline Shell' }}
                  </af-button>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom 3-column PWA Pillars -->
      <div class="pwa-pillars">
        @for (pillar of pillars; track pillar.title) {
          <article class="pwa-pillar">
            <span class="pwa-pillar__icon" aria-hidden="true">
              <af-icon [name]="pillar.icon" size="md" />
            </span>
            <h3>{{ pillar.title }}</h3>
            <p>{{ pillar.body }}</p>
          </article>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingAdaptivePwaShowcaseComponent {
  protected readonly deviceMode = signal<DeviceMode>('tablet');
  protected readonly previewDark = signal(true);
  protected readonly phoneTab = signal<PhoneTab>('returns');
  protected readonly tabletNav = signal<TabletNav>('overview');
  protected readonly activeRange = signal<RangeKey>('6M');
  protected readonly ranges = RANGES;
  protected readonly tickers = TICKER_ITEMS;
  protected readonly mobileActivity = MOBILE_ACTIVITY;
  protected readonly mobileAllocation = MOBILE_ALLOCATION;

  protected readonly playgroundTabs = PLAYGROUND_TABS;
  protected readonly playgroundTab = signal<PlaygroundTab>('sheet');
  protected readonly sheetOpen = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly selectedDay = signal(12);
  protected readonly syncProgress = signal(72);
  protected readonly bgSync = signal(true);
  protected readonly lastAction = signal('');
  protected readonly calendarDays = CALENDAR_DAYS;
  protected readonly pillars = PWA_PILLARS;

  protected readonly activeSeries = computed(() => RANGE_SERIES[this.activeRange()]);
  protected readonly activeSnippet = computed(() => PLAYGROUND_SNIPPETS[this.playgroundTab()]);
  protected readonly selectedAgenda = computed(
    () =>
      DAY_AGENDA[this.selectedDay()] ?? [
        { time: '10:00', title: `Squad Session · Aug ${this.selectedDay()}`, tag: 'PWA' },
        { time: '15:30', title: 'Offline Sync Audit', tag: 'SW' },
      ],
  );

  protected selectPlaygroundTab(tab: PlaygroundTab): void {
    this.playgroundTab.set(tab);
    this.sheetOpen.set(false);
    this.dialogOpen.set(false);
  }

  protected runAction(message: string): void {
    this.sheetOpen.set(false);
    this.lastAction.set(message);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.lastAction.set(''), 2200);
    }
  }

  protected runSync(): void {
    this.syncProgress.set(this.syncProgress() === 100 ? 40 : 100);
  }
}
