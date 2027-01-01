export type AfPasswordStrength = 'weak' | 'medium' | 'strong';

const MEDIUM_SCORE = 30;
const STRONG_SCORE = 80;
const REFERENCE_LENGTH = 8;

/** Puntos que aporta cada clase de carácter según esté presente o no. */
const CHARACTER_CLASSES = [
  { pattern: /[0-9]/, present: 25, absent: 25 / 4 },
  { pattern: /[a-zA-Z]/, present: 10 / 3, absent: 10 / 6 },
  { pattern: /[!@#$%^&*?_~.,;=]/, present: 35, absent: 35 / 6 },
  { pattern: /[A-Z]/, present: 30, absent: 30 / 6 },
] as const;

/**
 * Orienta a quien escribe; no es una política de seguridad.
 *
 * Conserva los puntajes y umbrales del medidor de PrimeNG que reemplaza, para que una
 * misma contraseña siga cayendo en el mismo nivel.
 */
export function afPasswordStrength(value: string): AfPasswordStrength | null {
  if (!value) {
    return null;
  }

  const variety = CHARACTER_CLASSES.reduce(
    (total, { pattern, present, absent }) => total + (pattern.test(value) ? present : absent),
    0,
  );
  const score = variety * (value.length / REFERENCE_LENGTH);

  if (score >= STRONG_SCORE) {
    return 'strong';
  }
  return score >= MEDIUM_SCORE ? 'medium' : 'weak';
}
