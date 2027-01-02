import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import {
  applicationConfig,
  componentWrapperDecorator,
  moduleMetadata,
} from '@storybook/angular-vite';
import type { Decorator, Preview } from '@storybook/angular-vite';
import { setCompodocJson } from '@storybook/addon-docs/angular';
import { provideIonicAngular } from '@ionic/angular';
import {
  ARGFIT_DARK_THEME,
  ARGFIT_LAYOUT_OPTIONS,
  ARGFIT_THEMES,
  ARGFIT_TYPOGRAPHIES,
  AfPlatformService,
  AfThemeService,
  provideArgfitUi,
  resolveThemeLayout,
  type AfPlatformPreference,
  type AfThemeDefinition,
  type AfThemeLayout,
  type AfTypographyPreset,
} from '@argfit-ui/core';
import docJson from '../documentation.json';
import './preview.css';

setCompodocJson(docJson);

@Component({
  selector: 'af-storybook-environment',
  template: '<ng-content />',
  styles: [
    `
      :host {
        display: block;
        min-height: 100%;
        width: 100%;
      }

      :host.af-storybook-environment--mobile {
        margin-inline: auto;
        min-height: 844px;
        width: min(100%, 390px);
      }
    `,
  ],
  host: {
    '[class.af-storybook-environment--mobile]': "platform() === 'mobile'",
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class AfStorybookEnvironmentComponent {
  private readonly themeService = inject(AfThemeService);
  private readonly platformService = inject(AfPlatformService);

  readonly theme = input.required<AfThemeDefinition>();
  readonly typography = input<AfTypographyPreset>('original');
  // Decorator props share the template scope with story args such as DataView.layout.
  readonly argfitLayout = input<AfThemeLayout>(resolveThemeLayout());
  readonly platform = input.required<AfPlatformPreference>();

  constructor() {
    effect(() => {
      // Docs pages that mount several stories can render the wrapper once before
      // Storybook resolves its props; skip that pass instead of applying `undefined`.
      const theme = this.theme();
      if (!theme) return;
      this.themeService.applyTheme(theme, this.typography(), this.argfitLayout());
      this.platformService.setPreference(this.platform() ?? 'desktop');
    });
  }
}

const withArgfitEnvironment: Decorator = componentWrapperDecorator(
  AfStorybookEnvironmentComponent,
  (context) => {
    const key = context.globals['theme'];
    const theme = key === 'light' || key === 'graphite' ? ARGFIT_THEMES[key] : ARGFIT_DARK_THEME;
    const typography = ARGFIT_TYPOGRAPHIES.find(option => option.id === context.globals['typography'])?.id ?? 'original';
    const platform = (context.globals['platform'] ?? 'desktop') as AfPlatformPreference;

    context.parameters['viewport'] = {
      ...context.parameters['viewport'],
      defaultViewport: platform === 'mobile' ? 'mobile' : 'desktop',
    };

    return { theme, platform, typography, argfitLayout: resolveThemeLayout(context.globals) };
  },
);

function layoutMenu(key: keyof AfThemeLayout, description: string, icon: string) {
  return {
    description,
    defaultValue: 'normal',
    toolbar: {
      icon,
      title: description,
      items: ARGFIT_LAYOUT_OPTIONS[key].map(({ value, label }) => ({ value, title: label })),
    },
  };
}

const preview: Preview = {
  decorators: [
    applicationConfig({
      providers: [
        provideArgfitUi({ theme: ARGFIT_DARK_THEME, platform: 'desktop' }),
        provideIonicAngular(),
      ],
    }),
    moduleMetadata({ imports: [AfStorybookEnvironmentComponent] }),
    withArgfitEnvironment,
  ],
  globalTypes: {
    theme: {
      description: 'ArgFit theme',
      defaultValue: 'dark',
      toolbar: {
        icon: 'paintbrush',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
          { value: 'graphite', title: 'Graphite' },
        ],
        dynamicTitle: true,
      },
    },
    typography: {
      description: 'Typography',
      defaultValue: 'original',
      toolbar: {
        icon: 'paragraph',
        items: ARGFIT_TYPOGRAPHIES.map(({ id, label, display, body }) => ({
          value: id, title: label, right: `${display} / ${body}`,
        })),
        dynamicTitle: true,
      },
    },
    spacing: layoutMenu('spacing', 'Spacing', 'expand'),
    radius: layoutMenu('radius', 'Corners', 'box'),
    borders: layoutMenu('borders', 'Borders', 'outline'),
    platform: {
      description: 'Adaptive renderer',
      defaultValue: 'desktop',
      toolbar: {
        icon: 'browser',
        items: [
          { value: 'desktop', title: 'Desktop' },
          { value: 'mobile', title: 'Mobile' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    viewport: {
      options: {
        desktop: {
          name: 'Desktop',
          styles: { width: '1280px', height: '800px' },
        },
        mobile: {
          name: 'Mobile',
          styles: { width: '390px', height: '844px' },
        },
      },
    },
    controls: {
      exclude:
        /^(cdr|platform|isMobile|destroyRef|internal|cva|on[A-Z]|resolved|register|write|setDisabledState)/,
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: 'error',
    },
    layout: 'padded',
    options: {
      storySort: {
        order: [
          'Getting Started',
          'Foundations',
          'Components',
          'Data',
          'Feedback',
          'Patterns',
          'Experimental',
        ],
      },
    },
  },
};

export default preview;
