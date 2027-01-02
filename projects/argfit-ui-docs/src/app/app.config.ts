import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { provideArgfitUi } from '@argfit-ui/core';
import { portalLayout, portalTheme, portalTypography } from './shared/theme-picker.component';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(),
    provideArgfitUi({
      theme: portalTheme(),
      typography: portalTypography(),
      layout: portalLayout(),
      platform: 'auto',
    }),
    provideIonicAngular(),
  ],
};
