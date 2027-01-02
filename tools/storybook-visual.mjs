import AxeBuilder from '@axe-core/playwright';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const workspaceRoot = fileURLToPath(new URL('..', import.meta.url));
const buildRoot = resolve(workspaceRoot, 'dist', 'storybook', 'showcase');
const screenshotRoot = resolve(workspaceRoot, '.tmp', 'storybook-visual');
const mode = process.argv.find((argument) => argument.startsWith('--')) ?? '--smoke';
const calendarOverflowStory = 'data-calendar--horarios-con-excedente';
const calendarBookingStory = 'data-calendar--local-booking';
const suggestionsStory = 'components-forms-autocomplete--remote-infinite-scroll';
const sheetStories = ['components-overlays-dialog--mobile-sheet', 'components-overlays-drawer--mobile-sheet'];
const rescheduleStory = 'data-calendar--touch-reschedule';
const tablePagesStory = 'data-datatable--reactive-pagination';
const calendarHoldStory = 'data-calendar--remote-booking';
const narrowChartStory = 'data-chart--segmentos-angostos';
// These stories own a layout argument independent of the theme's layout settings.
const layoutStories = new Map([
  ['data-dataview--default', 'grid'],
  ['components-forms-radiogroup--default', 'inline'],
  ['components-forms-radiogroup--stacked', 'stacked'],
]);
const canonicalStoryIds = [
  ...layoutStories.keys(),
  'components-foundation-icon--built-in-gallery',
  'components-foundation-icon--external-collections',
  suggestionsStory,
  tablePagesStory,
  ...sheetStories,
  rescheduleStory,
  'components-forms-input--forms',
  'components-forms-iconfield--clear',
  'components-surfaces-accordion--keyboard',
  'components-actions-button--primary',
  'components-surfaces-card--default',
  'components-surfaces-panel--default',
  'components-surfaces-scrollpanel--default',
  'components-forms-fieldset--default',
  'components-forms-input--primary',
  'components-forms-select--primary',
  'components-forms-select--searchable',
  'components-forms-multiselect--form-field',
  'components-forms-textarea--default',
  'components-identity-badge--default',
  'components-identity-avatar--default',
  'components-identity-chip--default',
  'feedback-inlinemessage--default',
  'feedback-progress--default',
  'components-overlays-dialog--default',
  'components-overlays-commandpalette--default',
  'components-forms-segmentedcontrol--default',
  'components-forms-datepicker--default',
  'components-forms-timepicker--panel-de-hora',
  'components-forms-inputcount--dos-columnas',
  'components-forms-inputcount--cuatro-digitos',
  'components-overlays-drawer--selector-anidado',
  'components-overlays-popover--acciones',
  'patterns-layout-pageshell--default',
  'data-analyticscard--default',
  'experimental-imagecropper--default',
  'data-metriccard--default',
  'data-chart--combo-ejes-duales',
  'data-chart--pareto',
  'data-chart--histograma',
  'data-chart--altura-compacta',
  narrowChartStory,
  'data-kanban--default',
  'data-kanban--textos-personalizados',
  'data-chart-card--menu-de-opciones',
  'data-datatable--default',
  'data-calendar--default',
  'data-calendar--exchange',
  'data-calendar--exchange-review',
  'data-calendar--resource-timeline',
  'data-calendar--resource-columns',
  'data-calendar--timeline',
  'data-calendar--series',
  'data-calendar--international',
  'data-calendar--year',
  'data-calendar--simultaneous',
  'data-calendar--scoped-templates',
  calendarOverflowStory,
  calendarBookingStory,
  calendarHoldStory,
  'data-calendar--general-events',
  'data-calendar--office-booking',
  'data-calendareventdetail--default',
  'data-calendareventeditor--default',
  'data-calendarupcoming--default',
  'data-calendarnextsession--countdown',
  'data-calendarminimonth--default',
  'data-calendarweekload--default',
  'patterns-calendar-dashboard--dashboard',
  'patterns-authentication-unifiedaccess--access',
];
const tabbedDocsIds = ['components-overlays-commandpalette--docs', 'data-calendar--docs'];
const requestedStory = process.env['STORYBOOK_STORY'];
// --calendar recorre también las historias que no forman parte de la muestra global.
const calendarAudit = mode === '--calendar' || mode === '--calendar-widgets';
const calendarStories = mode === '--calendar-widgets'
  ? /^data-calendar(nextsession|upcoming|weekload|daytimeline|stripagenda|minimonth)--/
  : /^data-calendar--/;
if (!existsSync(resolve(buildRoot, 'index.html'))) {
  throw new Error('Storybook build not found. Run pnpm build-storybook first.');
}
const storyIds = calendarAudit
  ? Object.values(JSON.parse(await readFile(resolve(buildRoot, 'index.json'), 'utf8')).entries)
      .filter(entry => entry.type === 'story' && calendarStories.test(entry.id))
      .map(entry => entry.id)
  : requestedStory
    ? tabbedDocsIds.includes(requestedStory) ? [] : [requestedStory]
    : canonicalStoryIds;
const docsIds = requestedStory
  ? tabbedDocsIds.includes(requestedStory) ? [requestedStory] : []
  : tabbedDocsIds;
