import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';

import { MobileSheetExample } from '../mobile-sheet.example';
import { AfButtonComponent } from '../button/af-button.component';
import { AfDialogFooterDirective } from './af-dialog-slots.directive';
import { AfDialogComponent } from './af-dialog.component';

const meta: Meta<AfDialogComponent> = {
  title: 'Components/Overlays/Dialog',
  component: AfDialogComponent,
  tags: ['autodocs'],
  decorators: [moduleMetadata({ imports: [AfButtonComponent, AfDialogFooterDirective] })],
  parameters: {
    argfit: {
      category: 'Overlays',
      importName: 'AfDialog',
      useWhen: ['focused confirmation or editing flow', 'accessible modal content'],
      avoidWhen: ['persistent page content', 'non-blocking contextual feedback'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-bg-elevated', '--af-shadow-lg', '--af-radius-xl'],
      related: ['AfButton', 'AfInlineMessage'],
    },
    docs: {
      description: { component: 'Accessible modal dialog with desktop and mobile presentations.' },
    },
  },
  argTypes: {
    sheetHeights: { control: 'object', description: 'Alturas móviles entre 0 (excluido) y 1. Sin valores, la altura se adapta al contenido.' },
    size: { control: 'select', options: ['sm', 'md', 'lg', 'xl', 'fullscreen'] },
    tone: { control: 'select', options: ['neutral', 'info', 'success', 'danger'] },
    mobilePresentation: { control: 'select', options: ['sheet', 'fullscreen'] },
  },
  render: (args) => ({
    props: args,
    template: `<af-dialog [sheetHeights]="sheetHeights" [open]="open" [title]="title" [description]="description" [size]="size" [tone]="tone" [mobilePresentation]="mobilePresentation" [dismissible]="dismissible">
      <p>La sesión contiene cambios sin publicar.</p>
      <div afDialogFooter class="af-story-row"><af-button variant="secondary">Cancelar</af-button><af-button>Publicar</af-button></div>
    </af-dialog>`,
  }),
};

export default meta;
type Story = StoryObj<AfDialogComponent>;
export const Default: Story = {
  args: {
    open: true,
    sheetHeights: [],
    title: 'Publicar entrenamiento',
    description: 'Confirma los datos antes de continuar.',
    size: 'md',
    tone: 'neutral',
    mobilePresentation: 'sheet',
    dismissible: true,
  },
};
export const Danger: Story = {
  args: {
    ...Default.args,
    title: 'Eliminar sesión',
    description: 'Esta acción no se puede deshacer.',
    tone: 'danger',
    size: 'sm',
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
    template: '<af-story-mobile-sheet [heights]="sheetHeights" [drawer]="false" />',
  }),
};
