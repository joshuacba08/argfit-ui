import {
  Component,
  computed,
  input,
  OnDestroy,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import type { AfAutocompleteLoadMoreEvent, AfAutocompleteOption } from '@argfit-ui/core';
import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AfBadgeComponent } from '../badge/af-badge.component';
import { AfButtonComponent } from '../button/af-button.component';
import { AfAutocompleteComponent } from './af-autocomplete.component';
import { AF_AUTOCOMPLETE_SLOT_DIRECTIVES } from './af-autocomplete-slots.directive';

interface ExerciseData {
  readonly typeLabel: string;
  readonly muscles: string;
}

const NAMES = [
  'Sentadilla búlgara',
  'Sentadilla frontal',
  'Peso muerto rumano',
  'Press banca',
  'Press militar',
  'Remo con barra',
  'Dominadas',
  'Hip thrust',
  'Zancadas caminando',
  'Plancha frontal',
  'Carrera continua',
  'Salto al cajón',
];
const TYPES = ['Fuerza', 'Potencia', 'Resistencia', 'Movilidad'];
const MUSCLES = [
  'Cuádriceps · glúteos',
  'Isquios · glúteos',
  'Pecho · tríceps',
  'Espalda · bíceps',
  'Core',
];

/** Catálogo de 180 ejercicios que simula el servidor de la aplicación. */
const CATALOG: readonly AfAutocompleteOption<ExerciseData>[] = Array.from(
  { length: 180 },
  (_, index) => {
    const name = NAMES[index % NAMES.length];
    const variant = Math.floor(index / NAMES.length);
    return {
      value: `exercise-${index + 1}`,
      label: variant === 0 ? name : `${name} ${variant + 1}`,
      data: { typeLabel: TYPES[index % TYPES.length], muscles: MUSCLES[index % MUSCLES.length] },
    };
  },
);

const LOCAL_OPTIONS: readonly AfAutocompleteOption<ExerciseData>[] = CATALOG.slice(0, NAMES.length);
const PAGE_SIZE = 20;

/**
 * Aplicación de ejemplo: resuelve búsquedas y páginas contra un servidor simulado con
 * latencia variable. Descarta respuestas de búsquedas viejas comparando un número de
 * pedido, que es lo que hace `switchMap` en una aplicación con RxJS.
 */