const criticalA11yStories = new Set([
  ...layoutStories.keys(),
  'components-foundation-icon--built-in-gallery',
  'components-foundation-icon--external-collections',
  suggestionsStory,
  tablePagesStory,
  ...sheetStories,
  rescheduleStory,
  'components-forms-input--forms',
  'components-forms-iconfield--clear',
  'components-surfaces-accordion--keyboard',
  'components-actions-button--primary',
  'components-forms-input--primary',
  'components-forms-select--searchable',
  'components-forms-multiselect--form-field',
  'components-overlays-dialog--default',
  'components-overlays-commandpalette--default',
  'components-forms-datepicker--default',
  'components-forms-timepicker--panel-de-hora',
  'components-forms-inputcount--dos-columnas',
  'components-overlays-drawer--selector-anidado',
  'components-overlays-popover--acciones',
  'experimental-imagecropper--default',
  'data-chart-card--menu-de-opciones',
  'patterns-authentication-unifiedaccess--access',
  'data-calendar--default',
  'data-calendar--exchange',
  'data-calendar--exchange-review',
  'data-calendar--resource-timeline',
  'data-calendar--resource-columns',
  'data-calendar--timeline',
  'data-calendar--series',
  'data-calendar--international',
  'data-calendar--year',
  'data-calendar--simultaneous',
  'data-calendar--scoped-templates',
  calendarOverflowStory,
  calendarBookingStory,
  calendarHoldStory,
  'data-calendareventeditor--default',
  'data-calendarnextsession--countdown',
]);
const matrices = [
  { platform: 'desktop', theme: 'dark', width: 1280, height: 800 },
  { platform: 'desktop', theme: 'light', width: 1280, height: 800 },
  { platform: 'desktop', theme: 'graphite', width: 1280, height: 800 },
  { platform: 'mobile', theme: 'dark', width: 390, height: 844 },
  { platform: 'mobile', theme: 'light', width: 390, height: 844 },
  { platform: 'mobile', theme: 'graphite', width: 390, height: 844 },
];
const failures = [];

if (calendarAudit && !storyIds.length) throw new Error('Missing Calendar stories.');
if (!calendarAudit && !['--smoke', '--a11y', '--visual'].includes(mode)) {
  throw new Error('Unknown mode ' + mode + '. Use --smoke, --a11y, --visual, --calendar or --calendar-widgets.');
}

if (mode === '--visual' || calendarAudit) {
  await mkdir(screenshotRoot, { recursive: true });
}

const server = await startStaticServer();
const browser = await chromium.launch({ headless: true });

try {
  if (process.env.STORYBOOK_CALENDAR_BENCHMARK === '1') {
    const { measureCalendarTimeline } = await import('./calendar-timeline-benchmark.mjs');
    await measureCalendarTimeline(browser,server.url,screenshotRoot);
  }
  for (const storyId of storyIds) {
    if (calendarAudit) {
      const previous = failures.length;
      await Promise.all(matrices.map(matrix => validateStory(browser, server.url, storyId, matrix)));
      console.log(storyId, failures.length - previous, 'issues');
      continue;
    }
    for (const matrix of matrices) {
      if (mode === '--a11y' && !criticalA11yStories.has(storyId)) {
        continue;
      }

      await validateStory(browser, server.url, storyId, matrix);
    }
  }
  if (mode === '--smoke') {
    for (const docsId of docsIds) {
      await validateTabbedDocs(browser, server.url, docsId);
    }
  }
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error('Storybook ' + mode.slice(2) + ' validation failed:');
  failures.forEach((failure) => console.error('- ' + failure));
  process.exit(1);
}

const validatedStories = mode === '--a11y' ? storyIds.filter((id) => criticalA11yStories.has(id)).length : storyIds.length;
console.log(
  'Storybook ' +
    mode.slice(2) +
    ' passed: ' +
    validatedStories +
    ' stories across ' +
    matrices.length +
    ' platform/theme matrices' +
    (mode === '--smoke' ? '; ' + docsIds.length + ' tabbed docs pages.' : '.'),
);

async function validateReads(page, storyId) {
  page.setDefaultTimeout(8000);
  if (storyId === tablePagesStory) {
    const filter = page.getByRole('textbox', { name: 'Buscar atleta' });
    await filter.fill('error');
    await page.getByText('No se pudo cargar el plantel.').waitFor();
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await page.getByText('No hay coincidencias').waitFor();
    await filter.fill('e');
    await filter.fill('sofia');
    await page.getByText('Sofía Martínez', { exact: true }).waitFor();
    await page.getByText('1 atleta', { exact: true }).waitFor();
    return;
  }
  const input = page.getByRole('combobox');
  const sheet = page.getByRole('dialog');
  const inputY = await sheet.count() ? (await input.boundingBox()).y : undefined;
  await page.addStyleTag({ content: ':focus-visible { box-shadow: var(--af-focus-ring); }' });
  await input.focus();
  await input.evaluate(async el => {
    const container = el.parentElement;
    await Promise.all(container.getAnimations().map(animation => animation.finished));
    if (getComputedStyle(el).boxShadow !== 'none' || getComputedStyle(container).boxShadow === 'none') {
      throw new Error('Autocomplete must have one focus ring around the search field.');
    }
  });
  await input.press('PageDown');
  await page.locator('[role="combobox"][aria-activedescendant]:not([aria-activedescendant$="-option-0"])').waitFor();
  await input.press('PageUp');
  await page.locator('[role="combobox"][aria-activedescendant$="-option-0"]').waitFor();
  if (!await input.evaluate(el => document.activeElement === el)) {
    throw new Error('Paging through suggestions must move the active option and keep the input focused.');
  }
  await page.getByRole('option').last().scrollIntoViewIfNeeded();
  await page.getByText(/30 de 30 resultados cargados/).waitFor({ state: 'attached' });
  await input.fill('error');
  await page.getByText('No se pudo consultar el catálogo.', { exact: true }).first().waitFor();
  if (inputY !== undefined && Math.abs((await input.boundingBox()).y - inputY) > 1) {
    throw new Error('The mobile search field moved while loading remote results.');
  }
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await page.getByText('Sin resultados', { exact: true }).first().waitFor();
  await input.fill('p');
  await input.fill('remo');
  await page.getByText('Remo con barra', { exact: true }).waitFor();
  if (await page.getByText('Press banca', { exact: true }).count()) {
    throw new Error('Results from a previous term remained visible.');
  }
}

