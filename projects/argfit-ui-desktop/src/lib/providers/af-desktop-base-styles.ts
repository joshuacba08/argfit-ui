import { DOCUMENT } from '@angular/common';
import { CSP_NONCE, inject, InjectionToken } from '@angular/core';

/** Exportado para que los specs ubiquen la hoja sin repetir el nombre. */
export const AF_DESKTOP_BASE_STYLES_ATTRIBUTE = 'data-af-desktop-base';

/**
 * Reset de `box-sizing` que los renderers de escritorio dan por hecho.
 *
 * Lo inyectaba PrimeNG en toda la página al montarse el primer botón, y la mayoría de
 * los componentes mide sus alturas y paddings contando con él. Al dejar PrimeNG, lo pone
 * ArgFit: sin esto, una app sin reset propio cambiaría de tamaño en silencio.
 *
 * Va primero en `<head>` y sin especificidad, así que cualquier regla de la app gana.
 */
export const AF_DESKTOP_BASE_STYLES = new InjectionToken<void>('AF_DESKTOP_BASE_STYLES', {
  providedIn: 'root',
  factory: () => {
    const document = inject(DOCUMENT);
    const nonce = inject(CSP_NONCE, { optional: true });

    // Con SSR o varias apps en la página, la hoja ya puede estar puesta.
    if (document.head.querySelector(`style[${AF_DESKTOP_BASE_STYLES_ATTRIBUTE}]`)) {
      return;
    }

    const style = document.createElement('style');
    style.setAttribute(AF_DESKTOP_BASE_STYLES_ATTRIBUTE, '');
    if (nonce) {
      style.setAttribute('nonce', nonce);
    }
    style.textContent = '*, ::before, ::after { box-sizing: border-box; }';
    document.head.prepend(style);
  },
});
