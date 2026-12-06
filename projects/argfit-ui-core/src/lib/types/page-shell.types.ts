export type AfPageShellDensity = 'compact' | 'comfortable';

export type AfPageShellVariant = 'app' | 'dashboard' | 'contained';

/** Overrides for the desktop sidebar toggle. */
export interface AfSidebarLabels {
  readonly expand?: string;
  readonly collapse?: string;
}
