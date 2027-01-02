import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { heroUser } from '@ng-icons/heroicons/outline';
import { tablerAlarm, tablerBallFootball } from '@ng-icons/tabler-icons';
import { AF_ICON_NAMES, type AfIconName } from '@argfit-ui/core';

import { AfIconComponent } from './af-icon.component';
import { provideAfNgIcons } from './af-icon.providers';

@Component({
  standalone: true,
  imports: [AfIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-icon [name]="name()" data-testid="icon" />`,
})
class SingleIconHostComponent {
  readonly name = signal<AfIconName>('activity');
}

@Component({
  standalone: true,
  imports: [AfIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <af-icon name="search" [decorative]="false" ariaLabel="Buscar" data-testid="search" />
    <af-icon name="trash" size="lg" tone="danger" data-testid="trash" />
    <af-icon name="check" decorative data-testid="check" />
  `,
})
class IconHostComponent {}

@Component({
  standalone: true,
  imports: [AfIconComponent],
  providers: [
    provideAfNgIcons('hero', { user: heroUser }),
    provideAfNgIcons('tabler', { 'alarm-clock': tablerAlarm, 'ball-football': tablerBallFootball }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <af-icon
      name="tabler:alarm-clock"
      [decorative]="false"
      ariaLabel="Alarma"
      data-testid="alarm"
    />
    <af-icon name="hero:user" [decorative]="false" ariaLabel="Usuario" data-testid="hero" />
    <af-icon name="tabler:ball-football" size="lg" data-testid="tabler" />
  `,
})
class ExternalIconHostComponent {}

@Component({
  standalone: true,
  imports: [AfIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<af-icon name="missing:icon" />`,
})
class MissingIconHostComponent {}

describe('AfIconComponent', () => {
  it('renders a built-in NgIcon and exposes the accessible label', () => {
    const fixture = TestBed.createComponent(IconHostComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const search = host.querySelector('[data-testid="search"]') as HTMLElement;
    expect(search).not.toBeNull();
    expect(search.getAttribute('data-size')).toBe('md');
    expect(search.getAttribute('data-tone')).toBe('default');

    const icon = search.querySelector('ng-icon') as HTMLElement;
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-hidden')).toBe('false');
    expect(icon.getAttribute('aria-label')).toBe('Buscar');
    const svg = icon.querySelector('svg') as SVGElement;
    expect(svg.querySelectorAll('path,circle,line,rect,polyline').length).toBeGreaterThan(0);
  });

  it('marks decorative icons as aria-hidden and applies tone + size', () => {
    const fixture = TestBed.createComponent(IconHostComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const trash = host.querySelector('[data-testid="trash"]') as HTMLElement;
    expect(trash.getAttribute('data-size')).toBe('lg');
    expect(trash.getAttribute('data-tone')).toBe('danger');
    expect(trash.style.getPropertyValue('--af-icon-size')).toBe('20px');

    const trashIcon = trash.querySelector('ng-icon') as HTMLElement;
    expect(trashIcon.getAttribute('aria-hidden')).toBe('true');
    expect(trashIcon.querySelector('title')).toBeNull();

    const check = host.querySelector('[data-testid="check"]') as HTMLElement;
    expect(check.style.color).toBe('currentcolor');
    const checkIcon = check.querySelector('ng-icon') as HTMLElement;
    expect(checkIcon.getAttribute('aria-hidden')).toBe('true');
  });

  it('renders registered icons from multiple collections through the same API', () => {
    const fixture = TestBed.createComponent(ExternalIconHostComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const alarm = host.querySelector('[data-testid="alarm"] ng-icon') as HTMLElement;
    expect(alarm.querySelector('svg path')).not.toBeNull();
    expect(alarm.getAttribute('role')).toBe('img');
    expect(alarm.getAttribute('aria-label')).toBe('Alarma');

    const hero = host.querySelector('[data-testid="hero"] ng-icon') as HTMLElement;
    expect(hero).not.toBeNull();
    expect(hero.getAttribute('role')).toBe('img');
    expect(hero.getAttribute('aria-label')).toBe('Usuario');
    expect(hero.querySelector('svg path')).not.toBeNull();

    const tabler = host.querySelector('[data-testid="tabler"] ng-icon') as HTMLElement;
    expect(tabler.getAttribute('aria-hidden')).toBe('true');
    expect(
      (host.querySelector('[data-testid="tabler"]') as HTMLElement).style.getPropertyValue(
        '--af-icon-size',
      ),
    ).toBe('20px');
  });

  it('warns in development and renders nothing for an unregistered icon', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(MissingIconHostComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('svg')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('missing:icon'));
    warn.mockRestore();
  });

  it('rejects invalid namespaces, invalid definitions and duplicate names', () => {
    expect(() => provideAfNgIcons('Bad Namespace', { user: heroUser })).toThrow();
    expect(() => provideAfNgIcons('hero', { user: 'not svg' })).toThrow();

    @Component({
      standalone: true,
      imports: [AfIconComponent],
      providers: [
        provideAfNgIcons('hero', { user: heroUser }),
        provideAfNgIcons('hero', { user: heroUser }),
      ],
      template: `<af-icon name="hero:user" />`,
    })
    class DuplicateIconHostComponent {}

    expect(() => TestBed.createComponent(DuplicateIconHostComponent)).toThrowError(
      /registered more than once/,
    );
  });

  it('updates the same NgIcon when its built-in name changes', () => {
    const fixture = TestBed.createComponent(SingleIconHostComponent);
    fixture.detectChanges();
    const icon = fixture.nativeElement.querySelector('ng-icon') as HTMLElement;
    const initial = icon.innerHTML;
    fixture.componentInstance.name.set('eye-off');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ng-icon')).toBe(icon);
    expect(icon.innerHTML).not.toEqual(initial);
  });

  describe('registro completo', () => {
    it.each([...AF_ICON_NAMES])('resuelve el icono «%s» a un trazado real', (name) => {
      const fixture = TestBed.createComponent(SingleIconHostComponent);
      fixture.componentInstance.name.set(name);
      fixture.detectChanges();

      const svg = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="icon"] ng-icon svg',
      ) as SVGElement | null;

      expect(svg).not.toBeNull();
      expect(
        svg!.querySelectorAll('path,circle,line,rect,polyline,polygon,ellipse').length,
      ).toBeGreaterThan(0);
    });

    it('no declara nombres duplicados', () => {
      expect(new Set(AF_ICON_NAMES).size).toBe(AF_ICON_NAMES.length);
    });
  });
});
