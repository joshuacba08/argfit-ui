import { ChangeDetectionStrategy, Component, resource, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { disabled, form, FormField, required, validateAsync } from '@angular/forms/signals';
import { map, timer } from 'rxjs';

import { afFormFeedback } from '../../forms/af-form-feedback';
import { AfButtonComponent } from '../button/af-button.component';
import { AfCheckboxComponent } from '../checkbox/af-checkbox.component';
import { AfInputCountComponent } from '../input-count/af-input-count.component';
import { AfToggleComponent } from '../toggle/af-toggle.component';
import { AfInputComponent } from './af-input.component';

const initial = { alias: '', places: 0, notify: false };
const messages = { required: 'Escribe un alias.', taken: 'Este alias ya está en uso.' };
const unavailable = (value: string) => value.trim().toLowerCase() === 'equipo';
const delay = 350;

@Component({
  selector: 'af-forms-example',
  imports: [
    FormField, ReactiveFormsModule, AfButtonComponent, AfCheckboxComponent,
    AfInputComponent, AfInputCountComponent, AfToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toolbar">
      <af-toggle label="Solo consulta" [checked]="locked()" (checkedChange)="setLocked($event)" />
      <af-button variant="secondary" size="sm" icon="refresh-cw" (pressed)="reset()">Restablecer</af-button>
    </div>
    <div class="comparison">
      <section aria-label="Signal Forms">
        <h3>Signal Forms</h3>
        <af-input label="Alias" placeholder="Ej. equipo" prefixIcon="user" [formField]="fields.alias"
          [error]="feedback().error" [attr.aria-busy]="feedback().pending" />
        <p aria-live="polite">{{ feedback().pending ? 'Comprobando disponibilidad…' : '' }}</p>
        <af-input-count label="Plazas" [formField]="fields.places" />
        <af-checkbox label="Recibir avisos" [formField]="fields.notify" />
      </section>
      <section aria-label="Reactive Forms">
        <h3>Reactive Forms</h3>
        <af-input label="Alias" placeholder="Ej. equipo" prefixIcon="user" required
          [formControl]="controls.alias" [error]="reactiveFeedback().error"
          [attr.aria-busy]="reactiveFeedback().pending" />
        <p aria-live="polite">{{ reactiveFeedback().pending ? 'Comprobando disponibilidad…' : '' }}</p>
        <af-input-count label="Plazas" [formControl]="controls.places" />
        <af-checkbox label="Recibir avisos" [formControl]="controls.notify" />
      </section>
    </div>
  `,
  styles: `
    :host { display: grid; gap: var(--af-space-4); max-width: 50rem; color: var(--af-text-main); }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--af-space-2); }
    .comparison { display: grid; gap: var(--af-space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); }
    section { display: grid; align-content: start; gap: var(--af-space-3); min-width: 0;
      border: 1px solid var(--af-border-soft); background: var(--af-bg-surface);
      border-radius: var(--af-radius-lg); padding: var(--af-space-4); }
    h3, p { margin: 0; }
    p { font-size: var(--af-text-sm); color: var(--af-text-soft); }
    p:empty { display: none; }
  `,
})
export class AfFormsExample {
  readonly locked = signal(false);
  readonly model = signal(initial);
  readonly fields = form(this.model, schema => {
    disabled(schema, () => this.locked());
    required(schema.alias);
    validateAsync(schema.alias, {
      params: ({ value }) => value(),
      factory: params => resource({
        params,
        loader: async ({ params: alias, abortSignal }) => {
          await new Promise<void>(resolve => {
            const timeout = setTimeout(resolve, delay);
            abortSignal.addEventListener('abort', () => { clearTimeout(timeout); resolve(); }, { once: true });
          });
          return unavailable(alias);
        },
      }),
      onSuccess: taken => taken ? { kind: 'taken' } : undefined,
      onError: () => ({ kind: 'unavailable', message: 'No se pudo comprobar el alias.' }),
    });
  });
  readonly feedback = afFormFeedback(this.fields.alias, messages);

  readonly group = new FormGroup({
    alias: new FormControl('', {
      nonNullable: true,
      validators: Validators.required,
      asyncValidators: control => timer(delay).pipe(map(() => unavailable(control.value) ? { taken: true } : null)),
    }),
    places: new FormControl(0, { nonNullable: true }),
    notify: new FormControl(false, { nonNullable: true }),
  });
  readonly controls = this.group.controls;
  readonly reactiveFeedback = afFormFeedback(this.controls.alias, messages);

  setLocked(locked: boolean): void {
    this.locked.set(locked);
    if (locked) this.group.disable();
    else this.group.enable();
  }

  reset(): void {
    this.fields().reset(initial);
    this.group.reset(initial);
  }
}
