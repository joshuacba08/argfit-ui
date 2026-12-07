import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AfFlipDirective } from './af-flip.directive';

interface Recorded {
  readonly keyframes: Keyframe[];
  readonly options: KeyframeAnimationOptions;
  cancel: () => void;
  /** Termina la animación, como haría el navegador al llegar al final. */
  finish: () => void;
}

/**
 * jsdom no hace layout ni implementa la Web Animations API, así que las
 * posiciones se dictan y las animaciones se anotan. Lo que se prueba es la
 * decisión: qué se anima, desde qué desplazamiento y con qué duración.
 */
const positions = new Map<string, { x: number; y: number }>();
const recorded: (Recorded & { key: string })[] = [];
let reduceMotion = false;

function stubLayout(): void {
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const key = this.getAttribute('data-af-flip') ?? '';
    const spot = positions.get(key) ?? { x: 0, y: 0 };
    return { left: spot.x, top: spot.y, width: 100, height: 40 } as DOMRect;
  };

  (Element.prototype as unknown as { animate: unknown }).animate = function (
    this: Element,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    // La promesa queda pendiente a propósito: una animación real sigue en
    // curso hasta que termina, y resolverla de entrada hacía ver como
    // terminada a la que todavía estaba viajando.
    let finish = (): void => undefined;
    const animation = {
      finished: new Promise<void>((resolve) => {
        finish = () => resolve();
      }),
      cancel: vi.fn(),
    };
    recorded.push({
      key: this.getAttribute('data-af-flip') ?? '',
      keyframes,
      options,
      cancel: animation.cancel,
      finish,
    });
    return animation as unknown as Animation;
  };

  window.matchMedia = ((query: string) =>
    ({
      matches: query.includes('reduced-motion') ? reduceMotion : false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
}

@Component({
  selector: 'af-flip-fixture',
  imports: [AfFlipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div afFlip [afFlipDisabled]="off()" [afFlipDuration]="duration()">
    @for (key of keys(); track key) {
      <span [attr.data-af-flip]="key">{{ key }}</span>
    }
  </div>`,
})
class FlipFixture {
  readonly keys = signal<string[]>(['a', 'b']);
  readonly off = signal(false);
  readonly duration = signal(300);
}

async function render() {
  await TestBed.configureTestingModule({ imports: [FlipFixture] }).compileComponents();
  const fixture = TestBed.createComponent(FlipFixture);
  fixture.detectChanges();
  await fixture.whenStable();
  recorded.length = 0;
  return fixture;
}

async function settle(fixture: Awaited<ReturnType<typeof render>>) {
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('AfFlipDirective', () => {
  beforeEach(() => {
    positions.clear();
    positions.set('a', { x: 0, y: 0 });
    positions.set('b', { x: 0, y: 50 });
    recorded.length = 0;
    reduceMotion = false;
    stubLayout();
  });

  it('animates a child from where it used to be to where it is now', async () => {
    const fixture = await render();

    // La tarjeta bajó 50 px: tiene que arrancar 50 px arriba y viajar a cero.
    positions.set('a', { x: 0, y: 50 });
    positions.set('b', { x: 0, y: 0 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    const moveA = recorded.find((entry) => entry.key === 'a');
    expect(moveA?.keyframes[0]['transform']).toBe('translate3d(0px, -50px, 0)');
    expect(moveA?.keyframes[1]['transform']).toBe('translate3d(0, 0, 0)');
    expect(moveA?.options.duration).toBe(300);
  });

  it('animates horizontally too, which is what a column change looks like', async () => {
    const fixture = await render();

    positions.set('a', { x: 320, y: 0 });
    fixture.componentInstance.keys.set(['a', 'b']);
    await settle(fixture);

    expect(recorded.find((entry) => entry.key === 'a')?.keyframes[0]['transform']).toBe(
      'translate3d(-320px, 0px, 0)',
    );
  });

  it('leaves alone a child that did not move', async () => {
    const fixture = await render();

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    expect(recorded.map((entry) => entry.key)).toEqual(['a']);
  });

  it('has nothing to animate the first time it sees a child', async () => {
    const fixture = await render();

    positions.set('c', { x: 0, y: 100 });
    fixture.componentInstance.keys.set(['a', 'b', 'c']);
    await settle(fixture);

    // Una tarjeta nueva no viene de ningún lado: sin posición anterior no hay
    // recorrido que mostrar, y animarla desde (0,0) la haría volar.
    expect(recorded.every((entry) => entry.key !== 'c')).toBe(true);
  });

  it('stays still when the consumer turns it off', async () => {
    const fixture = await render();
    fixture.componentInstance.off.set(true);
    await settle(fixture);

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    expect(recorded).toEqual([]);
  });

  it('stays still when the reader asked for reduced motion', async () => {
    const fixture = await render();
    reduceMotion = true;
    await settle(fixture);

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    expect(recorded).toEqual([]);
  });

  it('ignores a jump longer than the window can show', async () => {
    const fixture = await render();

    // Más lejos que la ventana el destino no está en pantalla: la tarjeta
    // saldría volando sin que se la vea llegar. Pasa en los tableros
    // apilados, donde la columna siguiente queda muy por debajo.
    positions.set('a', { x: 0, y: window.innerHeight + 200 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    expect(recorded).toEqual([]);
  });

  it('cancels a running animation before starting the next one', async () => {
    const fixture = await render();

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);
    const first = recorded.find((entry) => entry.key === 'a');

    positions.set('a', { x: 0, y: 120 });
    fixture.componentInstance.keys.set(['a', 'b']);
    await settle(fixture);

    // Encadenarlas haría que la segunda saliera desde el final de la primera.
    expect(first?.cancel).toHaveBeenCalled();
  });

  it('forgets an animation that already finished instead of cancelling it', async () => {
    const fixture = await render();

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);
    const first = recorded.find((entry) => entry.key === 'a');
    first?.finish();
    await Promise.resolve();

    positions.set('a', { x: 0, y: 120 });
    fixture.componentInstance.keys.set(['a', 'b']);
    await settle(fixture);

    expect(first?.cancel).not.toHaveBeenCalled();
  });

  it('does not fight the pointer while CDK is dragging the child', async () => {
    const fixture = await render();
    const element = fixture.nativeElement.querySelector('[data-af-flip="a"]') as HTMLElement;
    element.classList.add('cdk-drag-dragging');

    positions.set('a', { x: 0, y: 50 });
    fixture.componentInstance.keys.set(['b', 'a']);
    await settle(fixture);

    expect(recorded).toEqual([]);
  });
});
