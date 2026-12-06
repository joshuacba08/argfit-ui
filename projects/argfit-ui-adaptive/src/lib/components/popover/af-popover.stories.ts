import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { moduleMetadata } from '@storybook/angular-vite';
import { AfPopoverContentDirective, AfPopoverTriggerDirective } from './af-popover-slots.directive';

import { AfButtonComponent } from '../button/af-button.component';
import { AfPopoverComponent } from './af-popover.component';

const meta: Meta<AfPopoverComponent> = {
  title: 'Components/Overlays/Popover',
  component: AfPopoverComponent,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [AfButtonComponent, AfPopoverContentDirective, AfPopoverTriggerDirective] })],
  parameters: {
    argfit: {
      category: 'Overlays',
      importName: 'AfPopover',
      useWhen: ['Para acciones o información breve relacionada con un elemento concreto.'],
      avoidWhen: ['Para tareas largas o modales; usa AfDrawer o AfDialog.'],
      platforms: ['desktop', 'mobile'],
      tokens: ["--af-bg-surface","--af-border"],
      related: ["AfTooltip","AfDrawer"],
    },
    docs: { description: { component: 'Overlay contextual que se ajusta a su contenido. En la variante actions cada botón ocupa la fila completa y alinea su contenido al inicio.' } },
  },
  argTypes: {
    open: { control: 'boolean' },
    placement: { control: 'select', options: ['top', 'bottom', 'bottom-start', 'bottom-end', 'left', 'right'] },
    tone: { control: 'select', options: ['neutral', 'primary'] },
    variant: { control: 'select', options: ['default', 'actions'] },
  },
  render: (args) => ({
    props: args,
    template: `
      <af-popover [open]="open" [title]="title" [placement]="placement" [tone]="tone" [variant]="variant ?? 'default'" (openChange)="openChange($event)">
        <ng-template afPopoverTrigger><span>Abrir acciones</span></ng-template>
        <ng-template afPopoverContent>
          <div style="min-width:15rem">
            <af-button variant="ghost" icon="calendar">Editar horario</af-button>
            <af-button variant="ghost" icon="copy">Duplicar sesión</af-button>
          </div>
        </ng-template>
      </af-popover>`,
  }),
};

export default meta;
type Story = StoryObj<AfPopoverComponent>;

export const Default: Story = {
  args: {
    open: true,
    title: 'Acciones del jugador',
    placement: 'bottom',
    openChange: fn(),
  },
};

export const Closed: Story = {
  args: { ...Default.args, open: false },
};

export const Acciones: Story = {
  args: { ...Default.args, placement: 'bottom-start', variant: 'actions' },
  play: async ({ canvas }) => {
    const dialog = canvas.getByRole('dialog', { name: 'Acciones del jugador' });
    await waitFor(async () => {
      const [edit, copy] = dialog.querySelectorAll<HTMLElement>('af-button');
      if (!edit || !copy) throw new Error('Faltan las acciones del popover.');
      await expect(dialog).toBeVisible();
      await expect(edit).toBeVisible();
      await expect(copy).toBeVisible();
      await expect(dialog.clientWidth).toBeGreaterThan(240);
      await expect(edit.getBoundingClientRect().left).toBe(copy.getBoundingClientRect().left);
      const firstControl = edit.querySelector('button, ion-button');
      const secondControl = copy.querySelector('button, ion-button');
      if (!firstControl || !secondControl) throw new Error('Faltan los controles interactivos.');
      await expect(firstControl.getBoundingClientRect().width).toBe(edit.getBoundingClientRect().width);
      await expect(secondControl.getBoundingClientRect().width).toBe(firstControl.getBoundingClientRect().width);
    }, { timeout: 5_000 });
  },
};
