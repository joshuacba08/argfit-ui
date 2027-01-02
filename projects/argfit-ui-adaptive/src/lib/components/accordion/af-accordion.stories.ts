import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, waitFor } from 'storybook/test';

import { AfAccordionPanelDirective } from './af-accordion-panel.directive';
import { AfAccordionComponent } from './af-accordion.component';

const items = [
  { id: 'profile', label: 'Perfil deportivo', description: 'Posición, dorsal y características.' },
  { id: 'availability', label: 'Disponibilidad', description: 'Lesiones, restricciones y minutos.' },
  { id: 'contract', label: 'Contrato', description: 'Vigencia y condiciones administrativas.' },
];

const meta: Meta<AfAccordionComponent> = {
  title: 'Components/Surfaces/Accordion',
  component: AfAccordionComponent,
  tags: ['autodocs'],
  args: {
    items,
    expandedIds: ['profile'],
    multiple: false,
    density: 'comfortable',
    disabled: false,
    ariaLabel: 'Ficha deportiva',
    expandedChange: fn(),
    itemToggle: fn(),
  },
  parameters: {
    argfit: {
      category: 'Surfaces',
      importName: 'AfAccordion',
      useWhen: ['Para revelar detalles de varias secciones sin mostrar todo simultáneamente.'],
      avoidWhen: ['Para cambiar entre vistas independientes; usa AfTabs.'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-bg-surface', '--af-border-soft', '--af-border-focus', '--af-duration-normal', '--af-motion-ease', '--af-primary'],
      related: ['AfTabs', 'AfPanel'],
    },
    docs: {
      description: {
        component: 'Secciones con expansión simple o múltiple. El consumidor actualiza expandedIds al aceptar expandedChange. Usa ariaLabel para distinguir los grupos. Tab recorre las cabeceras habilitadas. Las flechas verticales recorren el grupo de forma circular, Inicio y Fin van a los extremos. Intro o Espacio alternan la sección. La flecha gira al abrir o cerrar. El contenido se desactiva al cerrar y se desmonta al terminar la animación. Con movimiento reducido, la transición se omite.',
      },
    },
  },
  argTypes: {
    multiple: { control: 'boolean' },
    density: { control: 'select', options: ['compact', 'comfortable'] },
    disabled: { control: 'boolean' },
  },
  render: (args) => ({
    moduleMetadata: { imports: [AfAccordionPanelDirective] },
    props: args,
    template: `<af-accordion [items]="items" [expandedIds]="expandedIds" [multiple]="multiple"
      [ariaLabel]="ariaLabel" [density]="density" [disabled]="disabled"
      (expandedChange)="expandedIds = $event; expandedChange($event)" (itemToggle)="itemToggle($event)">
      <ng-template afAccordionPanel="profile">Mediocampista · Dorsal 8 · Pie derecho</ng-template>
      <ng-template afAccordionPanel="availability">Disponible para la sesión del viernes. Máximo 60 minutos.</ng-template>
      <ng-template afAccordionPanel="contract">Vigente hasta el 30 de junio de 2028.</ng-template>
    </af-accordion>`,
  }),
};

export default meta;
type Story = StoryObj<AfAccordionComponent>;

export const Default: Story = {};

export const Multiple: Story = {
  args: { multiple: true, expandedIds: ['profile', 'availability'] },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const Keyboard: Story = {
  args: { items: [items[0], { ...items[1], disabled: true }, items[2]] },
  play: async ({ canvas, userEvent }) => {
    const [first, skipped, last] = canvas.getAllByRole('button');
    await expect(skipped).toBeDisabled();
    first.focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(last).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(last).toHaveAttribute('aria-expanded', 'true'));
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}');
    await expect(first).toHaveFocus();
  },
};
