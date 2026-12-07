import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { AfIconName } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

import { PRODUCTIVE_COMPONENT_DOCS } from '../docs-data';
import { DocsCodeBlockComponent } from '../shared/code-block.component';

type PackageManager = 'pnpm' | 'npm' | 'yarn';
type AssetFileTab = 'angular' | 'manifest';

interface PwaRequirement {
  readonly label: string;
  readonly value: string;
}

interface DevicePostureRule {
  readonly icon: AfIconName;
  readonly title: string;
  readonly body: string;
}

const REQUIREMENTS: readonly PwaRequirement[] = [
  { label: 'Runtime', value: 'Angular standalone' },
  { label: 'UI layer', value: 'ArgFit adaptive' },
  { label: 'Install', value: 'Manifest + SW' },
  { label: 'Offline', value: 'App shell cache' },
  { label: 'Devices', value: 'Secure origin APIs' },
  { label: 'Targets', value: 'Desktop, tablet, mobile' },
];

const APP_CONFIG_EXAMPLE = [
  "import { isDevMode, type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';",
  "import { provideRouter } from '@angular/router';",
  "import { provideServiceWorker } from '@angular/service-worker';",
  "import { provideIonicAngular } from '@ionic/angular/standalone';",
  "import { providePrimeNG } from 'primeng/config';",
  "import { ARGFIT_DARK_THEME, provideArgfitUi } from '@argfit-ui/core';",
  '',
  "import { routes } from './app.routes';",
  '',
  'export const appConfig: ApplicationConfig = {',
  '  providers: [',
  '    provideBrowserGlobalErrorListeners(),',
  '    provideRouter(routes),',
  "    provideArgfitUi({ theme: ARGFIT_DARK_THEME, platform: 'auto' }),",
  '    provideIonicAngular(),',
  '    providePrimeNG(),',
  "    provideServiceWorker('ngsw-worker.js', {",
  '      enabled: !isDevMode(),',
  "      registrationStrategy: 'registerWhenStable:30000',",
  '    }),',
  '  ],',
  '};',
].join('\n');

const ANGULAR_CONFIG_EXAMPLE = [
  '{',
  '  "configurations": {',
  '    "production": {',
  '      "serviceWorker": "projects/my-pwa/ngsw-config.json",',
  '      "budgets": []',
  '    }',
  '  }',
  '}',
].join('\n');

const MANIFEST_EXAMPLE = [
  '{',
  '  "name": "ArgFit Field Console",',
  '  "short_name": "ArgFit",',
  '  "start_url": "/",',
  '  "scope": "/",',
  '  "display": "standalone",',
  '  "background_color": "#0A1628",',
  '  "theme_color": "#2599D5",',
  '  "icons": [',
  '    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },',
  '    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }',
  '  ]',
  '}',
].join('\n');

const SHELL_EXAMPLE = [
  "import { AfButton, AfMetricCard, AfPageShell } from '@argfit-ui/adaptive';",
  '',
  '<af-page-shell',
  '  title="ArgFit PWA"',
  '  subtitle="Installable app shell with device capability detection"',
  '  [navItems]="navItems"',
  '  userInitials="AF"',
  '>',
  '  <af-metric-card label="PWA" value="Installable" icon="download" tone="primary" />',
  '  <af-metric-card label="Network" value="Online" icon="monitor" tone="success" />',
  '  <af-button (pressed)="connectDevice()">Connect BLE</af-button>',
  '</af-page-shell>',
].join('\n');

const DEVICE_CAPABILITY_EXAMPLE = [
  'type BluetoothNavigator = Navigator & {',
  '  bluetooth?: {',
  '    requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;',
  '  };',
  '};',
  '',
  'async function requestBatteryService(): Promise<BluetoothDevice> {',
  '  const nav = navigator as BluetoothNavigator;',
  '',
  '  if (!window.isSecureContext || !nav.bluetooth?.requestDevice) {',
  "    throw new Error('Web Bluetooth requires HTTPS or localhost support.');",
  '  }',
  '',
  '  return nav.bluetooth.requestDevice({',
  "    filters: [{ services: ['battery_service'] }],",
  "    optionalServices: ['device_information'],",
  '  });',
  '}',
].join('\n');

const VALIDATION_COMMANDS = [
  'pnpm start:pwa',
  'pnpm build:pwa',
  'pnpm pwa:smoke',
].join('\n');

