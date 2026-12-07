import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { DocsCodeBlockComponent } from '../../shared/code-block.component';

type DevicePlatform = 'android' | 'ios' | 'custom';
type PhoneTab = 'returns' | 'activity' | 'balance';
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

const PLAYGROUND_TABS: readonly { readonly id: PlaygroundTab; readonly label: string }[] = [
  { id: 'sheet', label: 'Action Sheet' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'dialog', label: 'Dialog' },
  { id: 'progress', label: 'Offline Sync' },
];

const PLAYGROUND_SNIPPETS: Readonly<Record<PlaygroundTab, { readonly filename: string; readonly code: string }>> = {
  sheet: {
    filename: 'action-sheet.component.ts',
    code: [
      "import { Component, signal } from '@angular/core';",
      "import { AfButton, AfDrawer } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-share-sheet',",
      '  imports: [AfButton, AfDrawer],',
      '  template: `',
      '    <af-button variant="primary" (pressed)="open.set(true)">',
      '      Show Action Sheet',
      '    </af-button>',
      '',
      '    <af-drawer',
      '      title="Workspace Actions"',
      '      position="bottom"',
      '      [(open)]="open"',
      '    >',
      '      <!-- Renders native mobile sheet or desktop drawer -->',
      '    </af-drawer>',
      '  `,',
      '})',
      'export class ShareSheetComponent {',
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
      "import { AfButton, AfDialog } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-confirm-dialog',",
      '  imports: [AfButton, AfDialog],',
      '  template: `',
      '    <af-button variant="primary" (pressed)="open.set(true)">',
      '      Publish PWA Build',
      '    </af-button>',
      '',
      '    <af-dialog',
      '      title="Update Service Worker?"',
      '      tone="info"',
      '      [(open)]="open"',
      '    >',
      '      Clients will receive v2.7.0 on next safe reload.',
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
      "import { AfButton, AfProgress } from '@argfit-ui/adaptive';",
      '',
      '@Component({',
      "  selector: 'app-offline-sync',",
      '  imports: [AfButton, AfProgress],',
      '  template: `',
      '    <af-progress',
      '      tone="primary"',
      '      [value]="progress()"',
      '      ariaLabel="App shell cache sync"',
      '    />',
      '    <af-button variant="primary" (pressed)="sync()">',
      '      Sync Offline Shell',
      '    </af-button>',
      '  `,',
      '})',
      'export class OfflineSyncComponent {',
      '  progress = signal(72);',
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
    title: 'Desktop & Mobile bridges',
    body: 'The same @argfit-ui/adaptive component resolves to dense PrimeNG views on desktop and touch-first Ionic on mobile.',
  },
  {
    icon: 'bluetooth',
    title: 'Browser-safe device APIs',
    body: 'Capability-aware patterns for Web Bluetooth, passive install prompts and non-disruptive worker updates.',
  },
];

const CALENDAR_DAYS = [
  { day: 9, dim: false }, { day: 10, dim: false }, { day: 11, dim: false },
  { day: 12, dim: false }, { day: 13, dim: false }, { day: 14, dim: false }, { day: 15, dim: false },
  { day: 16, dim: false }, { day: 17, dim: false }, { day: 18, dim: false },
  { day: 19, dim: false }, { day: 20, dim: false }, { day: 21, dim: false }, { day: 22, dim: false },
] as const;

@Component({
  selector: 'app-landing-adaptive-pwa-showcase',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  styleUrl: './landing-adaptive-pwa-showcase.component.scss',
  template: `
    <div class="pwa-showcase">
      <!-- PART A: Dual Mobile Device Showcase (Adaptive Styling) -->
      <div class="pwa-hero">
        <div class="pwa-hero__copy">
          <span class="pwa-eyebrow">Adaptive PWA &middot; Desktop &amp; Mobile</span>
          <h2 id="portal-pwa-heading">
            UIs that feel at home wherever they are deployed.
          </h2>
          <p class="pwa-lead">
            Start with pre-built Desktop, iOS and Material Design renderers powered by <code>&#64;argfit-ui/adaptive</code>.
            Every component automatically adapts its layout, touch ergonomics and chrome to the device &mdash; or lets
            you tailor custom tokens to match your brand.
          </p>

          <!-- Platform + Light/Dark Controls (Image 1) -->
          <div class="pwa-controls">
            <div class="pwa-platform-group" role="radiogroup" aria-label="Preview platform style">
              <button
                type="button"
                role="radio"
                class="pwa-plat-btn"
                [attr.aria-checked]="devicePlatform() === 'android'"
                [class.is-active]="devicePlatform() === 'android'"
                (click)="devicePlatform.set('android')"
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
                [attr.aria-checked]="devicePlatform() === 'ios'"
                [class.is-active]="devicePlatform() === 'ios'"
                (click)="devicePlatform.set('ios')"
              >
                <span class="pwa-plat-btn__box" aria-hidden="true">
                  <af-icon name="monitor" size="md" />
                </span>
                <span>iOS</span>
              </button>

              <button
                type="button"
                role="radio"
                class="pwa-plat-btn"
                [attr.aria-checked]="devicePlatform() === 'custom'"
                [class.is-active]="devicePlatform() === 'custom'"
                (click)="devicePlatform.set('custom')"
              >
                <span class="pwa-plat-btn__box" aria-hidden="true">
                  <af-icon name="zap" size="md" />
                </span>
                <span>Custom</span>
              </button>
            </div>

            <span class="pwa-controls__sep" aria-hidden="true"></span>

            <button
              type="button"
              class="pwa-theme-switch"
              [class.is-dark]="phoneDark()"
              [attr.aria-pressed]="phoneDark()"
              aria-label="Toggle phone preview theme"
              (click)="phoneDark.set(!phoneDark())"
            >
              <span class="pwa-theme-switch__thumb" aria-hidden="true"></span>
              <span class="pwa-theme-switch__label">{{ phoneDark() ? 'Dark' : 'Light' }}</span>
            </button>
          </div>

          <a routerLink="/pwa" class="pwa-guide-link">
            Read PWA architecture guide <af-icon name="arrow-right" size="xs" />
          </a>
        </div>

        <!-- Dual overlapping phone mockups -->
        <div
          class="pwa-phones"
          [attr.data-platform]="devicePlatform()"
          [class.is-dark]="phoneDark()"
        >
          <!-- Front Phone: Portfolio PWA -->
          <div class="phone-frame phone-frame--front">
            <div class="phone-status">
              <span>9:41</span>
              <span class="phone-status__notch" aria-hidden="true"></span>
              <span class="phone-status__icons" aria-hidden="true">
                <af-icon name="wifi" size="xs" />
                <af-icon name="battery" size="xs" />
              </span>
            </div>

            <div class="phone-appbar">
              <strong>Portfolio</strong>
              <af-icon name="bell" size="xs" />
            </div>

            <div class="phone-tabs" role="tablist" aria-label="Portfolio sections">
              <button type="button" [class.is-active]="phoneTab() === 'returns'" (click)="phoneTab.set('returns')">Returns</button>
              <button type="button" [class.is-active]="phoneTab() === 'activity'" (click)="phoneTab.set('activity')">Activity</button>
              <button type="button" [class.is-active]="phoneTab() === 'balance'" (click)="phoneTab.set('balance')">Balance</button>
            </div>

            <div class="phone-body">
              <div class="phone-balance">
                <span class="phone-balance__label">Your Balance</span>
                <strong>{{ activeSeries().balance }}</strong>
                <span class="phone-balance__delta">&#8593; {{ activeSeries().delta }}</span>
              </div>

              <svg class="phone-spark" viewBox="0 0 226 98" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="argfitSparkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="currentColor" stop-opacity="0.22" />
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
            </div>

            <nav class="phone-tabbar" aria-label="Mobile bottom navigation">
              <span class="is-active"><af-icon name="activity" size="xs" /><em>Portfolio</em></span>
              <span><af-icon name="calendar" size="xs" /><em>Schedule</em></span>
              <span><af-icon name="search" size="xs" /><em>Search</em></span>
              <span><af-icon name="user" size="xs" /><em>Profile</em></span>
            </nav>
          </div>

          <!-- Back Phone: Offline Field PWA -->
          <div class="phone-frame phone-frame--back" aria-hidden="true">
            <div class="phone-status">
              <span>9:41</span>
              <span class="phone-status__icons">
                <af-icon name="wifi" size="xs" />
                <af-icon name="battery" size="xs" />
              </span>
            </div>

            <div class="phone-appbar">
              <strong>Field PWA</strong>
              <span class="phone-offline-chip">Offline ready</span>
            </div>

            <div class="phone-body">
              <div class="phone-cards-row">
                <div class="phone-mini-tile phone-mini-tile--a">
                  <af-icon name="bluetooth" size="sm" />
                  <strong>BLE Sensor</strong>
                  <span>Connected</span>
                </div>
                <div class="phone-mini-tile phone-mini-tile--b">
                  <af-icon name="download" size="sm" />
                  <strong>App Shell</strong>
                  <span>Cached v2.7</span>
                </div>
              </div>

              <div class="phone-list-head">Today&rsquo;s sessions</div>
              <div class="phone-session-banner phone-session-banner--a">
                <strong>Pitch Telemetry</strong>
                <span>Synced &middot; 14 athletes</span>
              </div>
              <div class="phone-session-banner phone-session-banner--b">
                <strong>Recovery Check</strong>
                <span>Offline queue &middot; 3 pending</span>
              </div>
            </div>

            <nav class="phone-tabbar">
              <span class="is-active"><af-icon name="home" size="xs" /><em>Console</em></span>
              <span><af-icon name="search" size="xs" /><em>Devices</em></span>
              <span><af-icon name="settings" size="xs" /><em>Sync</em></span>
            </nav>
          </div>
        </div>
      </div>

      <!-- PART B: Interactive Code Window + Live Phone Component Playground (Image 2) -->
      <div class="pwa-playground">
        <div class="pwa-editor">
          <header class="pwa-editor__bar">
            <div class="pwa-editor__dots" aria-hidden="true">
              <span></span><span></span><span></span>
            </div>

            <div class="pwa-editor__tabs" role="tablist" aria-label="Mobile component examples">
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
              [frameless]="true"
            />
          </div>
        </div>

        <div class="pwa-live-device">
          <div class="pwa-live-device__controls">
            <div class="pwa-live-device__seg" role="group" aria-label="Live phone OS">
              <button type="button" [class.is-active]="devicePlatform() === 'ios'" (click)="devicePlatform.set('ios')">iOS</button>
              <button type="button" [class.is-active]="devicePlatform() !== 'ios'" (click)="devicePlatform.set('android')">Android</button>
            </div>
            <button
              type="button"
              class="pwa-live-device__theme"
              (click)="phoneDark.set(!phoneDark())"
              [attr.aria-label]="phoneDark() ? 'Switch preview to light' : 'Switch preview to dark'"
            >
              {{ phoneDark() ? 'Dark' : 'Light' }}
            </button>
          </div>

          <div
            class="phone-frame phone-frame--playground"
            [attr.data-platform]="devicePlatform()"
            [class.is-dark]="phoneDark()"
          >
            <div class="phone-status">
              <span>9:41</span>
              <span class="phone-status__notch" aria-hidden="true"></span>
              <span class="phone-status__icons" aria-hidden="true">
                <af-icon name="wifi" size="xs" />
                <af-icon name="battery" size="xs" />
              </span>
            </div>

            <div class="phone-appbar phone-appbar--center">
              <strong>
                {{
                  playgroundTab() === 'sheet'
                    ? 'Action Sheet'
                    : playgroundTab() === 'calendar'
                      ? 'Calendar'
                      : playgroundTab() === 'dialog'
                        ? 'Dialog'
                        : 'Offline Sync'
                }}
              </strong>
            </div>

            <div class="phone-play-body">
              @if (playgroundTab() === 'sheet') {
                <button type="button" class="phone-cta" (click)="sheetOpen.set(true)">
                  Show Action Sheet
                </button>
                <p class="phone-hint">
                  Tap above to test the adaptive mobile sheet ({{ devicePlatform() === 'ios' ? 'iOS' : 'Material' }} style).
                </p>

                @if (sheetOpen()) {
                  <div class="phone-backdrop" (click)="sheetOpen.set(false)">
                    <div class="phone-sheet" (click)="$event.stopPropagation()">
                      <div class="phone-sheet__group">
                        <span class="phone-sheet__title">Workspace Actions</span>
                        <button type="button" class="phone-sheet__item is-danger" (click)="sheetOpen.set(false)">Delete Draft</button>
                        <button type="button" class="phone-sheet__item" (click)="sheetOpen.set(false)">Share PWA Link</button>
                        <button type="button" class="phone-sheet__item" (click)="sheetOpen.set(false)">Export JSON</button>
                      </div>
                      <button type="button" class="phone-sheet__cancel" (click)="sheetOpen.set(false)">Cancel</button>
                    </div>
                  </div>
                }
              } @else if (playgroundTab() === 'calendar') {
                <div class="phone-cal">
                  <div class="phone-cal__head">
                    <strong>August 2026</strong>
                    <span>Selected: Aug {{ selectedDay() }}</span>
                  </div>
                  <div class="phone-cal__grid">
                    @for (d of calendarDays; track d.day) {
                      <button
                        type="button"
                        class="phone-cal__day"
                        [class.is-selected]="selectedDay() === d.day"
                        (click)="selectedDay.set(d.day)"
                      >
                        {{ d.day }}
                      </button>
                    }
                  </div>
                </div>
              } @else if (playgroundTab() === 'dialog') {
                <button type="button" class="phone-cta" (click)="dialogOpen.set(true)">
                  Publish PWA Build
                </button>
                <p class="phone-hint">Non-disruptive service worker prompt adapting to iOS and Material dialogs.</p>

                @if (dialogOpen()) {
                  <div class="phone-backdrop phone-backdrop--center" (click)="dialogOpen.set(false)">
                    <div class="phone-dialog" (click)="$event.stopPropagation()">
                      <strong>Update Service Worker?</strong>
                      <p>Clients will receive v2.7.0 on their next safe reload.</p>
                      <div class="phone-dialog__actions">
                        <button type="button" (click)="dialogOpen.set(false)">Later</button>
                        <button type="button" class="is-primary" (click)="dialogOpen.set(false)">Reload</button>
                      </div>
                    </div>
                  </div>
                }
              } @else {
                <div class="phone-sync">
                  <div class="phone-sync__row">
                    <span>App shell cache</span>
                    <strong>{{ syncProgress() }}%</strong>
                  </div>
                  <div class="phone-sync__track">
                    <span class="phone-sync__fill" [style.width.%]="syncProgress()"></span>
                  </div>
                  <button type="button" class="phone-cta" (click)="runSync()">
                    {{ syncProgress() === 100 ? 'Shell Cached ✓' : 'Sync Offline Shell' }}
                  </button>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom 3-column PWA Pillars (Image 2) -->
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
  protected readonly devicePlatform = signal<DevicePlatform>('android');
  protected readonly phoneDark = signal(false);
  protected readonly phoneTab = signal<PhoneTab>('returns');
  protected readonly activeRange = signal<RangeKey>('6M');
  protected readonly ranges = RANGES;
  protected readonly tickers = TICKER_ITEMS;

  protected readonly playgroundTabs = PLAYGROUND_TABS;
  protected readonly playgroundTab = signal<PlaygroundTab>('sheet');
  protected readonly sheetOpen = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly selectedDay = signal(12);
  protected readonly syncProgress = signal(72);
  protected readonly calendarDays = CALENDAR_DAYS;
  protected readonly pillars = PWA_PILLARS;

  protected readonly activeSeries = computed(() => RANGE_SERIES[this.activeRange()]);
  protected readonly activeSnippet = computed(() => PLAYGROUND_SNIPPETS[this.playgroundTab()]);

  protected selectPlaygroundTab(tab: PlaygroundTab): void {
    this.playgroundTab.set(tab);
    this.sheetOpen.set(false);
    this.dialogOpen.set(false);
  }

  protected runSync(): void {
    this.syncProgress.set(this.syncProgress() === 100 ? 40 : 100);
  }
}
