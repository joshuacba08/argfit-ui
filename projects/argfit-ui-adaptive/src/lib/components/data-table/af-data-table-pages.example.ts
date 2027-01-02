import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import {
  afDataTableView,
  type AfDataTableColumn,
  type AfDataTablePageChange,
  type AfDataTableSort,
} from '@argfit-ui/core';

import { AfButtonComponent } from '../button/af-button.component';
import { AfInputComponent } from '../input/af-input.component';
import { reactiveRead, waitForResponse } from '../reactive-read.example';
import { AfDataTableComponent } from './af-data-table.component';

interface Query extends AfDataTablePageChange {
  readonly term: string;
  readonly sort?: AfDataTableSort;
}

@Component({
  selector: 'af-table-pages-example',
  imports: [AfDataTableComponent, AfButtonComponent, AfInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <af-input label="Buscar atleta" placeholder="Nombre" prefixIcon="search"
        [value]="query().term" (valueChange)="search($event)" />
      <af-button variant="secondary" size="sm" icon="refresh-cw"
        [disabled]="read.pending()" (pressed)="read.retry()">
        {{ read.error() ? 'Reintentar' : 'Actualizar' }}
      </af-button>
    </div>
    <div role="status" [attr.data-pending]="read.pending()">{{ summary() }}</div>
    <af-data-table ariaLabel="Plantel por página" [attr.aria-busy]="read.pending()" [columns]="columns()"
      [rows]="read.result()?.rows ?? []" [loading]="read.pending()"
      [error]="read.error()?.message" emptyTitle="No hay coincidencias"
      [pagination]="pagination()" [sort]="query().sort"
      (pageChange)="page($event)" (sortChange)="sort($event)" />
  `,
  styles: `
    :host { display: grid; gap: var(--af-space-3); min-width: 0; }
    .filters { display: flex; align-items: end; flex-wrap: wrap; gap: var(--af-space-3); }
    af-input { flex: 1 1 11rem; min-width: 0; }
    af-data-table { min-width: 0; }
    [role=status] { color: var(--af-text-soft); font-size: var(--af-text-sm); }
    @media (prefers-reduced-motion: no-preference) {
      [role=status] { transition: color var(--af-duration-normal) var(--af-motion-ease); }
      [data-pending=true] { color: var(--af-text-main); }
    }
  `,
})
export class TablePagesExample {
  readonly columns = input.required<readonly AfDataTableColumn[]>();
  readonly athletes = input.required<readonly { name: string }[]>();
  readonly query = signal<Query>({ term: '', pageIndex: 0, pageSize: 3 });
  private failOnce = true;

  readonly read = reactiveRead(() => ({ ...this.query(), athletes: this.athletes() }),
    async ({ athletes, term, sort, pageIndex, pageSize }, signal) => {
      await waitForResponse(term.trim().length === 1 ? 600 : 280, signal);
      if (term === 'error' && this.failOnce) {
        this.failOnce = false;
        throw new Error('No se pudo cargar el plantel.');
      }
      // Simulated endpoint. Filter and sort the entire dataset before slicing.
      const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      const match = normalize(term.trim());
      const rows = athletes.filter(row => normalize(row.name).includes(match));
      const view = afDataTableView(rows, sort, { pageIndex, pageSize });
      return { rows: view.rows, totalItems: view.totalItems, pageIndex: view.pageIndex };
    });

  readonly pagination = computed(() => {
    const page = this.read.result();
    return page && { pageIndex: page.pageIndex, pageSize: this.query().pageSize, totalItems: page.totalItems };
  });

  readonly summary = computed(() => {
    if (this.read.pending()) return 'Consultando el plantel…';
    if (this.read.error()) return 'La consulta falló. Puedes reintentar.';
    const total = this.read.result()?.totalItems ?? 0;
    return total === 1 ? '1 atleta' : total + ' atletas';
  });

  search(term: string) {
    this.query.update(q => ({ ...q, term, pageIndex: 0 }));
  }

  sort(sort: AfDataTableSort) {
    this.query.update(q => ({ ...q, sort, pageIndex: 0 }));
  }

  page(page: AfDataTablePageChange) {
    this.query.update(q => ({ ...q, ...page }));
  }
}
