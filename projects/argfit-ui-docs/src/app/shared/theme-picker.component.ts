import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AfButton, AfCard, AfPopover, AfPopoverContentDirective, AfPopoverTriggerDirective, AfSegmentedControl } from '@argfit-ui/adaptive';
import {
  ARGFIT_LAYOUT_OPTIONS, ARGFIT_THEMES, ARGFIT_TYPOGRAPHIES, AfThemeService, resolveThemeLayout,
  type AfThemeLayout, type AfTypographyPreset,
} from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

const preferenceKey = 'argfit-ui.portal.theme';
const typographyKey = 'argfit-ui.portal.typography';
const layoutKey = 'argfit-ui.portal.layout';
const options = [
  { label: 'Dark', theme: ARGFIT_THEMES.dark },
  { label: 'Light', theme: ARGFIT_THEMES.light },
  { label: 'Graphite', theme: ARGFIT_THEMES.graphite },
];

function preference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function portalTheme() {
  const saved = preference(preferenceKey);
  return options.find(option => option.theme.name === saved)?.theme ?? ARGFIT_THEMES.dark;
}

export function portalTypography(): AfTypographyPreset {
  const saved = preference(typographyKey);
  return ARGFIT_TYPOGRAPHIES.find(option => option.id === saved)?.id ?? 'original';
}

export function portalLayout(): AfThemeLayout {
  try {
    return resolveThemeLayout(JSON.parse(preference(layoutKey) ?? '{}'));
  } catch {
    return resolveThemeLayout();
  }
}

@Component({
  selector: 'app-theme-picker',
  imports: [AfButton, AfCard, AfIconComponent, AfPopover, AfPopoverTriggerDirective, AfPopoverContentDirective, AfSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <af-popover title="Appearance" placement="bottom-end" closeLabel="Close appearance menu"
      [open]="open()" (openChange)="open.set($event)">
      <ng-template afPopoverTrigger>
        <span class="picker" [title]="'Appearance · ' + current().label + ' · ' + currentFont().label + ' · Layout'">
          <span class="swatch" aria-hidden="true"></span>
          <span class="sr-only">Theme: </span><span class="name">{{ current().label }}</span>
          <span class="type-mark" aria-hidden="true">Aa</span>
          <span class="sr-only"> Typography: {{ currentFont().label }} · Layout</span>
          <af-icon name="chevron-down" size="xs" decorative />
        </span>
      </ng-template>
      <ng-template afPopoverContent>
        <div class="choices">
          <af-segmented-control size="sm" ariaLabel="Appearance settings" [options]="sections"
            [value]="section()" (valueChange)="section.set($event)" />
          @if (section() === 'layout') {
            <div class="layout">
              @for (setting of settings; track setting.key) {
                <af-segmented-control size="sm" [label]="setting.label" [options]="layoutOptions[setting.key]"
                  [value]="layout()[setting.key]" (valueChange)="chooseLayout(setting.key, $event)" />
              }
              <af-card density="compact" class="sample">
                <div class="session">
                  <af-icon name="calendar" size="md" decorative />
                  <div><strong>Team training</strong><small>09:30 – 11:00</small></div>
                </div>
              </af-card>
              <af-button size="sm" variant="ghost" fullWidth (pressed)="resetLayout()">Reset layout</af-button>
            </div>
          } @else {
            <span class="caption">Theme</span>
            <div class="palettes" role="group" aria-label="Theme">
              @for (option of options; track option.theme.name) {
                <div class="option" [class.selected]="option === current()">
                  <af-button variant="ghost" fullWidth
                    [ariaLabel]="option.label + (option === current() ? ', selected' : '')"
                    (pressed)="choose(option)" />
                  <span class="palette" aria-hidden="true">
                    <span class="swatch"
                      [style.--sample-base]="option.theme.tokens['--af-bg-main']"
                      [style.--sample-raised]="option.theme.tokens['--af-surface-3']"></span>
                    {{ option.label }}
                  </span>
                </div>
              }
            </div>
            <span class="caption">Typography</span>
            <div class="fonts" role="group" aria-label="Typography">
              @for (font of fonts; track font.id) {
                <div class="option" [class.selected]="font === currentFont()">
                  <af-button variant="ghost" fullWidth
                    [ariaLabel]="font.label + ', ' + font.display + ', ' + font.body + ', ' + font.mono + (font === currentFont() ? ', selected' : '')"
                    (pressed)="chooseFont(font.id)" />
                  <span class="specimen" aria-hidden="true" [style.font-family]="font.body">
                    <span class="letters" [style.font-family]="font.display">Aa</span>
                    <span>
                      <strong>{{ font.label }}</strong>
                      <small>{{ font.display }} · {{ font.body }}</small>
                    </span>
                    @if (font === currentFont()) { <af-icon name="check" size="sm" decorative /> }
                  </span>
                </div>
              }
            </div>
          }
        </div>
      </ng-template>
    </af-popover>
  `,
  styleUrl: './theme-picker.component.scss',
})
export class ThemePickerComponent {
  private readonly service = inject(AfThemeService);
  protected readonly section = signal('style');
  protected readonly sections = [
    { value: 'style', label: 'Color & type' },
    { value: 'layout', label: 'Layout' },
  ];
  protected readonly settings = [
    { key: 'spacing', label: 'Spacing' },
    { key: 'radius', label: 'Corners' },
    { key: 'borders', label: 'Border contrast' },
  ] as const;
  protected readonly layoutOptions = ARGFIT_LAYOUT_OPTIONS;
  protected readonly layout = this.service.currentLayout;
  protected readonly options = options;
  protected readonly fonts = ARGFIT_TYPOGRAPHIES;
  protected readonly currentFont = computed(() =>
    this.fonts.find(font => font.id === this.service.currentTypography()) ?? this.fonts[0],
  );
  protected readonly open = signal(false);
  protected readonly current = computed(() =>
    options.find(option => option.theme.name === this.service.currentThemeName()) ?? options[0]!,
  );

  protected choose(option: typeof options[number]): void {
    this.service.applyTheme(option.theme);
    this.open.set(false);
    this.save(preferenceKey, option.theme.name);
  }

  protected chooseFont(preset: AfTypographyPreset): void {
    this.service.applyTypography(preset);
    this.open.set(false);
    this.save(typographyKey, preset);
  }

  protected chooseLayout(key: keyof AfThemeLayout, value: string): void {
    this.service.applyLayout(resolveThemeLayout({ ...this.layout(), [key]: value }));
    this.save(layoutKey, JSON.stringify(this.layout()));
  }

  protected resetLayout(): void {
    this.service.applyLayout(resolveThemeLayout());
    this.save(layoutKey, JSON.stringify(this.layout()));
  }

  private save(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The current appearance still works without persistent storage.
    }
  }
}