@Component({
  selector: 'af-autocomplete-story-host',
  imports: [
    AfAutocompleteComponent,
    AfBadgeComponent,
    AfButtonComponent,
    ...AF_AUTOCOMPLETE_SLOT_DIRECTIVES,
  ],
  template: `
    <div class="af-story-autocomplete-frame">
      <af-autocomplete
        [label]="label()"
        [placeholder]="placeholder()"
        searchMode="remote"
        [debounceTime]="debounceTime()"
        [options]="options()"
        [value]="value()"
        [selectedOption]="selectedOption()"
        [loading]="loading()"
        [loadingMore]="loadingMore()"
        [hasMore]="hasMore()"
        [allowCreate]="allowCreate()"
        [createLabel]="createLabel()"
        (searchChange)="search($event)"
        (loadMore)="loadNextPage($event)"
        (valueChange)="value.set($event)"
        (optionSelect)="selectedOption.set($event)"
        (createRequest)="created.set($event)"
      >
        <ng-template afAutocompleteOption let-option>
          <span class="af-story-autocomplete-option">
            <span class="af-story-autocomplete-option__copy">
              <span class="af-story-autocomplete-option__name">{{ option.label }}</span>
              <span class="af-story-autocomplete-option__meta">{{ option.data?.muscles }}</span>
            </span>
            <af-badge tone="accent" variant="soft" size="sm">{{ option.data?.typeLabel }}</af-badge>
          </span>
        </ng-template>
      </af-autocomplete>
      <p class="af-story-autocomplete-caption" aria-live="polite">
        @if (created() !== null) {
          Pedido de creación: «{{ created() }}»
        } @else {
          {{ options().length }} de {{ total() }} resultados cargados
        }
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: `
    .af-story-autocomplete-frame {
      max-width: 34rem;
    }

    .af-story-autocomplete-option {
      align-items: center;
      display: flex;
      gap: var(--af-space-3);
      justify-content: space-between;
      min-width: 0;
    }

    .af-story-autocomplete-option__copy {
      display: grid;
      min-width: 0;
    }

    .af-story-autocomplete-option__name {
      font-weight: var(--af-font-weight-medium);
    }

    .af-story-autocomplete-option__meta,
    .af-story-autocomplete-caption {
      color: var(--af-text-soft, var(--af-text-muted));
      font-size: var(--af-text-xs);
    }

    .af-story-autocomplete-caption {
      margin: var(--af-space-2) 0 0;
    }
  `,
})
class AfAutocompleteStoryHostComponent implements OnDestroy {
  readonly label = input('Ejercicio');
  readonly placeholder = input('Buscá por nombre…');
  readonly debounceTime = input(250);
  readonly allowCreate = input(true);
  readonly createLabel = input('Crear nuevo ejercicio');

  readonly value = signal('');
  readonly selectedOption = signal<AfAutocompleteOption | null>(null);
  readonly options = signal<readonly AfAutocompleteOption<ExerciseData>[]>([]);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  readonly created = signal<string | null>(null);
  private readonly matches = signal<readonly AfAutocompleteOption<ExerciseData>[]>([]);
  readonly total = computed(() => this.matches().length);
  readonly hasMore = computed(() => this.options().length < this.matches().length);

  private requestId = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  ngOnDestroy(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
  }

  search(query: string): void {
    const request = ++this.requestId;
    this.loading.set(true);
    this.created.set(null);
    // Las búsquedas cortas tardan más: sin descarte, una respuesta vieja pisaría a la nueva.
    this.respond(query.length < 3 ? 650 : 300, () => {
      if (request !== this.requestId) {
        return;
      }
      const needle = query.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      const matches = CATALOG.filter((option) =>
        option.label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(needle),
      );
      this.matches.set(matches);
      this.options.set(matches.slice(0, PAGE_SIZE));
      this.loading.set(false);
    });
  }

  loadNextPage(event: AfAutocompleteLoadMoreEvent): void {
    const request = this.requestId;
    this.loadingMore.set(true);
    this.respond(450, () => {
      if (request !== this.requestId) {
        return;
      }
      this.options.set(this.matches().slice(0, event.offset + PAGE_SIZE));
      this.loadingMore.set(false);
    });
  }

  private respond(delay: number, callback: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, delay);
    this.timers.add(timer);
  }
}

@Component({
  selector: 'af-autocomplete-slots-story',
  imports: [AfAutocompleteComponent, AfButtonComponent, ...AF_AUTOCOMPLETE_SLOT_DIRECTIVES],
  template: `
    <div class="af-story-autocomplete-frame">
      <af-autocomplete
        label="Rutina"
        placeholder="Buscá una rutina…"
        searchMode="local"
        [options]="options"
        [value]="value()"
        (valueChange)="value.set($event)"
      >
        <ng-template afAutocompleteEmpty let-query="query">
          <span>No encontramos rutinas con «{{ query }}». Probá con otro nombre.</span>
        </ng-template>
        <ng-template afAutocompleteFooter let-query let-close="close">
          <af-button variant="ghost" size="sm" icon="plus" (click)="close(); requested.set(query)">
            Nueva rutina
          </af-button>
        </ng-template>
      </af-autocomplete>
      @if (requested() !== null) {
        <p class="af-story-autocomplete-caption">Abrir el alta con «{{ requested() }}»</p>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: `
    .af-story-autocomplete-frame {
      max-width: 34rem;
    }

    .af-story-autocomplete-caption {
      color: var(--af-text-soft, var(--af-text-muted));
      font-size: var(--af-text-xs);
      margin: var(--af-space-2) 0 0;
    }
  `,
})
class AfAutocompleteSlotsStoryComponent {
  readonly options: readonly AfAutocompleteOption[] = [
    { value: 'r1', label: 'Fuerza tren inferior', hint: '45 min · 6 ejercicios' },
    { value: 'r2', label: 'Potencia pliométrica', hint: '30 min · 5 ejercicios' },
    { value: 'r3', label: 'Movilidad de cadera', hint: '20 min · 8 ejercicios' },
    { value: 'r4', label: 'Resistencia aeróbica', hint: '50 min · 3 bloques' },
  ];
  readonly value = signal('');
  readonly requested = signal<string | null>(null);
}

const meta: Meta<AfAutocompleteComponent> = {
  title: 'Components/Forms/Autocomplete',
  component: AfAutocompleteComponent,
  decorators: [
    moduleMetadata({
      imports: [AfAutocompleteStoryHostComponent, AfAutocompleteSlotsStoryComponent],
    }),
  ],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfAutocomplete',
      useWhen: [
        'autocomplete combobox that searches a large remote catalog while typing on the field',
        'autocomplete with server-side search and infinite scroll pagination',
        'picking one item with rich option content or quick creation of a missing item',
      ],
      avoidWhen: [
        'short fixed lists that fit on screen (use AfSelect)',
        'selecting several values (use AfMultiSelect)',
        'free-form text without a selected ID (use AfInput)',
      ],
      platforms: ['desktop', 'mobile'],
      tokens: [
        '--af-input-bg',
        '--af-input-border',
        '--af-bg-elevated',
        '--af-primary',
        '--af-border-focus',
      ],
      related: ['AfSelect', 'AfMultiSelect', 'AfInput', 'AfBadge'],
    },
    docs: {
      description: {
        component:
          'Combobox adaptativo para catálogos remotos grandes: búsqueda al escribir con debounce, paginación por scroll, plantillas de ítem y creación rápida. Desktop escribe sobre el campo; mobile abre una hoja con la búsqueda enfocada.',
      },
    },
  },
  argTypes: {
    searchMode: { control: 'select', options: ['local', 'remote'] },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
    state: { control: 'select', options: ['default', 'error', 'success'] },
    debounceTime: { control: { type: 'number', min: 0, step: 50 } },
    minSearchLength: { control: { type: 'number', min: 0, step: 1 } },
    scrollThreshold: { control: { type: 'number', min: 0, step: 10 } },
    loading: { control: 'boolean' },
    loadingMore: { control: 'boolean' },
    hasMore: { control: 'boolean' },
    clearable: { control: 'boolean' },
    allowCreate: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
  },
  render: (args) => ({
    props: args,
    template: `<div class="af-story-autocomplete" style="max-width: 34rem">
  <af-autocomplete
    [label]="label"
    [placeholder]="placeholder"
    [hint]="hint"
    [error]="error"
    [value]="value"
    [options]="options"
    [searchMode]="searchMode"
    [debounceTime]="debounceTime"
    [minSearchLength]="minSearchLength"
    [loading]="loading"
    [loadingMore]="loadingMore"
    [hasMore]="hasMore"
    [clearable]="clearable"
    [allowCreate]="allowCreate"
    [createLabel]="createLabel"
    [emptyText]="emptyText"
    [size]="size"
    [disabled]="disabled"
    [required]="required"
    (valueChange)="valueChange($event)"
    (optionSelect)="optionSelect($event)"
    (searchChange)="searchChange($event)"
    (loadMore)="loadMore($event)"
    (createRequest)="createRequest($event)"
  />
</div>`,
  }),
};

