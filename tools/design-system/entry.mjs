// Browser entry of the design system bundle: mounts the real Angular components
// from plain DOM, so a page without Angular can use them.
import {
  createComponent,
  provideZonelessChangeDetection,
  reflectComponentType,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import {
  AfButtonComponent,
  AfCardComponent,
  AfDataTableComponent,
  AfDialogComponent,
} from '@argfit-ui/adaptive';
import {
  AfThemeService,
  ARGFIT_DARK_THEME,
  ARGFIT_LIGHT_THEME,
  provideArgfitUi,
} from '@argfit-ui/core';

const COMPONENTS = {
  Button: AfButtonComponent,
  Card: AfCardComponent,
  DataTable: AfDataTableComponent,
  Dialog: AfDialogComponent,
};

// The theme belongs to the page (`data-theme`). The theme service writes its tokens
// inline on <html>, so it has to start from the page's choice and keep following it.
const root = document.documentElement;
const themeFor = (kind) => (kind === 'light' ? ARGFIT_LIGHT_THEME : ARGFIT_DARK_THEME);
const initialTheme = themeFor(root.dataset.theme);

const application = createApplication({
  providers: [provideZonelessChangeDetection(), provideArgfitUi({ theme: initialTheme })],
}).then((app) => {
  const themes = app.injector.get(AfThemeService);
  new MutationObserver(() => {
    if (root.dataset.theme !== themes.currentThemeKind()) themes.applyTheme(themeFor(root.dataset.theme));
  }).observe(root, { attributeFilter: ['data-theme'] });
  return app;
});

// Slot directives only add a class (`afDialogFooter` -> `af-dialog__footer`). Plain
// markup has no directives, so the class is added here.
function applySlotClasses(nodes) {
  for (const node of nodes) {
    if (!(node instanceof Element)) continue;
    for (const element of [node, ...node.querySelectorAll('*')]) {
      for (const { name } of element.attributes) {
        const slot = name.match(/^af(card|dialog)([a-z]+)$/);
        if (slot) element.classList.add(`af-${slot[1]}__${slot[2]}`);
      }
    }
  }
}

/**
 * Renders a component into `host`. `props` holds inputs by their public name and,
 * for outputs, `onName` callbacks. Children already in `host` are projected.
 * Returns `{ update(props), destroy() }`.
 */
export function mount(host, name, props = {}, children) {
  const type = COMPONENTS[name];
  if (!type) throw new Error(`Unknown ArgFit component: ${name}`);
  const content = children ?? [...host.childNodes];
  applySlotClasses(content);

  let latest = props;
  let reference;
  let destroyed = false;
  const mirror = reflectComponentType(type);
  const inputNames = new Set(mirror.inputs.map((input) => input.templateName));
  const apply = () => {
    for (const [key, value] of Object.entries(latest)) {
      if (inputNames.has(key)) reference.setInput(key, value);
    }
  };

  application.then((app) => {
    if (destroyed) return;
    const slots = mirror.ngContentSelectors.map(() => []);
    for (const node of content) {
      const named = mirror.ngContentSelectors.findIndex(
        (selector) => selector !== '*' && node instanceof Element && node.matches(selector),
      );
      const target = named >= 0 ? named : mirror.ngContentSelectors.indexOf('*');
      if (target >= 0) slots[target].push(node);
    }
    host.replaceChildren();
    reference = createComponent(type, {
      environmentInjector: app.injector,
      hostElement: host,
      projectableNodes: slots,
    });
    for (const output of mirror.outputs) {
      reference.instance[output.propName].subscribe((value) => {
        const callback = latest[`on${output.templateName[0].toUpperCase()}${output.templateName.slice(1)}`];
        callback?.(value);
        host.dispatchEvent(new CustomEvent(output.templateName, { detail: value }));
      });
    }
    apply();
    app.attachView(reference.hostView);
  });

  return {
    update(next) {
      latest = next;
      if (reference) apply();
    },
    destroy() {
      destroyed = true;
      reference?.destroy();
    },
  };
}

// React wrappers, for the design canvas. Children go into a node that Angular
// projects, and React keeps rendering into it through a portal.
function reactComponent(name) {
  return function ArgFitComponent({ children, ...props }) {
    const React = window.React;
    const hostRef = React.useRef(null);
    const handle = React.useRef(null);
    const [slot] = React.useState(() => {
      const element = document.createElement('div');
      element.style.display = 'contents';
      return element;
    });

    React.useEffect(() => {
      const host = document.createElement(`afx-host`);
      host.style.display = 'contents';
      hostRef.current.append(host);
      handle.current = mount(host, name, props, [slot]);
      return () => {
        handle.current.destroy();
        host.remove();
      };
    }, []);
    React.useEffect(() => handle.current?.update(props));

    return React.createElement(
      React.Fragment,
      null,
      React.createElement('div', { ref: hostRef, style: { display: 'contents' } }),
      window.ReactDOM.createPortal(children, slot),
    );
  };
}

export const Button = reactComponent('Button');
export const Card = reactComponent('Card');
export const DataTable = reactComponent('DataTable');
export const Dialog = reactComponent('Dialog');