async function validateSheet(page, mobile) {
  const trigger = page.getByRole('button', { name: 'Ver sesión' });
  const panel = page.getByRole('dialog');
  const open = async () => {
    await trigger.click({ timeout: 5000 });
    await panel.waitFor({ timeout: 3000 });
    await page.waitForFunction(() => !document.querySelector('[role=dialog]')?.getAnimations()
      .some(animation => animation.playState === 'running'), null, { timeout: 2500 });
  };
  await open();
  if (!mobile || mode !== '--smoke') return;
  const closed = async () => {
    await panel.waitFor({ state: 'detached', timeout: 3000 });
    await page.waitForFunction(() =>
      document.activeElement?.matches('af-story-mobile-sheet > af-button ion-button') &&
      document.activeElement.shadowRoot?.activeElement?.matches('button') &&
      document.body.style.overflow !== 'hidden', null, { timeout: 2000 });
  };
  await page.getByRole('button', { name: 'Ampliar panel' }).click({ timeout: 3000 });
  await page.waitForFunction(() => document.querySelector('[role=dialog]').offsetHeight > innerHeight * 0.85,
    null, { timeout: 2000 });
  await page.keyboard.press('Escape');
  await closed();
  await open();
  await panel.getByRole('button', { name: /Cerrar/ }).click({ timeout: 3000 });
  await closed();
  await open();
  const grip = panel.locator('af-mobile-sheet-handle');
  await grip.waitFor({ timeout: 3000 });
  const rect = await grip.boundingBox();
  await page.mouse.move(rect.x + 20, rect.y + 16);
  await page.mouse.down();
  await page.mouse.move(rect.x + 20, rect.y + 180, { steps: 8 });
  await page.mouse.up();
  await closed();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 790, height: 360 });
  await open();
  if (await panel.evaluate(el => getComputedStyle(el).animationName !== 'none')) {
    throw new Error('The sheet must respect reduced motion.');
  }
  await page.getByRole('textbox').fill('Fuerza', { timeout: 3000 });
  await page.waitForFunction(() => {
    const field = document.activeElement.getBoundingClientRect();
    const body = document.querySelector('[role=dialog] [class$="__body"], [role=dialog] .af-dialog__content')
      .getBoundingClientRect();
    return field.top >= body.top + 3 && field.bottom <= body.bottom - 3;
  }, null, { timeout: 2500 });
  await panel.getByRole('button', { name: 'Listo' }).click({ timeout: 3000 });
  await closed();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open();
}

