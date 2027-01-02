import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { MobileSheetExample } from '../mobile-sheet.example';
import { AfButtonComponent } from '../button/af-button.component';
import { AfDatePickerComponent } from '../date-picker/af-date-picker.component';
import { AfSelectComponent } from '../select/af-select.component';
import { AfTimePickerComponent } from '../time-picker/af-time-picker.component';
import { AfDrawerComponent } from './af-drawer.component';

const meta: Meta<AfDrawerComponent> = {
  title: 'Components/Overlays/Drawer',
  component: AfDrawerComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Overlays',
      importName: 'AfDrawer',
      useWhen: ['Para tareas secundarias que necesitan contexto sin abandonar la pantalla.'],
      avoidWhen: ['Para confirmaciones breves; usa AfDialog.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfDialog","AfPopover"],
    },
    docs: { description: { component: 'Panel modal adaptativo que entra desde un borde. Si contiene un selector abierto, Escape cierra primero el selector y devuelve el foco a su campo.' } },
  },
  argTypes: {
    sheetHeights: { control: 'object', description: 'Alturas móviles entre 0 (excluido) y 1. Sin valores, la altura se adapta al contenido.' },
    open: { control: 'boolean' },
    placement: { control: 'select', options: ['start', 'end', 'bottom'] },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-drawer [sheetHeights]="sheetHeights" [open]="open" [title]="title" [description]="description" [placement]="placement" [size]="size" (openChange)="openChange($event)"><p>Contenido de filtros proyectado por la aplicación.</p></af-drawer>`,
  }),
};

export default meta;
type Story = StoryObj<AfDrawerComponent>;

export const Default: Story = {
  args: {
    open: true,
    sheetHeights: [],
    title: 'Filtros de jugadores',
    description: 'Refina la plantilla por posición y disponibilidad.',
    placement: 'end',
    openChange: fn(),
  },
};

export const Closed: Story = {
  args: { open: false },
};

export const SelectorAnidado: Story = {
  decorators: [moduleMetadata({ imports: [AfButtonComponent, AfTimePickerComponent, AfDatePickerComponent, AfSelectComponent] })],
  args: { ...Default.args, title: 'Editar sesión', openChange: fn() },
  render: (args) => ({
    props: args,
    template: `
      <af-button (pressed)="open = true">Abrir editor</af-button>
      <af-drawer [open]="open" [title]="title" [closeOnEscape]="true" (openChange)="open = $event; openChange($event)">
        <af-time-picker label="Hora" value="17:30" />
        <af-date-picker label="Fecha" />
        <af-select label="Tipo" [options]="[{ label: 'Entrenamiento', value: 'training' }]" />
      </af-drawer>
    `,
  }),
  play: async ({ args, canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const page = within(document.body);
    const desktop = document.documentElement.dataset['afPlatform'] === 'desktop';
    const field = page.getByRole(desktop ? 'combobox' : 'button', { name: 'Hora', exact: true });
    await userEvent.click(field);
    const selector = await page.findByRole('dialog', { name: 'Hora', exact: true }, { timeout: 5_000 });
    await waitFor(async () => expect(selector).toBeVisible(), { timeout: 5_000 });
    if (!desktop) {
      await waitFor(async () => expect(selector.contains(document.activeElement)).toBe(true));
    }
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      await expect(page.queryByRole('dialog', { name: 'Hora', exact: true })).not.toBeInTheDocument();
      await expect(field).toHaveFocus();
    });
    await expect(page.getByRole('dialog', { name: 'Editar sesión' })).toBeVisible();
    await expect(args.openChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      await expect(args.openChange).toHaveBeenCalledWith(false);
      await expect(page.queryByRole('dialog', { name: 'Editar sesión' })).not.toBeInTheDocument();
    });
    const reopen = canvasElement.querySelector<HTMLElement>('af-button button, af-button ion-button');
    if (!reopen) throw new Error('No se encontró el control para reabrir el drawer.');
    await userEvent.click(reopen);
    await waitFor(async () => expect(page.getByRole('dialog', { name: 'Editar sesión' })).toBeVisible());
    if (desktop) {
      for (const name of ['Fecha', 'Tipo']) {
        const trigger = page.getByRole('combobox', { name, exact: true });
        await userEvent.click(trigger);
        await waitFor(async () => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
        await userEvent.keyboard('{Escape}');
        await waitFor(async () => {
          await expect(trigger).toHaveAttribute('aria-expanded', 'false');
          await expect(trigger).toHaveFocus();
        });
        await expect(args.openChange).toHaveBeenCalledTimes(1);
      }
    }
  },
};

export const MobileSheet: Story = {
  name: 'Hoja de altura variable',
  decorators: [moduleMetadata({ imports: [MobileSheetExample] })],
  args: { sheetHeights: [0.55, 0.92] },
  parameters: {
    docs: { description: { story: 'En móvil, desliza el tirador o pulsa su flecha para ajustar la altura. Desde la altura mínima desliza hacia abajo para solicitar el cierre. También puedes usar Cerrar o Escape. La aplicación controla open y puede rechazar el cierre.' } },
  },
  render: (args) => ({
    props: args,
    template: '<af-story-mobile-sheet [heights]="sheetHeights" [drawer]="true" />',
  }),
};
