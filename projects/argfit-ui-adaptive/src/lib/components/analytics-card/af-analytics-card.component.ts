import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    inject,
    input,
    viewChild,
    type TemplateRef,
} from '@angular/core';

import {
    AfPlatformService,
    type AfAnalyticsCardDensity,
    type AfAnalyticsCardState,
    type AfAnalyticsCardTone,
    type AfAnalyticsCardVariant,
} from '@argfit-ui/core';
import { AfAnalyticsCardDesktopComponent } from '@argfit-ui/desktop';
import { AfAnalyticsCardMobileComponent } from '@argfit-ui/mobile';

@Component({
  selector: 'af-analytics-card',
  imports: [AfAnalyticsCardDesktopComponent, AfAnalyticsCardMobileComponent],
  templateUrl: './af-analytics-card.component.html',
  styleUrl: './af-analytics-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-fill]': 'fill() ? "" : null',
  },
})
export class AfAnalyticsCardComponent {
  private readonly platform = inject(AfPlatformService);

  readonly title = input.required<string>();
  readonly subtitle = input<string | undefined>(undefined);
  readonly density = input<AfAnalyticsCardDensity>('comfortable');
  readonly variant = input<AfAnalyticsCardVariant>('surface');
  readonly tone = input<AfAnalyticsCardTone>('neutral');
  readonly state = input<AfAnalyticsCardState>('ready');
  readonly height = input<string | undefined>(undefined);
  readonly emptyTitle = input('Sin datos');
  readonly emptyDescription = input<string | undefined>(undefined);
  readonly errorTitle = input('No se pudo cargar');
  readonly errorDescription = input<string | undefined>(undefined);
  readonly ariaLabel = input<string | undefined>(undefined);

  /**
   * La tarjeta reclama la altura de su contenedor en lugar de su altura intrínseca.
   * Es un eje distinto de `height`, que fija el alto del área de contenido del gráfico:
   * con `fill` activo ese alto sigue siendo el piso y el contenedor fija el techo.
   */
  readonly fill = input(false, { transform: booleanAttribute });

  protected readonly actionsTemplate = viewChild<TemplateRef<unknown>>('analyticsCardActions');
  protected readonly metricsTemplate = viewChild<TemplateRef<unknown>>('analyticsCardMetrics');
  protected readonly legendTemplate = viewChild<TemplateRef<unknown>>('analyticsCardLegend');
  protected readonly footerTemplate = viewChild<TemplateRef<unknown>>('analyticsCardFooter');
  protected readonly contentTemplate = viewChild<TemplateRef<unknown>>('analyticsCardContent');

  protected readonly isMobile = this.platform.isMobile;
}
