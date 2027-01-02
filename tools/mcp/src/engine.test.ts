import { describe, expect, it } from 'vitest';

import { findComponent } from './catalog.js';
import { generateUsage, getTokens, recommendComponents, searchComponents, validateUsage } from './engine.js';
import { loadCatalog } from './catalog.js';

const catalog = loadCatalog();

describe('ArgFit catalog engine', () => {
  it('resolves Graphite overrides and shared tokens for every family', () => {
    const tokens = getTokens(catalog, { theme: 'graphite' });
    expect(tokens.every(token => !!token.value)).toBe(true);
    expect(tokens.find(token => token.name === '--af-bg-surface')?.value).toBe('#191B20');
    expect(tokens.find(token => token.name === '--af-primary')?.value).toBe('#B5F34A');
    expect(tokens.find(token => token.name === '--af-danger')?.value).toBe('#FF3D71');
  });

  it('validates optional Calendar exchange and controlled imports', () => {
    expect(validateUsage(catalog, `<af-calendar timeZone="UTC" [events]="sessions" [resources]="rooms"
      [exchange]="exchange" [exchangeMetaKeys]="keys" (importRequest)="review($event)" />`)).toEqual([]);
  });

  it('validates Timeline with a controlled resource hierarchy', () => {
    expect(validateUsage(catalog, `<af-calendar view="resource-timeline" timelineScale="week" resourceLayout="date-first"
      timeZone="Europe/Madrid" [resources]="rooms" [events]="sessions" [selectedResourceId]="room"
      [collapsedResourceIds]="folded" (resourceAssignRequest)="review($event)"
      (timelineScaleChange)="changeScale($event)" (selectedResourceIdChange)="select($event)" />`)).toEqual([]);
  });

  it('validates the optional series engine and localized calendar display', () => {
    expect(validateUsage(catalog, `<af-calendar [events]="sessions" [recurrence]="expand"
      [display]="preferences()" [firstDay]="6" timeZone="Europe/Madrid"
      (eventDelete)="remove($event)" (eventSave)="save($event)" />`)).toEqual([]);
  });

  it('validates Calendar annual navigation, selection and scoped templates', () => {
    const snippet = `<af-calendar view="year" [events]="items()" [timeZone]="zone()"
      [multiSelect]="true" [selectedEvents]="selection()" (selectedEventsChange)="update($event)"
      (dateSelect)="openDay($event)">
      <ng-template afCalendarCell afCalendarFor="year" let-date>{{ date }}</ng-template>
      <ng-template afCalendarEvent afCalendarFor="month" let-event>{{ event.title }}</ng-template>
    </af-calendar>`;
    expect(validateUsage(catalog, snippet)).toEqual([]);
  });

  it('accepts optional Calendar reservations and typed activity fields', () => {
    const snippet = `<af-calendar [events]="events()" [resources]="resources()" [timeZone]="zone()"
      [booking]="options()" [availability]="supply()" [bookingState]="state()"
      (availabilityRequest)="lookup($event)" (bookingRequest)="book($event)"
      (editorRequest)="inspect($event)" (eventSave)="save($event)">
      <ng-template afCalendarEditorFields="gym" let-draft let-setField="setField">
        <af-input label="Rutina" (valueChange)="setField('routine',$event)" />
      </ng-template>
    </af-calendar>`;
    expect(validateUsage(catalog, snippet)).toEqual([]);
  });

  it('indexes the complete documented adaptive API', () => {
    expect(catalog.components).toHaveLength(73);
    expect(catalog.components.filter((component) => component.status === 'legacy-undocumented')).toHaveLength(0);
    expect(catalog.components.filter((component) => component.status === 'documented')).toHaveLength(71);
    expect(catalog.components.filter((component) => component.status === 'experimental')).toHaveLength(2);
    expect(searchComponents(catalog, { query: 'accordion' })[0]?.component.name).toBe('AfAccordion');
  });

  it('imports the standalone panel directive used by the controlled accordion example', () => {
    const usage = generateUsage(catalog, ['AfAccordion']);
    expect(usage.imports).toBe("import { AfAccordion, AfAccordionPanelDirective } from '@argfit-ui/adaptive';");
    expect(usage.template).toContain('afAccordionPanel="profile"');
    expect(validateUsage(catalog, usage.template)).toEqual([]);
  });

  it('imports projected controls and slots in the search field example', () => {
    const usage = generateUsage(catalog, ['AfIconField']);
    expect(usage.imports).toContain('AfButton, AfIconField, AfIconFieldControlDirective, AfIconFieldSuffixDirective');
    expect(validateUsage(catalog, usage.template)).toEqual([]);
  });

  it('accepts formField on the 15 accessors and rejects it on non-controls', () => {
    expect(catalog.components.filter(component => component.formField)).toHaveLength(15);
    expect(validateUsage(catalog, '<af-input label="Alias" [formField]="profile.alias" />')).toEqual([]);
    expect(validateUsage(catalog, '<af-button [formField]="profile.alias" />')).toContainEqual(
      expect.objectContaining({ code: 'AF006' }),
    );
  });

  it('groups generated imports by documented entry point', () => {
    const chart = findComponent(catalog, 'AfChart');
    expect(chart?.package).toBe('@argfit-ui/adaptive/chart');
    expect(chart?.importStatement).toBe(
      "import { AfChart } from '@argfit-ui/adaptive/chart';",
    );

    const usage = generateUsage(catalog, ['AfChart', 'AfButton']);
    expect(usage.imports).toBe(
      "import { AfButton } from '@argfit-ui/adaptive';\n" +
        "import { AfChart } from '@argfit-ui/adaptive/chart';",
    );
  });

  it('finds Select for searchable infinite-scroll intent in Spanish', () => {
    const results = searchComponents(catalog, {
      query: 'selector con búsqueda y carga por scroll',
    });
    expect(results[0]?.component.name).toBe('AfSelect');
    expect(results[0]?.component.api.outputs.some((output) => output.name === 'loadMore')).toBe(true);
  });

  it('finds Autocomplete for combobox intent and validates a remote catalog snippet', () => {
    for (const query of ['autocomplete remote search infinite scroll', 'combobox de ejercicios', 'autocompletado con creación']) {
      expect(searchComponents(catalog, { query })[0]?.component.name).toBe('AfAutocomplete');
    }

    const autocomplete = findComponent(catalog, 'AfAutocomplete');
    expect(autocomplete?.directives.map((directive) => directive.selector)).toEqual([
      'ng-template[afAutocompleteOption]',
      'ng-template[afAutocompleteEmpty]',
      'ng-template[afAutocompleteFooter]',
    ]);
    expect(
      validateUsage(
        catalog,
        `<af-autocomplete label="Ejercicio" searchMode="remote" [options]="options()" [hasMore]="hasMore()"
          [allowCreate]="true" (searchChange)="onSearch($event)" (loadMore)="loadNextPage($event)"
          (createRequest)="create($event)">
          <ng-template afAutocompleteOption let-option>{{ option.label }}</ng-template>
        </af-autocomplete>`,
      ),
    ).toEqual([]);
  });

  it('finds CommandPalette for global Ctrl+K navigation intent', () => {
    const result = searchComponents(catalog, {
      query: 'paleta Ctrl K para rutas y acciones',
    })[0];
    expect(result?.component.name).toBe('AfCommandPalette');
    expect(result?.component.api.outputs.some((output) => output.name === 'commandExecution')).toBe(true);
  });

  it('recommends the authentication shell composition for onboarding', () => {
    const names = recommendComponents(catalog, 'pantalla de login y onboarding').map(
      (recommendation) => recommendation.component.name,
    );
    expect(names).toContain('AfAuthShell');
    expect(names).toContain('AfInput');
    expect(names).toContain('AfButton');
    expect(names).toContain('AfInlineMessage');
    expect(names).toContain('AfProgress');
  });

  it('never invents an example when a catalog entry lacks documentation', () => {
    const catalogWithUndocumentedComponent = {
      ...catalog,
      components: catalog.components.map((component) =>
        component.name === 'AfAccordion'
          ? {
              ...component,
              status: 'legacy-undocumented' as const,
              example: null,
              stories: [],
              docsUrl: null,
            }
          : component,
      ),
    };
    const historical = findComponent(catalogWithUndocumentedComponent, 'AfAccordion');
    expect(historical?.status).toBe('legacy-undocumented');
    const usage = generateUsage(catalogWithUndocumentedComponent, ['AfAccordion']);
    expect(usage.template).toBe('');
    expect(usage.warnings[0]).toContain('no usage example will be invented');
  });

  it('reports vendor leakage, raw colors, invalid inputs and accessibility gaps', () => {
    const diagnostics = validateUsage(
      catalog,
      `import { Button } from 'primeng/button';
      <af-input [invented]="true" style="color: #fff"></af-input>`,
    );
    expect(diagnostics.map((diagnostic) => diagnostic.code)).toEqual(
      expect.arrayContaining(['AF001', 'AF003', 'AF006', 'AF008']),
    );
  });

  it('accepts valid adaptive usage and supported tokens', () => {
    const diagnostics = validateUsage(
      catalog,
      `<af-select label="Jugador" [options]="players" (valueChange)="selectPlayer($event)" style="color: var(--af-text-main)"></af-select>`,
    );
    expect(diagnostics).toEqual([]);
  });
});
