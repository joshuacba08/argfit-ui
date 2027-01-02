import { Component, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { AfButtonComponent } from './button/af-button.component';
import { AfDialogComponent } from './dialog/af-dialog.component';
import { AfDrawerComponent } from './drawer/af-drawer.component';
import { AfInputComponent } from './input/af-input.component';

@Component({
  selector: 'af-story-mobile-sheet',
  imports: [AfButtonComponent, AfDialogComponent, AfDrawerComponent, AfInputComponent, NgTemplateOutlet],
  template: `
    <af-button icon="calendar" [haptic]="true" (pressed)="open.set(true)">Ver sesión</af-button>
    <ng-template #content>
      <ol>
        @for (block of blocks; track block[0]) {
          <li><time>{{ block[0] }}</time>{{ block[1] }}</li>
        }
      </ol>
      <af-input label="Notas de la sesión" placeholder="Añade un comentario" [(value)]="notes" />
      <af-button fullWidth (pressed)="open.set(false)">Listo</af-button>
    </ng-template>
    @if (drawer()) {
      <af-drawer title="Sesión de campo" placement="bottom" [sheetHeights]="heights()"
        [open]="open()" (openChange)="open.set($event)">
        <ng-container *ngTemplateOutlet="content" />
      </af-drawer>
    } @else {
      <af-dialog title="Sesión de campo" mobilePresentation="sheet" [sheetHeights]="heights()"
        [open]="open()" (openChange)="open.set($event)">
        <ng-container *ngTemplateOutlet="content" />
      </af-dialog>
    }
  `,
  styles: `
    ol { list-style: none; padding: 0; margin: 0; }
    li { display: flex; gap: var(--af-space-4); padding-block: var(--af-space-3);
      border-bottom: 1px solid var(--af-border-soft); color: var(--af-text-main); }
    time { font-variant-numeric: tabular-nums; color: var(--af-text-muted); }
    af-input, af-button { display: block; margin-block: var(--af-space-3); }
  `,
})
export class MobileSheetExample {
  readonly drawer = input(false);
  readonly heights = input.required<readonly number[]>();
  readonly open = signal(false);
  notes = '';
  readonly blocks = [
    ['09:00', 'Movilidad'], ['09:10', 'Activación'], ['09:20', 'Pases en parejas'],
    ['09:35', 'Posesión'], ['09:50', 'Hidratación'], ['09:55', 'Transiciones'],
    ['10:10', 'Partido reducido'], ['10:25', 'Vuelta a la calma'],
  ];
}
