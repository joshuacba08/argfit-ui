import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import { AfIconComponent } from '@argfit-ui/primitives';

import { DocsCodeBlockComponent } from '../../shared/code-block.component';

interface ThemePreset {
  readonly id: 'sky' | 'indigo' | 'emerald' | 'violet';
  readonly name: string;
  readonly themeKey: string;
  readonly primary: string;
  readonly primaryHover: string;
  readonly primaryContrast: string;
  readonly radius: string;
  readonly padding: string;
  readonly fontSize: string;
  readonly shadow: string;
}

const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'sky',
    name: 'ArgFit Sky',
    themeKey: 'argfit-sky',
    primary: '#2599D5',
    primaryHover: '#38BDF8',
    primaryContrast: '#07131E',
    radius: '0.5rem',
    padding: '1.25rem',
    fontSize: '14px',
    shadow: '0 1px 2px rgba(0, 0, 0, 0.16)',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    themeKey: 'argfit-indigo',
    primary: '#6366F1',
    primaryHover: '#818CF8',
    primaryContrast: '#FFFFFF',
    radius: '0.625rem',
    padding: '1.35rem',
    fontSize: '14px',
    shadow: '0 2px 6px rgba(99, 102, 241, 0.24)',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    themeKey: 'argfit-emerald',
    primary: '#10B981',
    primaryHover: '#34D399',
    primaryContrast: '#052E1E',
    radius: '0.375rem',
    padding: '1.15rem',
    fontSize: '13px',
    shadow: '0 1px 2px rgba(0, 0, 0, 0.14)',
  },
  {
    id: 'violet',
    name: 'Violet',
    themeKey: 'argfit-violet',
    primary: '#8B5CF6',
    primaryHover: '#A78BFA',
    primaryContrast: '#FFFFFF',
    radius: '0.875rem',
    padding: '1.45rem',
    fontSize: '15px',
    shadow: '0 4px 12px rgba(139, 92, 246, 0.25)',
  },
];

