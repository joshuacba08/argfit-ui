import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  ViewEncapsulation,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  tablerActivity,
  tablerAlertCircle,
  tablerAlertTriangle,
  tablerArrowBackUp,
  tablerArrowDown,
  tablerArrowLeft,
  tablerArrowRight,
  tablerArrowUp,
  tablerArrowsMove,
  tablerBarbell,
  tablerBattery,
  tablerBell,
  tablerBluetooth,
  tablerBolt,
  tablerCalendar,
  tablerCalendarWeek,
  tablerChartBar,
  tablerChartPie,
  tablerCheck,
  tablerCheckbox,
  tablerChevronDown,
  tablerChevronLeft,
  tablerChevronRight,
  tablerChevronUp,
  tablerCircleCheck,
  tablerClock,
  tablerColumns3,
  tablerCopy,
  tablerCpu,
  tablerDeviceDesktop,
  tablerDeviceFloppy,
  tablerDots,
  tablerDotsVertical,
  tablerDownload,
  tablerEdit,
  tablerExternalLink,
  tablerEye,
  tablerEyeOff,
  tablerFileText,
  tablerFilter,
  tablerHome,
  tablerInfoCircle,
  tablerLayoutDashboard,
  tablerLayoutGrid,
  tablerLayoutKanban,
  tablerLayoutNavbar,
  tablerList,
  tablerLogin,
  tablerLogout,
  tablerMapPin,
  tablerMaximize,
  tablerMenu,
  tablerMinimize,
  tablerPhoto,
  tablerPlayerPause,
  tablerPlayerPlay,
  tablerPlus,
  tablerRefresh,
  tablerRepeat,
  tablerSearch,
  tablerSettings,
  tablerShare,
  tablerStethoscope,
  tablerTable,
  tablerTarget,
  tablerTrash,
  tablerTrophy,
  tablerUpload,
  tablerUser,
  tablerUsers,
  tablerVideo,
  tablerWifi,
  tablerWifiOff,
  tablerX,
} from '@ng-icons/tabler-icons';

import type { AfBuiltInIconName, AfIconName, AfIconSize, AfIconTone } from '@argfit-ui/core';

import { AF_ICON_REGISTRATIONS, type AfIconRegistration } from './af-icon.providers';

// Only named SVG imports belong here. Keep the public keys independent of the collection.
const AF_BUILT_IN_ICONS: Readonly<Record<AfBuiltInIconName, string>> = {
  activity: tablerActivity,
  'alert-triangle': tablerAlertTriangle,
  'arrow-down': tablerArrowDown,
  'arrow-left': tablerArrowLeft,
  'arrow-right': tablerArrowRight,
  'arrow-up': tablerArrowUp,
  'bar-chart-3': tablerChartBar,
  battery: tablerBattery,
  bell: tablerBell,
  bluetooth: tablerBluetooth,
  calendar: tablerCalendar,
  'calendar-days': tablerCalendarWeek,
  check: tablerCheck,
  'check-square': tablerCheckbox,
  'chevron-down': tablerChevronDown,
  'chevron-left': tablerChevronLeft,
  'chevron-right': tablerChevronRight,
  'chevron-up': tablerChevronUp,
  'circle-alert': tablerAlertCircle,
  'circle-check': tablerCircleCheck,
  clock: tablerClock,
  'columns-3': tablerColumns3,
  copy: tablerCopy,
  cpu: tablerCpu,
  download: tablerDownload,
  dumbbell: tablerBarbell,
  edit: tablerEdit,
  'external-link': tablerExternalLink,
  eye: tablerEye,
  'eye-off': tablerEyeOff,
  'file-text': tablerFileText,
  filter: tablerFilter,
  'grid-2x2': tablerLayoutGrid,
  home: tablerHome,
  image: tablerPhoto,
  info: tablerInfoCircle,
  kanban: tablerLayoutKanban,
  'layout-dashboard': tablerLayoutDashboard,
  list: tablerList,
  'log-in': tablerLogin,
  'log-out': tablerLogout,
  'map-pin': tablerMapPin,
  maximize: tablerMaximize,
  menu: tablerMenu,
  minimize: tablerMinimize,
  monitor: tablerDeviceDesktop,
  'more-horizontal': tablerDots,
  'more-vertical': tablerDotsVertical,
  move: tablerArrowsMove,
  'panel-top': tablerLayoutNavbar,
  pause: tablerPlayerPause,
  'pie-chart': tablerChartPie,
  play: tablerPlayerPlay,
  plus: tablerPlus,
  'refresh-cw': tablerRefresh,
  repeat: tablerRepeat,
  save: tablerDeviceFloppy,
  search: tablerSearch,
  settings: tablerSettings,
  'share-2': tablerShare,
  stethoscope: tablerStethoscope,
  table: tablerTable,
  target: tablerTarget,
  trash: tablerTrash,
  trophy: tablerTrophy,
  'undo-2': tablerArrowBackUp,
  upload: tablerUpload,
  user: tablerUser,
  users: tablerUsers,
  video: tablerVideo,
  wifi: tablerWifi,
  'wifi-off': tablerWifiOff,
  x: tablerX,
  zap: tablerBolt,
};

