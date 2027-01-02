import { moduleMetadata, type Meta, type StoryObj } from '@storybook/angular-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { AfFormsExample } from './af-input-forms.example';
import { AfInputComponent } from './af-input.component';

const meta: Meta<AfInputComponent> = {
  title: 'Components/Forms/Input',
  component: AfInputComponent,
  tags: ['autodocs'],
  parameters: {
    argfit: {
      category: 'Forms',
      importName: 'AfInput',
      useWhen: ['single-line text entry', 'labelled form values with validation'],
      avoidWhen: ['multi-line content', 'selection from a fixed option list'],
      platforms: ['desktop', 'mobile'],
      tokens: ['--af-input-bg', '--af-input-border', '--af-border-focus'],
      related: ['AfSelect', 'AfTextarea', 'AfDatePicker'],
    },
    docs: {
      description: {
        component: 'Campo de texto con etiqueta, ayuda y error. Admite [formField] o [formControl]. Usa una sola fuente de valor. La historia Formularios compara ambos modos.',
      },
    },
  },
  argTypes: {
    label: { control: 'text' },
    placeholder: { control: 'text' },
    hint: { control: 'text' },
    error: { control: 'text' },
    value: { control: 'text' },
    prefix: { control: 'text' },
    suffix: { control: 'text' },
    ariaLabel: { control: 'text' },
    autocomplete: { control: 'text' },
    type: {
      control: 'select',
      options: ['text', 'password', 'email', 'number', 'tel', 'url'],
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
    },
    tone: {
      control: 'select',
      options: ['neutral', 'critical', 'success'],
    },
    disabled: { control: 'boolean' },
    readonly: { control: 'boolean' },
    required: { control: 'boolean' },
  },
  render: (args) => ({
    props: args,
    template: `<af-input
      [label]="label"
      [placeholder]="placeholder"
      [hint]="hint"
      [error]="error"
      [type]="type"
      [size]="size"
      [tone]="tone"
      [required]="required"
      [disabled]="disabled"
      [readonly]="readonly"
      [prefix]="prefix"
      [suffix]="suffix"
      [prefixIcon]="prefixIcon"
      (valueChange)="valueChange($event)"
    ></af-input>`,
  }),
};

export default meta;
type Story = StoryObj<AfInputComponent>;

export const Primary: Story = {
  args: {
    label: 'Username',
    placeholder: 'Enter your username',
    type: 'text',
    size: 'md',
    tone: 'neutral',
    disabled: false,
    readonly: false,
    required: false,
  },
};

export const WithHint: Story = {
  args: {
    ...Primary.args,
    hint: 'This will be displayed on your profile.',
  },
};

export const WithError: Story = {
  args: {
    ...Primary.args,
    tone: 'critical',
    error: 'Username is already taken.',
  },
};

export const Disabled: Story = {
  args: {
    ...Primary.args,
    disabled: true,
  },
};

export const WithPrefixAndSuffix: Story = {
  args: {
    ...Primary.args,
    label: 'Amount',
    prefix: '$',
    suffix: '.00',
    type: 'number',
  },
};

export const Forms: Story = {
  name: 'Formularios',
  decorators: [moduleMetadata({ imports: [AfFormsExample] })],
  render: () => ({ template: '<af-forms-example />' }),
  parameters: {
    controls: { disable: true },
    docs: {
      description: {
        story: 'Los dos formularios son independientes. Escribe «equipo» y sal del campo para simular un alias ocupado. Restablecer cancela la comprobación, devuelve las plazas a cero y desmarca los avisos. Crea afFormFeedback en el contexto de inyección y enlaza error o errorText según el control. El validador y los textos pertenecen a la aplicación.',
      },
      source: {
        code: `import { Component, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { AfCheckbox, AfInput, afFormFeedback } from '@argfit-ui/adaptive';

@Component({
  selector: 'app-profile',
  imports: [FormField, AfInput, AfCheckbox],
  template: \`
    <af-input label="Alias" [formField]="fields.alias" [error]="feedback().error" />
    <af-checkbox label="Recibir avisos" [formField]="fields.notify" />
  \`,
})
export class Profile {
  readonly model = signal({ alias: '', notify: false });
  readonly fields = form(this.model, schema => required(schema.alias));
  readonly feedback = afFormFeedback(this.fields.alias, { required: 'Escribe un alias.' });
}`,
      },
    },
  },
  play: async ({ canvas }) => {
    const inputs = canvas.getAllByRole('textbox');
    await expect(inputs).toHaveLength(2);
    for (const input of inputs) {
      await userEvent.type(input, 'equipo');
      await userEvent.tab();
      await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'), { timeout: 5000 });
      await userEvent.clear(input);
      await userEvent.type(input, 'libre');
      await userEvent.tab();
      await waitFor(() => expect(input.closest('af-input')).toHaveAttribute('aria-busy', 'false'), { timeout: 5000 });
      await expect(input).not.toHaveAttribute('aria-invalid');
    }
  },
};