@Component({
  selector: 'app-landing-theming-showcase',
  imports: [AfIconComponent, DocsCodeBlockComponent],
  styleUrl: './landing-theming-showcase.component.scss',
  template: `
    <div
      class="theming-split"
      [style.--demo-primary]="preset().primary"
      [style.--demo-primary-hover]="preset().primaryHover"
      [style.--demo-primary-contrast]="preset().primaryContrast"
      [style.--demo-radius]="preset().radius"
      [style.--demo-padding]="preset().padding"
      [style.--demo-font-size]="preset().fontSize"
    >
      <!-- Left column: editorial copy + live Figma-style annotated card + preset dock -->
      <div class="theming-left">
        <span class="theming-eyebrow">Theming</span>
        <h2 id="portal-theming-heading">Your Design System</h2>
        <p class="theming-lead">
          Powered by ArgFit&rsquo;s multi-layered <code>--af-*</code> design token architecture. Customize brand colors,
          spacing, radius, and typography with a single preset or override per surface.
        </p>

        <div class="theming-stage">
          <div class="theming-stage__glow" aria-hidden="true"></div>

          <!-- Top callout bar -->
          <div class="theming-callouts theming-callouts--top">
            <span class="token-pill token-pill--radius">
              <span class="token-pill__dot" aria-hidden="true"></span>
              radius: {{ preset().radius }}
            </span>
            <span class="token-pill token-pill--primary">
              <span class="token-pill__swatch" [style.background]="preset().primary" aria-hidden="true"></span>
              primary: {{ preset().primary }}
            </span>
          </div>

          <!-- Annotated live component card -->
          <div class="theming-card">
            <!-- Radius corner indicators -->
            <span class="marker-corner marker-corner--tl" aria-hidden="true"></span>
            <span class="marker-corner marker-corner--br" aria-hidden="true"></span>

            <!-- I-beam padding calipers -->
            <span class="caliper caliper--top" aria-hidden="true"></span>
            <span class="caliper caliper--right" aria-hidden="true"></span>
            <span class="caliper caliper--bottom" aria-hidden="true"></span>

            <div class="theming-card__head">
              <div>
                <h3>Edit Profile</h3>
                <p>Update your account details.</p>
              </div>
              <span class="theming-card__avatar" aria-hidden="true">
                <af-icon name="user" size="xs" />
              </span>
            </div>

            <div class="theming-card__fields">
              <label class="theming-field">
                <span>Name</span>
                <div class="theming-input-wrap">
                  <input type="text" [value]="profileName()" (input)="onNameInput($event)" />
                  <span class="marker-corner marker-corner--input" aria-hidden="true"></span>
                </div>
              </label>

              <label class="theming-field">
                <span>Email</span>
                <div class="theming-input-wrap theming-input-wrap--font">
                  <input type="email" [value]="profileEmail()" (input)="onEmailInput($event)" />
                  <span class="marker-baseline" aria-hidden="true"></span>
                </div>
              </label>
            </div>

            <div class="theming-card__actions">
              <button type="button" class="theming-btn theming-btn--primary" (click)="saveProfile()">
                {{ savedState() ? 'Saved ✓' : 'Save Changes' }}
              </button>
              <button type="button" class="theming-btn theming-btn--ghost" (click)="resetProfile()">
                <span class="theming-btn__text">Cancel</span>
              </button>
            </div>
          </div>

          <!-- Bottom callout bar -->
          <div class="theming-callouts theming-callouts--bottom">
            <span class="token-pill token-pill--padding">
              <span class="token-pill__dot" aria-hidden="true"></span>
              padding: {{ preset().padding }}
            </span>
            <span class="token-pill token-pill--font">
              <span class="token-pill__dot" aria-hidden="true"></span>
              fontSize: {{ preset().fontSize }}
            </span>
          </div>
        </div>

        <!-- Unified preset switcher dock -->
        <div class="theming-presets" role="radiogroup" aria-label="Theme presets">
          @for (item of presets; track item.id) {
            <button
              type="button"
              role="radio"
              class="theming-preset-btn"
              [attr.aria-checked]="activePresetId() === item.id"
              [class.is-active]="activePresetId() === item.id"
              (click)="activePresetId.set(item.id)"
            >
              <span class="theming-preset-btn__dot" [style.background]="item.primary" aria-hidden="true"></span>
              <span>{{ item.name }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Right column: live synchronized TypeScript code window -->
      <div class="theming-code">
        <docs-code-block
          [code]="presetCode()"
          language="typescript"
          filename="src/app/theme.config.ts"
          [showLineNumbers]="true"
        />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingThemingShowcaseComponent {
  protected readonly presets = THEME_PRESETS;
  protected readonly activePresetId = signal<ThemePreset['id']>('sky');
  protected readonly profileName = signal('John Doe');
  protected readonly profileEmail = signal('john@example.com');
  protected readonly savedState = signal(false);

  protected readonly preset = computed(
    () => THEME_PRESETS.find((item) => item.id === this.activePresetId()) ?? THEME_PRESETS[0],
  );

  protected readonly presetCode = computed(() => {
    const p = this.preset();
    return [
      'import {',
      '  ARGFIT_DARK_THEME,',
      '  provideArgfitUi,',
      '  type AfThemeDefinition,',
      "} from '@argfit-ui/core';",
      '',
      'export const CustomTheme: AfThemeDefinition = {',
      '  ...ARGFIT_DARK_THEME,',
      `  name: '${p.themeKey}',`,
      '  tokens: {',
      '    ...ARGFIT_DARK_THEME.tokens,',
      `    '--af-primary': '${p.primary}',`,
      `    '--af-primary-hover': '${p.primaryHover}',`,
      `    '--af-border-focus': '${p.primary}',`,
      `    '--af-radius-md': '${p.radius}',`,
      `    '--af-space-5': '${p.padding}',`,
      `    '--af-text-sm': '${p.fontSize}',`,
      `    '--af-shadow-xs': '${p.shadow}',`,
      '  },',
      '};',
      '',
      'export const appConfig = {',
      '  providers: [',
      "    provideArgfitUi({ theme: CustomTheme, platform: 'auto' }),",
      '  ],',
      '};',
    ].join('\n');
  });

  protected onNameInput(event: Event): void {
    this.profileName.set((event.target as HTMLInputElement).value);
    this.savedState.set(false);
  }

  protected onEmailInput(event: Event): void {
    this.profileEmail.set((event.target as HTMLInputElement).value);
    this.savedState.set(false);
  }

  protected saveProfile(): void {
    this.savedState.set(true);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.savedState.set(false), 1600);
    }
  }

  protected resetProfile(): void {
    this.profileName.set('John Doe');
    this.profileEmail.set('john@example.com');
    this.savedState.set(false);
  }
}