export default meta;
type Story = StoryObj<AfAutocompleteComponent>;

export const Default: Story = {
  args: {
    label: 'Ejercicio',
    placeholder: 'Buscá por nombre…',
    hint: 'Escribí para filtrar el catálogo.',
    value: '',
    options: LOCAL_OPTIONS,
    searchMode: 'local',
    debounceTime: 250,
    minSearchLength: 0,
    loading: false,
    loadingMore: false,
    hasMore: false,
    clearable: true,
    allowCreate: false,
    createLabel: 'Crear',
    emptyText: 'Sin resultados',
    size: 'md',
    disabled: false,
    required: false,
    valueChange: fn(),
    optionSelect: fn(),
    searchChange: fn(),
    loadMore: fn(),
    createRequest: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const combobox = canvas.queryByRole('combobox');
    if (!combobox) {
      // En mobile el control es un disparador que abre una hoja.
      await expect(canvas.getByRole('button', { name: /Ejercicio/ })).toBeVisible();
      return;
    }
    await userEvent.click(combobox);
    await userEvent.type(combobox, 'bulgara');
    await expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(args.valueChange).toHaveBeenCalledWith('exercise-1');
    await expect(combobox).toHaveValue('Sentadilla búlgara');
  },
};

export const RemoteInfiniteScroll: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Búsqueda contra un servidor simulado: 180 ejercicios en páginas de 20, latencia variable y descarte de respuestas fuera de orden. Al bajar por la lista se emite `loadMore` una vez por página; la plantilla del ítem muestra un `af-badge` con el tipo y la creación rápida aparece cuando el término no existe.',
      },
    },
  },
  render: () => ({
    template: '<af-autocomplete-story-host />',
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const combobox = canvas.queryByRole('combobox');
    if (!combobox) {
      return;
    }
    await userEvent.click(combobox);
    await waitFor(() => expect(canvas.getByText(/de 180 resultados cargados/)).toBeVisible(), {
      timeout: 3000,
    });
  },
};

export const CustomSlots: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`afAutocompleteEmpty` reemplaza el estado vacío y `afAutocompleteFooter` agrega un pie fijo fuera del scroll; su contexto incluye `close()` para cerrar el desplegable antes de abrir un modal de alta.',
      },
    },
  },
  render: () => ({
    template: '<af-autocomplete-slots-story />',
  }),
};

export const Loading: Story = {
  args: { ...Default.args, options: [], searchMode: 'remote', loading: true, hint: undefined },
};

export const MinSearchLength: Story = {
  args: {
    ...Default.args,
    options: [],
    searchMode: 'remote',
    minSearchLength: 3,
    hint: 'La búsqueda empieza con 3 letras.',
  },
};

export const QuickCreate: Story = {
  args: {
    ...Default.args,
    allowCreate: true,
    createLabel: 'Crear nuevo ejercicio',
    hint: 'Escribí un ejercicio que no exista para ver la acción de creación.',
  },
};

export const WithError: Story = {
  args: { ...Default.args, required: true, error: 'Elegí un ejercicio.', hint: undefined },
};

export const Disabled: Story = {
  args: { ...Default.args, value: 'exercise-4', disabled: true },
};