async function validateStory(browserInstance, baseUrl, storyId, matrix) {
  const label = storyId + ' [' + matrix.platform + '/' + matrix.theme + ']';
  const context = await browserInstance.newContext({
    viewport: { width: matrix.width, height: matrix.height },
    colorScheme: matrix.theme === 'light' ? 'light' : 'dark',
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedResponses = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) {
      failedResponses.push(response.status() + ' ' + response.url());
    }
  });

  try {
    if (mode === '--smoke' && storyId === narrowChartStory) {
      await page.addInitScript(() => {
        const drawText = CanvasRenderingContext2D.prototype.fillText;
        window.argfitChartLabels = new Set();
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          window.argfitChartLabels.add(String(text));
          return drawText.call(this, text, ...args);
        };
      });
    }
    const checkLayout = mode === '--smoke' && layoutStories.has(storyId);
    const globals = 'theme:' + matrix.theme + ';platform:' + matrix.platform +
      (checkLayout ? ';spacing:compact;radius:rounded;borders:strong' : '');
    const url =
      baseUrl +
      '/iframe.html?id=' +
      storyId +
      '&viewMode=story&globals=' +
      encodeURIComponent(globals);
    const response = await page.goto(url, { waitUntil: calendarAudit ? 'domcontentloaded' : 'networkidle', timeout: 30_000 });

    if (!response?.ok()) {
      failures.push(label + ': HTTP ' + (response?.status() ?? 'unknown') + '.');
      return;
    }

    await page.locator('#storybook-root, #docs-root').first().waitFor({ state: 'attached', timeout: 15_000 });
    await page.waitForFunction(
      () => {
        const root = document.querySelector('#docs-root') ?? document.querySelector('#storybook-root');
        const token = getComputedStyle(document.documentElement)
          .getPropertyValue('--af-bg-main')
          .trim();
        return Boolean(root?.children.length && token);
      },
      undefined,
      { timeout: 15_000 },
    );
    await page.waitForFunction(() => {
      const phase = window.__STORYBOOK_PREVIEW__?.currentRender?.phase;
      return phase === 'finished' || phase === 'errored';
    }, undefined, { timeout: 15_000 });

    if (sheetStories.includes(storyId)) await validateSheet(page, matrix.platform === 'mobile');
    if (storyId === rescheduleStory && matrix.platform === 'mobile') {
      const activity = page.getByRole('button', { name: /Entrenamiento de campo/ });
      await activity.click({ timeout: 4000 });
      if (mode === '--smoke') {
        await page.getByRole('button', { name: 'Reprogramar' }).click({ timeout: 3000 });
        await page.getByRole('combobox', { name: /Inicio/ }).selectOption('10:00', { timeout: 3000 });
        await page.getByRole('button', { name: 'Guardar' }).click({ timeout: 3000 });
        await page.getByRole('button', { name: /Entrenamiento de campo, 10:00 .*11:30/ }).waitFor({ timeout: 3000 });
      }
    }
    if (storyId === suggestionsStory || storyId === tablePagesStory) {
      if (await page.evaluate(() => window.__STORYBOOK_PREVIEW__.currentRender.phase === 'errored')) {
        throw new Error('Reactive query story failed to load the requested results.');
      }
      if (mode === '--smoke') await validateReads(page, storyId);
    }

    if (storyId === 'components-forms-input--forms' &&
        await page.evaluate(() => window.__STORYBOOK_PREVIEW__.currentRender.phase === 'errored')) {
      failures.push(label + ': Signal Forms / Reactive Forms interaction failed.');
    }
    if (storyId === 'components-forms-iconfield--clear') {
      // Mirror the portal's global focus rule and check the actual focus owner.
      await page.addStyleTag({ content: ':focus-visible { box-shadow: var(--af-focus-ring); }' });
      const search = page.getByRole('textbox');
      await search.focus();
      await search.evaluate(async input => {
        const shell = input.closest('.af-icon-field__shell');
        await Promise.all(shell.getAnimations().map(animation => animation.finished));
        const style = getComputedStyle(input);
        if (style.boxShadow !== 'none' || style.outlineStyle !== 'none' ||
            getComputedStyle(shell).boxShadow === 'none') {
          throw new Error('IconField must show one focus ring around the shell.');
        }
        if (window.__STORYBOOK_PREVIEW__.currentRender.phase === 'errored') {
          throw new Error('IconField clear or focus restoration failed.');
        }
      });
    }

    if (storyId.startsWith('components-foundation-icon--')) {
      const icons = page.locator('#storybook-root af-icon');
      if (!await icons.count() || await icons.locator('ng-icon svg').count() !== await icons.count()) {
        failures.push(label + ': missing NgIcon definitions.');
      }
    }
    if (storyId === 'components-surfaces-accordion--keyboard') {
      if (await page.evaluate(() => window.__STORYBOOK_PREVIEW__.currentRender.phase === 'errored')) {
        failures.push(label + ': accordion keyboard interaction failed.');
      } else if (mode === '--smoke') {
        await validateAccordionMotion(page);
      }
    }

    const state = await page.evaluate(() => {
      const root = document.querySelector('#docs-root') ?? document.querySelector('#storybook-root');
      const visibleSurface =
        document.querySelector('[role="dialog"]') ?? root?.firstElementChild ?? root;
      const bounds = visibleSurface?.getBoundingClientRect();
      return {
        theme: document.documentElement.dataset['afTheme'],
        scheme: document.documentElement.dataset['theme'],
        platform: document.documentElement.dataset['afPlatform'],
        backgroundToken: getComputedStyle(document.documentElement)
          .getPropertyValue('--af-bg-main')
          .trim(),
        childCount: root?.children.length ?? 0,
        width: bounds?.width ?? 0,
        height: bounds?.height ?? 0,
      };
    });

    if (state.scheme !== (matrix.theme === 'light' ? 'light' : 'dark')) {
      failures.push(label + ': incorrect colour scheme ' + state.scheme);
    }
    if (state.theme !== 'argfit-' + matrix.theme) {
      failures.push(
        label +
          ': expected data-af-theme=argfit-' +
          matrix.theme +
          ', received ' +
          (state.theme ?? 'none') +
          '.',
      );
    }
    if (state.platform !== matrix.platform) {
      failures.push(
        label +
          ': expected data-af-platform=' +
          matrix.platform +
          ', received ' +
          (state.platform ?? 'none') +
          '.',
      );
    }
    if (checkLayout) {
      const { afSpacing, afRadius, afBorders } = await page.evaluate(() => document.documentElement.dataset);
      if (afSpacing !== 'compact' || afRadius !== 'rounded' || afBorders !== 'strong') {
        failures.push(label + ': story layout masked the global appearance settings.');
      }
      // Ionic radio groups always stack on mobile and have no layout input.
      if (matrix.platform === 'desktop' || storyId === 'data-dataview--default') {
        const layout = await page.locator('af-data-view [data-layout], af-radio-group [data-layout]')
          .first().getAttribute('data-layout', { timeout: 5000 });
        if (layout !== layoutStories.get(storyId)) {
          failures.push(label + ': unexpected component layout ' + layout);
        }
      }
    }
    if (!state.backgroundToken) {
      failures.push(label + ': --af-bg-main is missing.');
    }
    if (state.childCount === 0 || state.width < 1 || state.height < 1) {
      failures.push(label + ': Storybook canvas is empty.');
    }

    if (calendarAudit) {
      await page.evaluate(() => document.fonts.ready);
      if (await page.evaluate(() => window.__STORYBOOK_PREVIEW__.currentRender.phase === 'errored')) {
        failures.push(label + ': Storybook interaction failed.');
      }
    }

    if (mode === '--smoke' && storyId === narrowChartStory) {
      await page.waitForFunction(() => window.argfitChartLabels?.has('812'), undefined, { timeout: 10_000 });
      const rendered = await page.evaluate(() => [...window.argfitChartLabels]);
      if (!rendered.includes('Alto') || rendered.includes('23') || rendered.includes('Zona reducida')) {
        failures.push(label + ': narrow segments or regions render labels outside their bounds.');
      }
    }

    if (storyId === 'data-calendar--default') {
      const aligned = await page.locator('af-calendar').evaluate((calendar) => {
        const ticks = calendar.querySelectorAll('[class$="__axis-cell"]');
        const rows = calendar.querySelectorAll('[class$="__hour"]');
        return ticks.length > 1 && Array.from(ticks).every((tick, i) =>
          rows[i] && Math.abs(tick.getBoundingClientRect().top - rows[i].getBoundingClientRect().top) < 1,
        );
      });
      if (!aligned) failures.push(label + ': hourly lines do not match the time axis.');
    }

    if (storyId === 'data-calendar--exchange' && mode === '--smoke') {
      page.setDefaultTimeout(7_000);
      const buttons = page.locator('[data-slot=exchange] af-button');
      const dialog = page.getByRole('dialog');
      const confirm = dialog.locator('footer af-button').last();
      await buttons.nth(1).click();
      const download = page.waitForEvent('download');
      await confirm.click();
      const file = JSON.parse(await readFile(await (await download).path(), 'utf8'));
      if (file.version !== 1 || !file.events.length) throw new Error('Missing Calendar export.');
      await buttons.first().click();
      const upload = (data) => dialog.locator('input[type=file]').setInputFiles({
        name: 'sesiones.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
      });
      await upload(file);
      await dialog.getByText(/Duplicados omitidos/).waitFor();
      if (await confirm.locator('button').first().isEnabled())
        throw new Error('Duplicate-only import should not be actionable.');
      await dialog.locator('.file af-button').click();
      await upload({...file, events: [{...file.events[0], id:'import-1', title:'Sesión importada',
        start:'15:00', end:'16:00'}]});
      await dialog.getByText('Sesión importada').waitFor();
      await confirm.click();
      await buttons.last().click();
      await dialog.getByText('8 eventos', {exact:true}).waitFor();
      if (matrix.platform === 'mobile') {
        await page.setViewportSize({width:640,height:320});
        await dialog.evaluate(el => el.getAnimations({subtree:true}).forEach(a => a.finish()));
        const rect = await confirm.boundingBox();
        if (!rect || rect.y + rect.height > 320) throw new Error('Print action clipped in landscape.');
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
    }

    if (storyId === 'data-calendar--resource-timeline' && mode === '--smoke') {
      page.setDefaultTimeout(6_000);
      const timeline = page.locator('[data-slot=timeline]');
      const fold = timeline.getByRole('button', { name: /Predio norte/ });
      const card = timeline.locator('[data-slot=event]').filter({ hasText: 'Trabajo táctico' });
      await fold.click();
      await card.waitFor({ state: 'detached' });
      await fold.click();
      await card.press('Enter');
      await card.press('ArrowDown');
      await card.press('Enter');
      await timeline
        .locator('[data-slot=event][data-resource=sintetico]')
        .filter({ hasText: 'Trabajo táctico' })
        .waitFor();
      await card.press('F2');
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      await timeline.locator('button[data-scale=week]').click();
      await timeline.locator('button[data-layout=date-first]').click();
      await timeline.locator('.tick[data-date="2026-08-12"]').first().waitFor();
      await timeline.locator('button[data-layout=resource-first]').click();
      if (await timeline.evaluate((el) => el.scrollWidth > el.clientWidth + 2))
        failures.push(label + ': page overflow.');
    }

    if (storyId === 'data-calendar--series') {
      page.setDefaultTimeout(8_000);
      const card = page.locator('[data-slot="event"]').filter({ hasText: 'Movilidad' });
      if (mode === '--visual' || calendarAudit) {
        await page.screenshot({path:resolve(screenshotRoot,storyId + '-grid-' + matrix.platform + '-' + matrix.theme + '.png'),fullPage:true});
      }
      await card.click();
      const detail = page.getByRole('dialog', {name:'Movilidad'});
      await detail.getByLabel('Alcance de la eliminación').selectOption('this-and-following');
      await detail.getByRole('button',{name:'Editar'}).click();
      const editor = page.locator('af-calendar-event-editor');
      await editor.getByLabel('Alcance del cambio').selectOption('all');
      await editor.getByRole('status').filter({hasText:'2026-08-13'}).waitFor();
      const save = editor.getByRole('button',{name:'Guardar'});
      if (await save.isEnabled()) failures.push(label + ': hidden occurrence conflict not blocked.');
      if (mode === '--smoke') {
        await editor.getByLabel('Alcance del cambio').selectOption('this');
        await save.click();
        await editor.getByText(/La sala aún no está confirmada/).waitFor();
        await editor.getByRole('button',{name:'Cancelar'}).click();
        await page.getByRole('button',{name:'Crear',exact:true}).click();
        await editor.getByLabel('Repetición').selectOption('FREQ=WEEKLY');
        await editor.getByRole('button',{name:'Crear',exact:true}).click();
        await editor.waitFor({state:'hidden'});
      }
    }

    if (storyId === 'data-calendar--international' && mode === '--smoke') {
      page.setDefaultTimeout(8_000);
      const card = page.locator('[data-slot="event"]').filter({ hasText: 'اللياقة' });
      const first = await card.boundingBox();
      if (!first) throw new Error('RTL keyboard event is not visible.');
      await card.press('Enter');
      await card.press('ArrowLeft');
      // The focus animation alone can shift the card by a fraction of a pixel.
      // Check both the announced day (Sunday to Monday) and the column in one frame.
      await page.waitForFunction(({ x, width }) => Array.from(document.querySelectorAll('[data-slot="event"]'))
        .some(el => el.textContent.includes('اللياقة') &&
          el.getAttribute('aria-label')?.includes('الاثنين') &&
          el.getBoundingClientRect().left < x - width / 2),
        first, { timeout: 3000 });
      await card.press('Escape');
      await card.click();
      const detail = page.getByRole('dialog',{name:'اللياقة'});
      await detail.getByText('America/New_York').waitFor();
      await detail.getByText('Europe/Madrid').waitFor();
      await page.keyboard.press('Escape');
      await detail.waitFor({state:'hidden'});
    }

    if (storyId === 'data-calendar--year' && mode === '--smoke') {
      page.setDefaultTimeout(8_000);
      const date = page.locator('[data-slot="year"] button[data-date="2026-08-12"]:enabled');
      await date.press('ArrowRight');
      await page.locator('button[data-date="2026-08-13"]:focus').waitFor();
      await page.keyboard.press('Enter');
      await page.locator('af-calendar[data-view="day"]').waitFor();
    }

    if (storyId === 'data-calendar--simultaneous' && mode === '--smoke') {
      page.setDefaultTimeout(8_000);
      const selection = page.locator('[data-slot="selection"] button').first();
      if (matrix.platform === 'mobile') {
        const group = page.locator('button[data-slot="overlap"][data-count="3"]');
        await selection.click();
        await group.click();
        const list = page.locator('[data-slot="overlap-list"]');
        await list.getByText('Rutina de movilidad').click();
        await list.getByText('Control médico').click();
        await list.locator('button[aria-pressed=true]').nth(1).waitFor();
        await page.keyboard.press('Escape');
        await group.and(page.locator(':focus')).waitFor();
        await selection.click();
        await group.click();
        await list.getByText('Entrenamiento de fuerza').click();
        await page.getByRole('dialog', { name: 'Entrenamiento de fuerza', exact: true }).waitFor();
      } else {
        const card = page.locator('[data-slot="event"]').filter({ hasText: 'Rutina de movilidad' });
        await card.focus();
        await page.locator('[data-slot="preview"]').waitFor();
        await card.click({ modifiers: ['Control'] });
        await card.and(page.locator('[data-selected="true"]')).waitFor();
        await card.press('Shift+F10');
        const actions = page.locator('[data-slot="actions"]');
        await actions.waitFor();
        const aligned = await actions.evaluate((el) => {
          const panel = el.getBoundingClientRect();
          const host = el.closest('af-calendar').getBoundingClientRect();
          return panel.left >= host.left && panel.right <= host.right &&
            panel.top >= host.top && panel.bottom <= host.bottom;
        });
        if (!aligned) failures.push(label + ': actions overflow the calendar.');
        await page.keyboard.press('Escape');
        await card.and(page.locator(':focus')).waitFor();
      }
    }

    if (storyId === calendarBookingStory || storyId === calendarHoldStory) {
      page.setDefaultTimeout(8_000);
      await page.getByRole('button', { name: 'Crear', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('combobox', { name: /Inicio/i }).selectOption('10:00');
      await dialog.getByRole('combobox', { name: /Duración/i }).selectOption('60');
      if (mode === '--smoke' && storyId === calendarHoldStory) {
        const coach = dialog.getByText('Entrenadora', { exact: true });
        await coach.click();
        await dialog.getByText(/No se pudo consultar la agenda/).waitFor();
        await dialog.getByRole('button', { name: 'Reintentar' }).click();
        await dialog.getByText(/Disponibilidad para todos/).waitFor();
        await coach.click();
      }
      await dialog.getByText('Pulsómetros', { exact: true }).click();
      const units = dialog.getByRole('spinbutton');
      await units.fill('6');
      await dialog.getByText(/Faltan 2 de 6/).waitFor();
      await units.focus();
      const singleRing = await units.evaluate((input) => {
        const inner = getComputedStyle(input);
        const frame = getComputedStyle(input.parentElement);
        return input.matches(':focus') && inner.outlineStyle === 'none' &&
          inner.boxShadow === 'none' && frame.boxShadow !== 'none';
      });
      if (!singleRing) failures.push(label + ': quantity focus must appear only on the AfInput frame.');
      const submit = dialog.getByRole('button', { name: 'Crear', exact: true });
      if (await submit.isEnabled()) failures.push(label + ': insufficient capacity did not block submit.');
      if (mode === '--smoke' || storyId === calendarHoldStory) {
        await units.fill('4');
        if (storyId === calendarHoldStory && mode === '--smoke') {
          await submit.click();
          await dialog.getByText(/Otro equipo acaba de reservar/).waitFor();
          await dialog.getByRole('button', { name: 'Retener' }).click();
          await dialog.getByRole('timer').waitFor();
        }
        if (mode === '--smoke') {
          await submit.click();
          await dialog.waitFor({ state: 'hidden' });
        }
      }
      if (mode === '--visual' || calendarAudit) {
        if (storyId === calendarHoldStory) {
          await dialog.getByRole('button', { name: 'Retener' }).waitFor();
        }
        // Espera a que el navegador notifique el cambio de altura del panel de disponibilidad.
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const visible = await units.evaluate((input) => {
          const field = input.parentElement.getBoundingClientRect();
          const body = input.closest('.af-calendar-event-editor__body').getBoundingClientRect();
          return field.top >= body.top && field.bottom <= body.bottom;
        });
        if (!visible) failures.push(label + ': the availability panel clips the quantity field.');
      }
    }

    if (mode === '--smoke' && storyId === calendarOverflowStory) {
      // Keyboard-generated clicks on native disclosures require trusted browser events.
      const allDay = page.locator('summary').filter({ hasText: '+12 más' });
      const hiddenEvent = page.getByRole('button', { name: /Actividad 15/ });
      await allDay.press('Enter', { timeout: 8_000 });
      await hiddenEvent.waitFor({ state: 'visible', timeout: 8_000 });
      await hiddenEvent.press('Escape');
      await allDay.and(page.locator(':focus')).waitFor({ timeout: 8_000 });
      await hiddenEvent.waitFor({ state: 'hidden', timeout: 8_000 });
      const outside = page.locator('summary').filter({ hasText: 'Después de las 22:00 (1)' });
      await outside.press('Enter', { timeout: 8_000 });
      const overnight = page.getByRole('button', { name: /Sesión nocturna.*23:45.*01:45/ });
      await overnight.waitFor({ state: 'visible', timeout: 8_000 });
      await page.keyboard.press('Tab');
      if (!await overnight.evaluate((element) => element === document.activeElement)) {
        failures.push(label + ': the event outside the grid is not reachable by keyboard.');
      }
      await page.keyboard.press('Enter');
      await page.getByRole('dialog', { name: 'Sesión nocturna', exact: true })
        .waitFor({ state: 'visible', timeout: 8_000 });
    }

    if (mode === '--a11y' || calendarAudit) {
      const axeTarget = (await page.locator('[role="dialog"]').count())
        ? '[role="dialog"]'
        : (await page.locator('#docs-root').count()) ? '#docs-root' : '#storybook-root';
      const results = await new AxeBuilder({ page }).include(axeTarget).analyze();
      const blocking = results.violations.filter((violation) =>
        ['serious', 'critical'].includes(violation.impact ?? ''),
      );
      blocking.forEach((violation) =>
        failures.push(
          label +
            ': axe ' +
            violation.id +
            ' (' +
            violation.impact +
            ') — ' +
            violation.help +
            '. ' +
            violation.nodes
              .map((node) => node.target.join(' ') + ': ' + node.failureSummary)
              .join(' | '),
        ),
      );
    }

    if (mode === '--visual' || calendarAudit) {
      await page.screenshot({
        path: resolve(
          screenshotRoot,
          storyId + '-' + matrix.platform + '-' + matrix.theme + '.png',
        ),
        fullPage: true,
      });
      if (storyId === 'data-calendar--simultaneous' && matrix.platform === 'mobile') {
        await page.locator('[data-slot="overlap"]').click({ timeout: 8_000 });
        await page.locator('[data-slot="overlap-list"]').waitFor({ timeout: 8_000 });
        await page.screenshot({
          path: resolve(screenshotRoot, storyId + '-list-mobile-' + matrix.theme + '.png'),
          fullPage: true,
        });
      }
    }

    if (calendarAudit && matrix.platform === 'mobile') {
      if (storyId === calendarHoldStory) {
        // Simula el espacio que queda sobre el teclado virtual.
        await page.setViewportSize({ width: matrix.width, height: 480 });
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const visible = await page.getByRole('spinbutton').evaluate(input => {
          const box = input.parentElement.getBoundingClientRect();
          const body = input.closest('.af-calendar-event-editor__body').getBoundingClientRect();
          const sheet = input.closest('[role=dialog]').getBoundingClientRect();
          return sheet.bottom <= innerHeight + 1 && box.top >= body.top && box.bottom <= body.bottom;
        });
        if (!visible) failures.push(label + ': booking sheet is clipped at 480px height.');
      }
      await page.setViewportSize({ width: 320, height: 680 });
      const issues = await page.evaluate(() => {
        const problems = [];
        if (document.documentElement.scrollWidth > innerWidth) problems.push('page overflow');
        for (const el of document.querySelectorAll(
          'af-calendar, .af-calendar-mobile__views, .af-calendar-mobile__top, .af-calendar-mobile__picker, ' +
          '.af-calendar-mobile__strip, .af-calendar-mobile__body, [role=dialog], af-calendar-timeline, [data-slot=selection]',
        )) {
          if (el.scrollWidth > el.clientWidth + 2) problems.push(el.className + ' overflow');
        }
        for (const bar of document.querySelectorAll('.af-calendar-mobile__views')) {
          if (!bar.querySelector('[aria-pressed=true]')) problems.push('missing active view');
        }
        return problems;
      });
      for (const issue of issues) failures.push(label + ' at 320px: ' + issue);
    }

    consoleErrors.forEach((error) => failures.push(label + ': console error — ' + error));
    failedResponses.forEach((error) => failures.push(label + ': failed response — ' + error));
  } catch (error) {
    failures.push(label + ': ' + (error instanceof Error ? error.message : String(error)));
  } finally {
    await context.close();
  }
}

async function validateTabbedDocs(browserInstance, baseUrl, docsId) {
  const label = docsId + ' [docs tabs]';
  const context = await browserInstance.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  try {
    await page.goto(baseUrl + '/?path=/docs/' + docsId, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    });
    const preview = page.frameLocator('iframe');
    const tabs = preview.locator('.af-doc-tabs');
    await tabs.waitFor({ state: 'visible', timeout: 15_000 });
    const values = await tabs.locator('.af-doc-tabs__input').evaluateAll((inputs) =>
      inputs.map((input) => input.getAttribute('value')).filter(Boolean),
    );

    for (const value of values) {
      await tabs.locator(`.af-doc-tabs__tab[data-tab="${value}"]`).click();
      const checked = await tabs.locator(`.af-doc-tabs__input[value="${value}"]`).isChecked();
      const visiblePanels = await tabs.locator('.af-doc-tabs__panel').evaluateAll((panels) =>
        panels
          .filter((panel) => getComputedStyle(panel).display !== 'none')
          .map((panel) => panel.getAttribute('data-tab')),
      );
      if (!checked || visiblePanels.length !== 1 || visiblePanels[0] !== value) {
        failures.push(
          label + ': tab ' + value + ' did not expose its matching panel; received ' +
            JSON.stringify({ checked, visiblePanels }) + '.',
        );
      }
    }
  } catch (error) {
    failures.push(label + ': ' + (error instanceof Error ? error.message : String(error)));
  } finally {
    await context.close();
  }
}

