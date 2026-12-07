// Live previews: each mounts the real component with `ArgFit.mount`. The frame that
// loads them has tokens.css, the fonts, bundle.css and bundle.js already in place.
// The group is the component's category in the catalog.
const preview = (height, body, script) => ({ height, body, script });
const row = (ids, style = '') =>
  `<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:16px;${style}">${ids
    .map((id) => (typeof id === 'string' ? `<div id="${id}"></div>` : `<div id="${id[0]}">${id[1]}</div>`))
    .join('')}</div>`;
const stack = (ids, width = 420) =>
  `<div style="display:grid;gap:16px;padding:16px;max-width:${width}px">${ids
    .map((id) => (typeof id === 'string' ? `<div id="${id}"></div>` : `<div id="${id[0]}">${id[1]}</div>`))
    .join('')}</div>`;
const m = (id, name, props = {}) => `ArgFit.mount(document.getElementById('${id}'), '${name}', ${JSON.stringify(props)});`;

const OPTIONS = [
  { value: 'gk', label: 'Portera' },
  { value: 'df', label: 'Defensora' },
  { value: 'mf', label: 'Volante' },
  { value: 'fw', label: 'Delantera' },
];

export const PREVIEWS = {
  Button: preview(
    90,
    row([['primary', 'Guardar sesión'], ['secondary', 'Cancelar'], ['ghost', 'Ver detalle'], ['danger', 'Eliminar'], ['loading', 'Publicando']]),
    [
      m('primary', 'Button'),
      m('secondary', 'Button', { variant: 'secondary' }),
      m('ghost', 'Button', { variant: 'ghost' }),
      m('danger', 'Button', { variant: 'danger' }),
      m('loading', 'Button', { loading: true }),
    ].join('\n'),
  ),
  Card: preview(
    200,
    `<div style="padding:16px;max-width:420px"><div id="card">
  <div afCardHeader><h3 afCardTitle>Carga semanal</h3><p afCardSubtitle>Primera división</p></div>
  <div afCardContent>1240 minutos planificados, 8% sobre la semana anterior.</div>
</div></div>`,
    m('card', 'Card'),
  ),
  DataTable: preview(
    260,
    '<div style="padding:16px"><div id="table"></div></div>',
    m('table', 'DataTable', {
      columns: [
        { key: 'name', header: 'Jugadora', sortable: true, mobilePriority: 'primary' },
        { key: 'position', header: 'Posición', mobilePriority: 'secondary' },
        { key: 'minutes', header: 'Minutos', align: 'end', sortable: true },
      ],
      rows: [
        { id: '1', name: 'Lucía Gómez', position: 'Delantera', minutes: 410 },
        { id: '2', name: 'Marta Ruiz', position: 'Volante', minutes: 372 },
        { id: '3', name: 'Elena Torres', position: 'Defensora', minutes: 450 },
      ],
      selectionMode: 'multiple',
      selectedRowIds: ['1'],
    }),
  ),
  Dialog: preview(
    360,
    `<div style="padding:16px"><div id="open">Abrir diálogo</div><div id="dialog">
  <p>La sesión contiene cambios sin publicar.</p>
</div></div>`,
    `const base = { title: 'Publicar entrenamiento', description: 'Confirma los datos antes de continuar.' };
const dialog = ArgFit.mount(document.getElementById('dialog'), 'Dialog', { ...base, open: false });
ArgFit.mount(document.getElementById('open'), 'Button', { onPressed: () => dialog.update({ ...base, open: true }) });`,
  ),
  Badge: preview(
    80,
    row([['b1', 'Disponible'], ['b2', 'En duda'], ['b3', 'Lesionada'], ['b4', 'Convocada'], ['b5', 'Suplente']]),
    [
      m('b1', 'Badge', { tone: 'success' }),
      m('b2', 'Badge', { tone: 'warning' }),
      m('b3', 'Badge', { tone: 'danger', variant: 'solid' }),
      m('b4', 'Badge', { tone: 'primary', dot: true }),
      m('b5', 'Badge', { tone: 'neutral', variant: 'outline' }),
    ].join('\n'),
  ),
  Avatar: preview(
    100,
    row(['a1', 'a2', 'a3', 'a4']),
    [
      m('a1', 'Avatar', { label: 'Sofía Martínez', initials: 'SM', size: 'lg', tone: 'primary' }),
      m('a2', 'Avatar', { label: 'Lucía Gómez', initials: 'LG', size: 'md', tone: 'accent' }),
      m('a3', 'Avatar', { label: 'Equipo médico', icon: 'users', size: 'md' }),
      m('a4', 'Avatar', { label: 'Marta Ruiz', initials: 'MR', size: 'sm', shape: 'rounded' }),
    ].join('\n'),
  ),
  Chip: preview(
    80,
    row([['c1', 'Porteras'], ['c2', 'Defensoras'], ['c3', 'Sub-20']]),
    [
      m('c1', 'Chip', { interactive: true, selected: true, tone: 'primary' }),
      m('c2', 'Chip', { interactive: true }),
      m('c3', 'Chip', { removable: true, removeAriaLabel: 'Quitar Sub-20' }),
    ].join('\n'),
  ),
  Input: preview(
    200,
    stack(['i1', 'i2']),
    [
      m('i1', 'Input', { label: 'Nombre de la sesión', placeholder: 'Ej. Activación pre partido', hint: 'Se muestra en el calendario del plantel.' }),
      m('i2', 'Input', { label: 'Minutos', type: 'number', value: '95', suffix: 'min', error: 'Una sesión no supera los 90 minutos.', tone: 'danger' }),
    ].join('\n'),
  ),
  Textarea: preview(
    170,
    stack(['t1']),
    m('t1', 'Textarea', { label: 'Observaciones', placeholder: 'Cómo respondió el grupo a la carga', maxLength: 280, hint: 'Visible sólo para el cuerpo técnico.' }),
  ),
  Checkbox: preview(
    110,
    stack(['k1', 'k2']),
    [
      m('k1', 'Checkbox', { label: 'Notificar al plantel', checked: true }),
      m('k2', 'Checkbox', { label: 'Incluir a las lesionadas', hint: 'Recibirán la sesión adaptada.' }),
    ].join('\n'),
  ),
  Toggle: preview(
    110,
    stack(['g1', 'g2']),
    [
      m('g1', 'Toggle', { label: 'Modo partido', description: 'Oculta métricas que no son del encuentro.', checked: true }),
      m('g2', 'Toggle', { label: 'Sincronizar con GPS', disabled: true }),
    ].join('\n'),
  ),
  RadioGroup: preview(
    120,
    stack(['r1']),
    m('r1', 'RadioGroup', { label: 'Posición', options: OPTIONS, value: 'mf' }),
  ),
  Select: preview(
    120,
    stack(['s1']),
    m('s1', 'Select', { label: 'Posición', placeholder: 'Elige una posición', options: OPTIONS, value: 'fw' }),
  ),
  SegmentedControl: preview(
    100,
    stack(['sc1']),
    m('sc1', 'SegmentedControl', {
      label: 'Período',
      value: 'week',
      options: [
        { value: 'day', label: 'Día' },
        { value: 'week', label: 'Semana' },
        { value: 'month', label: 'Mes' },
      ],
    }),
  ),
  Tabs: preview(
    140,
    stack(['tb'], 640),
    m('tb', 'Tabs', {
      variant: 'line',
      activeId: 'load',
      renderPanel: false,
      items: [
        { id: 'load', label: 'Carga', badge: { label: '3' } },
        { id: 'wellness', label: 'Bienestar' },
        { id: 'medical', label: 'Médico' },
        { id: 'archive', label: 'Archivo', disabled: true },
      ],
    }),
  ),
  Progress: preview(
    120,
    stack(['p1', 'p2']),
    [
      m('p1', 'Progress', { value: 64, ariaLabel: 'Preparación completada al 64 por ciento' }),
      m('p2', 'Progress', { value: 88, tone: 'warning', ariaLabel: 'Carga al 88 por ciento del máximo' }),
    ].join('\n'),
  ),
  Skeleton: preview(
    120,
    stack(['sk']),
    m('sk', 'Skeleton', { lines: 3 }),
  ),
  EmptyState: preview(
    240,
    stack(['es'], 520),
    m('es', 'EmptyState', {
      title: 'Sin sesiones esta semana',
      description: 'Crea la primera sesión para comenzar a planificar la semana.',
      actions: [{ id: 'new', label: 'Nueva sesión', variant: 'primary' }],
    }),
  ),
  InlineMessage: preview(
    190,
    stack(['im1', 'im2'], 520),
    [
      m('im1', 'InlineMessage', { severity: 'info', title: 'Sincronización pendiente', description: 'Los cambios se enviarán cuando vuelva la conexión.' }),
      m('im2', 'InlineMessage', { severity: 'danger', title: 'No se pudo publicar', description: 'Revisa la conexión e inténtalo de nuevo.', closable: true }),
    ].join('\n'),
  ),
  MetricCard: preview(
    170,
    `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;padding:16px"><div id="mc1"></div><div id="mc2"></div></div>`,
    [
      m('mc1', 'MetricCard', { label: 'Carga semanal', value: 428, unit: 'AU', helper: 'Objetivo 380–450', trendValue: 8 }),
      m('mc2', 'MetricCard', { label: 'Disponibles', value: 21, unit: 'de 24', tone: 'success', trendValue: -1, trendDirection: 'down' }),
    ].join('\n'),
  ),
  Stepper: preview(
    140,
    stack(['st'], 720),
    m('st', 'Stepper', {
      activeId: 'load',
      steps: [
        { id: 'plan', label: 'Objetivo', state: 'complete' },
        { id: 'load', label: 'Carga', description: 'Minutos e intensidad' },
        { id: 'squad', label: 'Convocatoria' },
        { id: 'publish', label: 'Publicar', optional: true },
      ],
    }),
  ),
  Paginator: preview(
    90,
    stack(['pg'], 640),
    m('pg', 'Paginator', { pageIndex: 1, pageSize: 12, totalItems: 86 }),
  ),
  Slider: preview(
    120,
    stack(['sl']),
    m('sl', 'Slider', { label: 'Intensidad', value: 7, min: 1, max: 10, unit: 'RPE', ticks: true }),
  ),
  Timeline: preview(
    280,
    stack(['tl'], 520),
    m('tl', 'Timeline', {
      items: [
        { id: '1', title: 'Evaluación física', timestamp: 'Lun 09:00', description: 'Saltos y velocidad en 30 m.', tone: 'primary' },
        { id: '2', title: 'Alta médica de Elena Torres', timestamp: 'Mar 12:30', tone: 'success' },
        { id: '3', title: 'Partido vs. Atlético Sur', timestamp: 'Sáb 18:00', meta: 'Local', tone: 'accent' },
      ],
    }),
  ),
  Divider: preview(
    100,
    stack(['d1', 'd2']),
    [m('d1', 'Divider'), m('d2', 'Divider', { label: 'Segundo tiempo' })].join('\n'),
  ),
  Tooltip: preview(
    120,
    `<div style="padding:56px 16px 16px"><div id="tt"><div id="tt-button">Añadir jugadora</div></div></div>`,
    `ArgFit.mount(document.getElementById('tt-button'), 'Button', { variant: 'secondary' });
${m('tt', 'Tooltip', { text: 'Suma una jugadora a la convocatoria', open: true })}`,
  ),
};

export const renderPreview = (group, { height, body, script }) =>
  `<!-- @dsCard group="${group}" height=${height} -->
${body}
<script>
${script}
</script>
`;
