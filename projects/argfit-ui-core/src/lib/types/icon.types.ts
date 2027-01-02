/**
 * Curated set of icon names supported by `<af-icon>`.
 *
 * ArgFit owns these stable names independently of the underlying icon set.
 * Grouped by intent. When adding a name, add it to `AF_ICON_NAMES` below and to
 * the registry in `af-icon.component.ts`; the primitive's spec renders every
 * name and fails if one does not resolve.
 */
export type AfBuiltInIconName =
  // ── Navegación y dirección ──────────────────────────────────────────
  | 'arrow-down'
  | 'arrow-left'
  | 'arrow-right'
  | 'arrow-up'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-up'
  | 'external-link'
  | 'home'
  | 'menu'
  | 'more-horizontal'
  | 'more-vertical'
  // ── Acciones ────────────────────────────────────────────────────────
  | 'check'
  | 'check-square'
  | 'copy'
  | 'download'
  | 'edit'
  | 'filter'
  | 'maximize'
  | 'minimize'
  | 'move'
  | 'pause'
  | 'play'
  | 'plus'
  | 'refresh-cw'
  | 'repeat'
  | 'save'
  | 'search'
  | 'share-2'
  | 'trash'
  | 'undo-2'
  | 'upload'
  | 'x'
  // ── Estado y feedback ───────────────────────────────────────────────
  | 'alert-triangle'
  | 'bell'
  | 'circle-alert'
  | 'circle-check'
  | 'clock'
  | 'eye'
  | 'eye-off'
  | 'info'
  // ── Conectividad y dispositivo ──────────────────────────────────────
  | 'battery'
  | 'bluetooth'
  | 'cpu'
  | 'monitor'
  | 'wifi'
  | 'wifi-off'
  // ── Datos y visualización ───────────────────────────────────────────
  | 'activity'
  | 'bar-chart-3'
  | 'columns-3'
  | 'grid-2x2'
  | 'kanban'
  | 'layout-dashboard'
  | 'list'
  | 'panel-top'
  | 'pie-chart'
  | 'table'
  | 'target'
  | 'zap'
  // ── Contenido ───────────────────────────────────────────────────────
  | 'calendar'
  | 'calendar-days'
  | 'dumbbell'
  | 'file-text'
  | 'image'
  | 'map-pin'
  | 'stethoscope'
  | 'trophy'
  | 'video'
  // ── Identidad ───────────────────────────────────────────────────────
  | 'log-in'
  | 'log-out'
  | 'settings'
  | 'user'
  | 'users';

/**
 * Namespaced icon registered by an ArgFit icon provider.
 *
 * The namespace keeps third-party collections from colliding with ArgFit's
 * stable built-in names. Examples: `tabler:alarm-clock`, `hero:user`.
 */
export type AfExternalIconName = `${string}:${string}`;

/** Any built-in or explicitly registered icon accepted by `<af-icon>`. */
export type AfIconName = AfBuiltInIconName | AfExternalIconName;

/**
 * Runtime catalog used by Storybook and the render test for each built-in icon.
 */
export const AF_ICON_NAMES: readonly AfBuiltInIconName[] = [
  'activity',
  'alert-triangle',
  'arrow-down',
  'arrow-left',
  'arrow-right',
  'arrow-up',
  'bar-chart-3',
  'battery',
  'bell',
  'bluetooth',
  'calendar',
  'calendar-days',
  'check',
  'check-square',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'chevron-up',
  'circle-alert',
  'circle-check',
  'clock',
  'columns-3',
  'copy',
  'cpu',
  'download',
  'dumbbell',
  'edit',
  'external-link',
  'eye',
  'eye-off',
  'file-text',
  'filter',
  'grid-2x2',
  'home',
  'image',
  'info',
  'kanban',
  'layout-dashboard',
  'list',
  'log-in',
  'log-out',
  'map-pin',
  'maximize',
  'menu',
  'minimize',
  'monitor',
  'more-horizontal',
  'more-vertical',
  'move',
  'panel-top',
  'pause',
  'pie-chart',
  'play',
  'plus',
  'refresh-cw',
  'repeat',
  'save',
  'search',
  'settings',
  'share-2',
  'stethoscope',
  'table',
  'target',
  'trash',
  'trophy',
  'undo-2',
  'upload',
  'user',
  'users',
  'video',
  'wifi',
  'wifi-off',
  'x',
  'zap',
];

/**
 * Visual scale presets for `<af-icon>`. Numbers in pixels per step.
 */
export type AfIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/**
 * Semantic colour tone for an icon. Maps to ArgFit `--af-*` tokens.
 */
export type AfIconTone = 'default' | 'muted' | 'primary' | 'success' | 'warning' | 'danger';