const DEVICE_POSTURE_RULES: readonly DevicePostureRule[] = [
  {
    icon: 'bluetooth',
    title: 'Treat Web Bluetooth as progressive',
    body: 'Surface available, unavailable and permission-dismissed states directly in the UI instead of throwing unhandled errors.',
  },
  {
    icon: 'download',
    title: 'Keep install prompts passive',
    body: 'Install prompts are browser-controlled. Expose status cleanly and let users install from browser chrome when beforeinstallprompt is absent.',
  },
  {
    icon: 'refresh-cw',
    title: 'Never force-reload active sessions',
    body: 'Announce pending service worker updates via toast or banner so users decide when to reload without interrupting a device session.',
  },
  {
    icon: 'wifi-off',
    title: 'Degrade gracefully offline',
    body: 'Keep the cached app shell readable offline and disable or queue device commands that require an active connection.',
  },
];

const NEXT_STEPS: ReadonlyArray<{
  readonly icon: AfIconName;
  readonly title: string;
  readonly body: string;
  readonly route: string;
}> = [
  {
    icon: 'grid-2x2',
    title: 'AfPageShell docs',
    body: 'Inspect the adaptive shell API, sidebar collapse, mobile bottom nav and live previews.',
    route: '/components/page-shell',
  },
  {
    icon: 'layout-dashboard',
    title: 'Guides & theming',
    body: 'Review token theming, WCAG AA accessibility rules and adaptive renderer boundaries.',
    route: '/guides',
  },
  {
    icon: 'circle-check',
    title: 'Release gate',
    body: 'Verify quality gates, bundle budgets and smoke checks before shipping to production.',
    route: '/release',
  },
];

const PWA_TOC = [
  { id: 'profile', label: 'PWA profile' },
  { id: 'step-install', label: '1. Install packages' },
  { id: 'step-bootstrap', label: '2. Bootstrap SW' },
  { id: 'step-assets', label: '3. Manifest & cache' },
  { id: 'step-shell', label: '4. Installable shell' },
  { id: 'step-devices', label: '5. Device APIs' },
  { id: 'device-posture', label: 'Device posture' },
  { id: 'reference-starter', label: 'Reference starter' },
] as const;

