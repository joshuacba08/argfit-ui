// Requiere pnpm build:libs. Compila dos consumidores AOT contra los paquetes de dist.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = resolve(root, '.tmp');
mkdirSync(temp, { recursive: true });
const dir = mkdtempSync(join(temp, 'calendar-consumer-'));
const write = (path, content) =>
  writeFileSync(join(dir, path), typeof content === 'string' ? content : JSON.stringify(content));
try {
  write('angular.json', {
    version: 1,
    cli: { analytics: false, cache: { enabled: false } },
    projects: {
      sample: {
        projectType: 'application',
        root: '',
        sourceRoot: '.',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: {
              browser: 'main.ts',
              tsConfig: 'tsconfig.json',
              optimization: true,
              outputPath: 'dist',
              index: false,
              sourceMap: { scripts: true, hidden: true, sourcesContent: false },
            },
          },
        },
      },
    },
  });
  write('tsconfig.json', {
    extends: '../../tsconfig.json',
    files: ['main.ts'],
    compilerOptions: { outDir: 'out' },
  });
  const results = [];
  for (const full of [false, true]) {
    write(
      'main.ts',
      `
      import { Component } from '@angular/core';
      import { bootstrapApplication } from '@angular/platform-browser';
      import { AfCalendar ${full ? ', provideAfCalendarExchange, provideAfCalendarTimeline' : ''} } from '@argfit-ui/adaptive';
      ${full ? "import { afCalendarExpandRecurrence, type AfCalendarImportReview } from '@argfit-ui/core';" : ''}
      @Component({
        selector:'sample-root', imports:[AfCalendar],
        template:\`<af-calendar timeZone="UTC" [events]="[]"
          ${full ? '[exchange]="true" [exchangeMetaKeys]="keys" (importRequest)="review($event)" [recurrence]="expand" view="resource-timeline"' : ''} />\`
      })
      class Sample {
        ${full ? "readonly expand = afCalendarExpandRecurrence; keys = ['load']; review(r:AfCalendarImportReview){console.log(r.events)}" : ''}
      }
      bootstrapApplication(Sample,{providers:[${full ? 'provideAfCalendarTimeline(), provideAfCalendarExchange()' : ''}]});
    `,
    );
    execFileSync(
      process.execPath,
      [join(root, 'node_modules/@angular/cli/bin/ng.js'), 'build', 'sample', '--progress=false'],
      {
        cwd: dir,
        timeout: 120000,
        stdio: 'inherit',
      },
    );
    const out = join(dir, 'dist', 'browser');
    const chunks = readdirSync(out).filter((file) => file.endsWith('.js'));
    const files = chunks.map((name) => readFileSync(join(out, name)));
    const sources = chunks.flatMap(
      (name) => JSON.parse(readFileSync(join(out, name + '.map'), 'utf8')).sources,
    );
    const js = Buffer.concat(files).toString('utf8');
    const markers = ['af-calendar-timeline', 'af-calendar-exchange', 'BEGIN:VCALENDAR', 'BYDAY'];
    for (const marker of markers) {
      if (js.includes(marker) !== full)
        throw new Error('Revisar ' + marker + ' en consumidor ' + (full ? 'completo' : 'mínimo'));
    }
    results.push({
      consumer: full ? 'full' : 'minimal',
      chunks: files.length,
      bytes: Buffer.byteLength(js),
      gzip: files.reduce((n, f) => n + gzipSync(f).length, 0),
      sources: sources.length,
      markers: full ? markers : [],
    });
  }
  writeFileSync(join(temp, 'calendar-bundles.json'), JSON.stringify(results, null, 2));
  console.table(results);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