const AF_ICON_SIZE_PX: Record<AfIconSize, number> = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
};

const AF_ICON_TONE_VAR: Record<AfIconTone, string> = {
  default: 'currentColor',
  muted: 'var(--af-text-muted)',
  primary: 'var(--af-primary)',
  success: 'var(--af-success)',
  warning: 'var(--af-warning)',
  danger: 'var(--af-danger)',
};

@Component({
  selector: 'af-icon',
  standalone: true,
  imports: [NgIcon],
  template: `
    @if (resolvedIcon(); as svg) {
      <ng-icon
        [svg]="svg"
        [size]="ngSize()"
        [color]="color()"
        [strokeWidth]="strokeWidth() ?? 2"
        [attr.role]="decorative() ? null : 'img'"
        [attr.aria-label]="decorative() ? null : (ariaLabel() ?? null)"
        [attr.aria-hidden]="decorative()"
        [attr.focusable]="false"
      />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'af-icon',
    '[attr.data-size]': 'size()',
    '[attr.data-tone]': 'tone()',
    '[style.--af-icon-size.px]': 'px()',
    '[style.color]': 'color()',
  },
  styles: [
    `
      .af-icon {
        align-items: center;
        display: inline-flex;
        flex: 0 0 auto;
        height: var(--af-icon-size, 16px);
        justify-content: center;
        line-height: 0;
        width: var(--af-icon-size, 16px);
      }
      .af-icon svg {
        display: block;
        height: 100%;
        width: 100%;
      }
      .af-icon ng-icon {
        display: inline-flex;
        height: 100%;
        line-height: 0;
        width: 100%;
      }
    `,
  ],
})
export class AfIconComponent {
  private readonly registrationSets = inject(AF_ICON_REGISTRATIONS);
  private readonly externalIcons = this.createExternalRegistry(this.registrationSets);

  readonly name = input.required<AfIconName>();
  readonly size = input<AfIconSize>('md');
  readonly tone = input<AfIconTone>('default');
  readonly strokeWidth = input<number | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly decorative = input(true, { transform: booleanAttribute });

  protected readonly px = computed<number>(() => AF_ICON_SIZE_PX[this.size()]);
  protected readonly ngSize = computed<string>(() => `${this.px()}px`);
  protected readonly color = computed<string>(() => AF_ICON_TONE_VAR[this.tone()]);
  protected readonly resolvedIcon = computed<string | undefined>(() => {
    const name = this.name();
    if (name.includes(':')) return this.externalIcons.get(name)?.svg;
    return Object.hasOwn(AF_BUILT_IN_ICONS, name)
      ? AF_BUILT_IN_ICONS[name as AfBuiltInIconName]
      : undefined;
  });

  constructor() {
    effect(() => {
      if (isDevMode() && !this.resolvedIcon()) {
        console.warn(
          `[ArgFit UI] Icon "${this.name()}" is not registered. ` +
            'Register external icons with provideAfNgIcons().',
        );
      }
    });
  }

  private createExternalRegistry(
    sets: readonly (readonly AfIconRegistration[])[],
  ): ReadonlyMap<AfIconName, AfIconRegistration> {
    const registry = new Map<AfIconName, AfIconRegistration>();

    for (const registration of sets.flat()) {
      if (registry.has(registration.name)) {
        throw new Error(`[ArgFit UI] Icon "${registration.name}" was registered more than once.`);
      }
      registry.set(registration.name, registration);
    }

    return registry;
  }
}