@Component({
  selector: 'app-docs-pwa-page',
  imports: [RouterLink, AfIconComponent, DocsCodeBlockComponent],
  host: {
    class: 'docs-page',
  },
  styleUrl: './docs-pwa.page.scss',
  template: `
    <div class="docs-pwa-layout">
      <div class="docs-pwa-content">
        <nav class="docs-pwa-breadcrumb" aria-label="Breadcrumb">
          <span>Documentation</span>
          <span class="docs-pwa-breadcrumb__sep" aria-hidden="true">&rsaquo;</span>
          <span>PWA</span>
        </nav>

        <header class="docs-pwa-header">
          <div class="docs-pwa-header__title-row">
            <h1>PWA applications</h1>
            <span class="docs-pwa-pill">Installable &middot; Offline-ready</span>
          </div>
          <p class="docs-pwa-header__lead">
            Build installable Angular applications with ArgFit UI that adapt across desktop, tablet and mobile,
            cache the app shell offline and expose browser-safe device connection flows.
          </p>
          <div class="docs-pwa-actions">
            <a routerLink="/quickstart" class="docs-pwa-btn docs-pwa-btn--primary">
              ArgFit quickstart <af-icon name="arrow-right" size="xs" />
            </a>
            <a routerLink="/components/page-shell" class="docs-pwa-btn">Page shell API</a>
            <a routerLink="/guides" class="docs-pwa-btn docs-pwa-btn--ghost">Guides &amp; theming</a>
          </div>
        </header>

        <section id="profile" class="docs-pwa-section" aria-labelledby="pwa-profile-heading">
          <h2 id="pwa-profile-heading">PWA profile</h2>
          <dl class="docs-pwa-reqs">
            @for (req of requirements; track req.label) {
              <div class="docs-pwa-req">
                <dt>{{ req.label }}</dt>
                <dd>{{ req.value }}</dd>
              </div>
            }
          </dl>
        </section>

        <div class="docs-pwa-timeline" aria-label="PWA implementation steps">
          <section id="step-install" class="docs-pwa-step">
            <span class="docs-pwa-step__num" aria-hidden="true">1</span>
            <div class="docs-pwa-step__body">
              <div class="docs-pwa-step__head">
                <h2>Install ArgFit UI and the Angular service worker</h2>
                <div class="docs-pwa-tabs" role="group" aria-label="Package manager">
                  <button type="button" [class.is-active]="packageManager() === 'pnpm'" (click)="packageManager.set('pnpm')">pnpm</button>
                  <button type="button" [class.is-active]="packageManager() === 'npm'" (click)="packageManager.set('npm')">npm</button>
                  <button type="button" [class.is-active]="packageManager() === 'yarn'" (click)="packageManager.set('yarn')">yarn</button>
                </div>
              </div>
              <p>
                Keep ArgFit packages aligned and add <code>@angular/service-worker</code> at the application boundary so
                production builds can cache the app shell.
              </p>
              <ul class="docs-pwa-bullets">
                <li>Import screen components from <code>@argfit-ui/adaptive</code>.</li>
                <li>Keep renderer packages installed as peer dependencies, never imported directly in feature views.</li>
              </ul>
              <docs-code-block
                [code]="installCommands()"
                language="bash"
                filename="terminal"
              />
            </div>
          </section>

          <section id="step-bootstrap" class="docs-pwa-step">
            <span class="docs-pwa-step__num" aria-hidden="true">2</span>
            <div class="docs-pwa-step__body">
              <h2>Bootstrap the ArgFit runtime and service worker</h2>
              <p>
                Your application config owns routing, the ArgFit theme/platform runtime and production service worker
                registration. Register the worker only outside development mode and mount <code>&lt;af-toast-viewport /&gt;</code> once at shell level for global update feedback.
              </p>
              <docs-code-block
                [code]="appConfigExample"
                language="typescript"
                filename="src/app/app.config.ts"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-assets" class="docs-pwa-step">
            <span class="docs-pwa-step__num" aria-hidden="true">3</span>
            <div class="docs-pwa-step__body">
              <div class="docs-pwa-step__head">
                <h2>Wire production PWA assets</h2>
                <div class="docs-pwa-tabs" role="tablist" aria-label="PWA config file">
                  <button
                    type="button"
                    role="tab"
                    [attr.aria-selected]="assetTab() === 'angular'"
                    [class.is-active]="assetTab() === 'angular'"
                    (click)="assetTab.set('angular')"
                  >angular.json</button>
                  <button
                    type="button"
                    role="tab"
                    [attr.aria-selected]="assetTab() === 'manifest'"
                    [class.is-active]="assetTab() === 'manifest'"
                    (click)="assetTab.set('manifest')"
                  >manifest.webmanifest</button>
                </div>
              </div>
              <p>
                Point your production build at <code>ngsw-config.json</code> and ship real bitmap maskable icons in
                <code>manifest.webmanifest</code> so mobile and desktop install prompts render cleanly.
              </p>
              <docs-code-block
                [code]="activeAssetCode()"
                language="json"
                [filename]="activeAssetFilename()"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-shell" class="docs-pwa-step">
            <span class="docs-pwa-step__num" aria-hidden="true">4</span>
            <div class="docs-pwa-step__body">
              <h2>Build an adaptive installable shell</h2>
              <p>
                Make the first screen an operational surface: surface installability, online/offline connectivity, pending
                updates and device capabilities using <code>AfPageShell</code>, metric cards and badges.
              </p>
              <docs-code-block
                [code]="shellExample"
                language="html"
                filename="src/app/app.html"
                [showLineNumbers]="true"
              />
            </div>
          </section>

          <section id="step-devices" class="docs-pwa-step">
            <span class="docs-pwa-step__num" aria-hidden="true">5</span>
            <div class="docs-pwa-step__body">
              <h2>Request devices behind explicit user actions</h2>
              <p>
                Browser device APIs such as Web Bluetooth require a secure origin (HTTPS or <code>localhost</code>) and
                an explicit user gesture. Keep transport details isolated inside an application service so native bridges
                like Capacitor BLE can plug in behind the same interface.
              </p>
              <docs-code-block
                [code]="deviceCapabilityExample"
                language="typescript"
                filename="src/app/device-transport.ts"
                [showLineNumbers]="true"
              />
            </div>
          </section>
        </div>

        <section id="device-posture" class="docs-pwa-section" aria-labelledby="pwa-posture-heading">
          <div class="docs-pwa-section__head">
            <div>
              <h2 id="pwa-posture-heading">Device posture</h2>
              <p class="docs-pwa-section__lead">
                Connection flows stay app-owned and capability-aware across secure origins.
              </p>
            </div>
            <span class="docs-pwa-source">docs/pwa/device-capabilities.md</span>
          </div>

          <div class="docs-pwa-rules">
            @for (rule of devicePostureRules; track rule.title) {
              <article class="docs-pwa-rule">
                <div class="docs-pwa-rule__icon" aria-hidden="true">
                  <af-icon [name]="rule.icon" size="sm" />
                </div>
                <div class="docs-pwa-rule__body">
                  <h3>{{ rule.title }}</h3>
                  <p>{{ rule.body }}</p>
                </div>
              </article>
            }
          </div>
        </section>

        <section id="reference-starter" class="docs-pwa-section" aria-labelledby="pwa-starter-heading">
          <div class="docs-pwa-section__head">
            <div>
              <h2 id="pwa-starter-heading">Reference starter</h2>
              <p class="docs-pwa-section__lead">
                Run the workspace starter <code>argfit-ui-pwa-starter</code> as an operational reference for install,
                offline caching, service worker updates and Web Bluetooth capability detection.
              </p>
            </div>
            <span class="docs-pwa-tag">HU-044</span>
          </div>

          <docs-code-block
            [code]="validationCommands"
            language="bash"
            filename="terminal"
          />

          <div class="docs-pwa-note">
            <af-icon name="info" size="sm" />
            <span>
              <code>pnpm pwa:smoke</code> builds the production PWA bundle and verifies the service worker manifest,
              install metadata and offline shell contract.
            </span>
          </div>
        </section>

        <section class="docs-pwa-section" aria-labelledby="pwa-next-heading">
          <h2 id="pwa-next-heading">What to read next</h2>
          <div class="docs-pwa-next-grid">
            @for (item of nextSteps; track item.route) {
              <a [routerLink]="item.route" class="docs-pwa-next-card">
                <span class="docs-pwa-next-card__icon" aria-hidden="true">
                  <af-icon [name]="item.icon" size="sm" />
                </span>
                <div class="docs-pwa-next-card__body">
                  <h3>{{ item.title }}</h3>
                  <p>{{ item.body }}</p>
                </div>
                <af-icon class="docs-pwa-next-card__arrow" name="arrow-right" size="xs" />
              </a>
            }
          </div>
        </section>
      </div>

      <aside class="docs-pwa-rail" aria-label="On this page">
        <div class="docs-pwa-rail__inner">
          <div class="docs-pwa-rail__group">
            <span class="docs-pwa-rail__heading">Resources</span>
            <ul class="docs-pwa-rail__list">
              <li><a routerLink="/quickstart" class="docs-pwa-rail__item">Quickstart</a></li>
              <li><a routerLink="/components/page-shell" class="docs-pwa-rail__item">Page shell API</a></li>
              <li>
                <a routerLink="/components" class="docs-pwa-rail__item">
                  <span>Components</span>
                  <span class="docs-pwa-rail__badge">{{ componentCount }}</span>
                </a>
              </li>
              <li><a routerLink="/guides" class="docs-pwa-rail__item">Guides &amp; theming</a></li>
              <li><a routerLink="/release" class="docs-pwa-rail__item">Release gate</a></li>
            </ul>
          </div>

          <div class="docs-pwa-rail__group">
            <span class="docs-pwa-rail__heading">On this page</span>
            <ul class="docs-pwa-rail__list">
              @for (item of toc; track item.id) {
                <li>
                  <button
                    type="button"
                    class="docs-pwa-rail__item"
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
export class DocsPwaPageComponent {
  protected readonly componentCount = PRODUCTIVE_COMPONENT_DOCS.length;
  protected readonly requirements = REQUIREMENTS;
  protected readonly appConfigExample = APP_CONFIG_EXAMPLE;
  protected readonly shellExample = SHELL_EXAMPLE;
  protected readonly deviceCapabilityExample = DEVICE_CAPABILITY_EXAMPLE;
  protected readonly validationCommands = VALIDATION_COMMANDS;
  protected readonly devicePostureRules = DEVICE_POSTURE_RULES;
  protected readonly nextSteps = NEXT_STEPS;
  protected readonly toc = PWA_TOC;

  protected readonly packageManager = signal<PackageManager>('pnpm');
  protected readonly assetTab = signal<AssetFileTab>('angular');
  protected readonly activeSection = signal<string>('profile');

  protected readonly installCommands = computed(() => {
    const pm = this.packageManager();
    const prefix = pm === 'npm' ? 'npm install' : `${pm} add`;
    return [
      `${prefix} @argfit-ui/core @argfit-ui/primitives @argfit-ui/adaptive`,
      `${prefix} @argfit-ui/desktop @argfit-ui/mobile @angular/service-worker`,
    ].join('\n');
  });

  protected readonly activeAssetCode = computed(() =>
    this.assetTab() === 'angular' ? ANGULAR_CONFIG_EXAMPLE : MANIFEST_EXAMPLE,
  );

  protected readonly activeAssetFilename = computed(() =>
    this.assetTab() === 'angular' ? 'angular.json' : 'public/manifest.webmanifest',
  );

  protected scrollTo(id: string): void {
    this.activeSection.set(id);
    if (typeof document !== 'undefined') {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
