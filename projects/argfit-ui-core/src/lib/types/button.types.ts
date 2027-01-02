export type AfButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type AfButtonSize = 'sm' | 'md' | 'lg';

export type AfButtonType = 'button' | 'submit' | 'reset';

export type AfButtonIconPosition = 'start' | 'end';

/** True requests a short browser vibration. A callback can delegate to a native bridge. */
export type AfButtonHaptic = boolean | (() => void | Promise<void>);
