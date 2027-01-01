import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AfButton, AfPopover, AfPopoverContentDirective, AfPopoverTriggerDirective } from '@argfit-ui/adaptive';
import { ARGFIT_THEMES, AfThemeService } from '@argfit-ui/core';
import { AfIconComponent } from '@argfit-ui/primitives';

const preferenceKey = 'argfit-ui.portal.theme';
const options = [
  { label: 'Dark', theme: ARGFIT_THEMES.dark },
  { label: 'Light', theme: ARGFIT_THEMES.light },
  { label: 'Graphite', theme: ARGFIT_THEMES.graphite },
];

export function portalTheme() {
  try {
    const saved = localStorage.getItem(preferenceKey);
    return options.find(option => option.theme.name === saved)?.theme ?? ARGFIT_THEMES.dark;
  } catch {
    return ARGFIT_THEMES.dark;
  }
}

@Component({
  selector: 'app-theme-picker',
  imports: [AfButton, AfIconComponent, AfPopover, AfPopoverTriggerDirective, AfPopoverContentDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <af-popover title="Theme" placement="bottom-end" variant="actions" closeLabel="Close theme menu"
      [open]="open()" (openChange)="open.set($event)">
      <ng-template afPopoverTrigger>
        <span class="picker" [title]="'Theme: ' + current().label">
          <span class="swatch" aria-hidden="true"></span>
          <span class="sr-only">Theme: </span><span class="name">{{ current().label }}</span>
          <af-icon name="chevron-down" size="xs" decorative />
        </span>
      </ng-template>
      <ng-template afPopoverContent>
        <div class="choices">
          @for (option of options; track option.theme.name) {
            <div class="option" [class.selected]="option === current()">
              <af-button variant="ghost" fullWidth
                [ariaLabel]="option.label + (option === current() ? ', selected' : '')"
                (pressed)="choose(option)">{{ option.label }}</af-button>
              <span class="swatch" aria-hidden="true"
                [style.--sample-base]="option.theme.tokens['--af-bg-main']"
                [style.--sample-raised]="option.theme.tokens['--af-surface-3']"></span>
              @if (option === current()) { <af-icon name="check" size="sm" decorative /> }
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
  protected readonly options = options;
  protected readonly open = signal(false);
  protected readonly current = computed(() =>
    options.find(option => option.theme.name === this.service.currentThemeName()) ?? options[0]!,
  );

  protected choose(option: typeof options[number]): void {
    this.service.applyTheme(option.theme);
    this.open.set(false);
    try {
      localStorage.setItem(preferenceKey, option.theme.name);
    } catch {
      // The theme still works when the browser blocks local storage.
    }
  }
}