async function validateAccordionMotion(page) {
  const group = page.locator('af-accordion');
  // The keyboard story finishes with the last panel open. Inspect the actual
  // animation timeline at a fixed fraction, independent of the runner's speed.
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await group.evaluate(async (root, reduced) => {
      const trigger = root.querySelector('button[aria-expanded="true"]');
      const icon = trigger.querySelector('ng-icon[class$="__chevron"]');
      const region = document.getElementById(trigger.getAttribute('aria-controls'));
      await Promise.all(root.getAnimations({ subtree: true }).map(a => a.finished));
      const height = region.offsetHeight;
      for (const opening of [false, true]) {
        trigger.click();
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const slide = region.getAnimations({ subtree: true }).find(a => a instanceof CSSAnimation);
        const turn = icon.getAnimations().find(a => a.transitionProperty === 'transform');
        if (reduced) {
          if (slide || turn) throw new Error('Accordion ignored reduced motion.');
        } else {
          if (!slide || !turn) throw new Error('Missing accordion slide or chevron rotation.');
          slide.pause();
          slide.currentTime = slide.effect.getTiming().duration * 0.25;
          if (region.offsetHeight <= 0 || region.offsetHeight >= height) {
            throw new Error('Accordion did not interpolate panel height.');
          }
          slide.finish();
          await turn.finished;
        }
        if (region.inert === opening || region.offsetHeight !== (opening ? height : 0)) {
          throw new Error('Accordion visibility and accessibility state disagree.');
        }
      }

      if (reduced) {
        const closed = root.querySelector('button[aria-expanded="false"] ng-icon[class$="__chevron"]');
        const original = root.getAttribute('dir');
        root.setAttribute('dir', 'rtl');
        const rotation = new DOMMatrix(getComputedStyle(closed).transform);
        if (original === null) root.removeAttribute('dir');
        else root.setAttribute('dir', original);
        if (rotation.a !== -1) throw new Error('Collapsed chevron did not mirror in RTL.');
      } else {
        trigger.click();
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        trigger.click();
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        await Promise.all(root.getAnimations({ subtree: true }).map(a => a.finished));
        if (region.inert || region.offsetHeight !== height || region.childElementCount !== 1) {
          throw new Error('Rapid reopening left a missing or duplicate panel.');
        }
      }
    }, reducedMotion === 'reduce');
  }
}

