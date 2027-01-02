import type { Meta, StoryObj } from '@storybook/angular-vite';
import { expect, fn, userEvent } from 'storybook/test';
import { AfButtonComponent } from './af-button.component';

const meta: Meta<AfButtonComponent> = {
  title: 'Components/Actions/Button',
  component: AfButtonComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Actions',
      importName: 'AfButton',
      useWhen: ['triggering a user action', 'submitting or cancelling a flow'],
      avoidWhen: ['navigation that should remain a link', 'non-interactive labels'],
      platforms: ['desktop', 'mobile'],
      tokens: [
        '--af-primary',
        '--af-primary-hover',
        '--af-primary-contrast',
        '--af-color-neutral-50',
        '--af-color-neutral-900',
        '--af-button-height-md',
        '--af-focus-ring',
        '--af-duration-fast',
        '--af-duration-normal',
        '--af-duration-slower',
      ],
      related: ['AfProgress', 'AfDialog'],
    },
    docs: {
      description: {
        component: 'Adaptive action button. Press anywhere to start a ripple at the pointer, or use Enter or Space for a centered ripple. Keyboard focus stays visible. Reduced motion keeps immediate feedback without scaling or ripples. Disabled and loading buttons ignore presses.',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'danger', 'ghost'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    type: {
      control: 'select',
      options: ['button', 'submit', 'reset'],
    },
    disabled: { control: 'boolean' },
    haptic: { control: 'boolean', description: 'Solo móvil. true solicita vibración breve si existe. También acepta una función de la aplicación para háptica nativa.' },
    loading: { control: 'boolean' },
    fullWidth: { control: 'boolean' },
    icon: { control: 'text' },
    iconPosition: {
      control: 'select',
      options: ['start', 'end', 'top', 'bottom'],
    },
    ariaLabel: { control: 'text' },
  },
  render: (args) => ({
    props: args,
    template: `<af-button
      [variant]="variant"
      [size]="size"
      [type]="type"
      [disabled]="disabled"
      [haptic]="haptic"
      [loading]="loading"
      [fullWidth]="fullWidth"
      [icon]="icon"
      [iconPosition]="iconPosition"
      [ariaLabel]="ariaLabel"
      (pressed)="pressed($event)"
    >Click Me</af-button>`,
  }),
};

export default meta;
type Story = StoryObj<AfButtonComponent>;

async function expectButtonInk(canvas: HTMLElement, token: '--af-primary-contrast' | '--af-color-neutral-50') {
  const button = canvas.querySelector<HTMLElement>('button, ion-button');
  await expect(button).not.toBeNull();
  const native = button!.shadowRoot?.querySelector<HTMLElement>('[part="native"]') ?? button!;
  const icon = button!.querySelector<HTMLElement>('af-icon');
  await expect(icon).not.toBeNull();
  const svg = icon!.querySelector<SVGElement>('svg');
  await expect(svg).not.toBeNull();

  // Resolve the active palette using the same CSS colour serialization as the renderer.
  const sample = canvas.ownerDocument.createElement('span');
  sample.style.color = `var(${token})`;
  canvas.append(sample);
  try {
    const expected = getComputedStyle(sample).color;
    for (const element of [native, icon!, svg!]) {
      await expect(getComputedStyle(element).color).toBe(expected);
    }
  } finally {
    sample.remove();
  }
  return button!;
}

export const Primary: Story = {
  args: {
    variant: 'primary',
    size: 'md',
    disabled: false,
    loading: false,
    haptic: false,
    fullWidth: false,
    icon: 'arrow-right',
    iconPosition: 'end',
    pressed: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const button = await expectButtonInk(canvasElement, '--af-primary-contrast');
    await userEvent.click(button);
    await expect(args.pressed).toHaveBeenCalledOnce();
  },
};

export const Secondary: Story = {
  args: {
    ...Primary.args,
    variant: 'secondary',
  },
  play: async ({ canvasElement }) => {
    await expectButtonInk(canvasElement, '--af-color-neutral-50');
  },
};

export const PressFeedback: Story = {
  args: { pressed: fn() },
  parameters: {
    docs: {
      description: {
        story: 'Try a tap near an edge, a quick second press and keyboard navigation. All variants follow the selected theme. The animation never delays the pressed event.',
      },
    },
  },
  render: (args) => ({
    props: args,
    template: `
      <div style="display: flex; flex-wrap: wrap; gap: var(--af-space-3); align-items: center">
        <af-button icon="check" (pressed)="pressed($event)">Save</af-button>
        <af-button variant="secondary" (pressed)="pressed($event)">Preview</af-button>
        <af-button variant="ghost" (pressed)="pressed($event)">Cancel</af-button>
        <af-button variant="danger" icon="trash" (pressed)="pressed($event)">Delete</af-button>
      </div>
    `,
  }),
};

export const Disabled: Story = {
  args: {
    ...Primary.args,
    disabled: true,
  },
};

export const Loading: Story = {
  args: {
    ...Primary.args,
    loading: true,
  },
};

export const Haptic: Story = {
  name: 'Respuesta háptica opcional',
  args: { ...Primary.args, haptic: true },
  parameters: { docs: { description: { story: 'La respuesta táctil se suma al ripple. Con el botón deshabilitado o en carga no se solicita vibración. Si el dispositivo no la admite, pressed sigue funcionando.' } } },
};
