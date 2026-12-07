// Live previews of the components the bundle ships. The frame that loads them has
// tokens.css, the fonts, bundle.css and bundle.js already in place.
const preview = (group, height, body, script) =>
  `<!-- @dsCard group="${group}" height=${height} -->
${body}
<script>
${script}
</script>
`;

export const PREVIEWS = {
  Button: preview(
    'Foundation',
    90,
    '<div style="display:flex;gap:12px;flex-wrap:wrap;padding:16px"><div id="primary">Guardar sesión</div><div id="secondary">Cancelar</div><div id="loading">Publicando</div></div>',
    `ArgFit.mount(document.getElementById('primary'), 'Button');
ArgFit.mount(document.getElementById('secondary'), 'Button', { variant: 'secondary' });
ArgFit.mount(document.getElementById('loading'), 'Button', { loading: true });`,
  ),
  Card: preview(
    'Foundation',
    200,
    `<div style="padding:16px;max-width:420px"><div id="card">
  <div afCardHeader><h3 afCardTitle>Carga semanal</h3><p afCardSubtitle>Primera división</p></div>
  <div afCardContent>1.240 minutos planificados, 8% sobre la semana anterior.</div>
</div></div>`,
    `ArgFit.mount(document.getElementById('card'), 'Card');`,
  ),
  DataTable: preview(
    'Data',
    260,
    '<div style="padding:16px"><div id="table"></div></div>',
    `ArgFit.mount(document.getElementById('table'), 'DataTable', {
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
});`,
  ),
  Dialog: preview(
    'Overlays',
    360,
    `<div style="padding:16px"><div id="open">Abrir diálogo</div><div id="dialog">
  <p>La sesión contiene cambios sin publicar.</p>
</div></div>`,
    `const base = { title: 'Publicar entrenamiento', description: 'Confirma los datos antes de continuar.' };
const show = (open) => dialog.update({ ...base, open, onOpenChange: show });
const dialog = ArgFit.mount(document.getElementById('dialog'), 'Dialog', { ...base, open: false, onOpenChange: (open) => show(open) });
ArgFit.mount(document.getElementById('open'), 'Button', { onPressed: () => show(true) });`,
  ),
};