async function startStaticServer() {
  const serverInstance = createServer(async (request, response) => {
    const rawPath = new URL(request.url ?? '/', 'http://localhost').pathname;
    const relativePath = rawPath === '/' ? 'index.html' : decodeURIComponent(rawPath.slice(1));
    const filePath = resolve(buildRoot, normalize(relativePath));

    if (
      filePath !== buildRoot &&
      !filePath.startsWith(buildRoot + '\\') &&
      !filePath.startsWith(buildRoot + '/')
    ) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    try {
      const fileStat = await stat(filePath);
      const resolvedFile = fileStat.isDirectory() ? resolve(filePath, 'index.html') : filePath;
      const body = await readFile(resolvedFile);
      response.writeHead(200, { 'content-type': mimeType(resolvedFile) });
      response.end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });

  await new Promise((resolveListen) => serverInstance.listen(0, '127.0.0.1', resolveListen));
  const address = serverInstance.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not start Storybook validation server.');
  }

  return {
    url: 'http://127.0.0.1:' + address.port,
    close: () =>
      new Promise((resolveClose, rejectClose) =>
        serverInstance.close((error) => (error ? rejectClose(error) : resolveClose())),
      ),
  };
}

function mimeType(filePath) {
  return (
    {
      '.css': 'text/css',
      '.html': 'text/html',
      '.ico': 'image/x-icon',
      '.js': 'text/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.woff2': 'font/woff2',
    }[extname(filePath)] ?? 'application/octet-stream'
  );
}
