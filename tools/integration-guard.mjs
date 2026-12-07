import { execFileSync } from 'node:child_process';

/**
 * Guard de integración: nadie trabaja sobre una base vieja de `develop`.
 *
 * La regla existe porque ya pasó: una tanda entera se construyó sobre un árbol
 * que estaba 16 commits detrás de `develop`, y tres de esos commits tocaban los
 * mismos archivos. El merge llegó al final, con 24 conflictos, y dos de ellos
 * eran decisiones de diseño enfrentadas que casi se resuelven tirando el trabajo
 * de otra persona. Conciliar al principio cuesta un comando; conciliar al final
 * cuesta una tarde y se presta a perder cosas sin que nadie lo note.
 *
 * El guard compara contra la referencia local `origin/develop` y no va a la red:
 * un hook no puede depender de que haya internet. Por eso informa de cuándo se
 * trajo esa referencia: si está vieja, el `git fetch` sigue siendo parte de la
 * regla y el guard no puede verlo por vos.
 */

const BRANCH = process.env.ARGFIT_INTEGRATION_BRANCH ?? 'origin/develop';
const ESCAPE = 'ARGFIT_ALLOW_STALE_BASE';

function git(...args) {
  // `stderr: 'pipe'`, no 'inherit': las sondas de este guard preguntan por
  // referencias que pueden no existir, y el `fatal:` de git contestando eso no
  // es un error del guard ni tiene que verlo nadie.
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function tryGit(...args) {
  try {
    return git(...args);
  } catch {
    return undefined;
  }
}

/** `--is-ancestor` no imprime nada: lo que informa es el código de salida. */
function contains(ancestor, descendant) {
  try {
    git('merge-base', '--is-ancestor', ancestor, descendant);
    return true;
  } catch {
    return false;
  }
}

if (process.env[ESCAPE]) {
  console.log(
    `Integration guard skipped: ${ESCAPE} is set. The delivery still has to reach develop.`,
  );
  process.exit(0);
}

const target = tryGit('rev-parse', '--verify', `${BRANCH}^{commit}`);
if (!target) {
  // Un clon sin esa referencia (CI superficial, un remoto con otro nombre) no
  // tiene nada contra lo que comparar. Avisar es más útil que fallar.
  console.log(`Integration guard skipped: ${BRANCH} is not present in this clone.`);
  process.exit(0);
}

const head = git('rev-parse', 'HEAD');
const fetchedAt = tryGit('log', '-1', '--format=%cI', target) ?? 'unknown';

if (head === target || contains(target, 'HEAD')) {
  const ahead = tryGit('rev-list', '--count', `${target}..HEAD`) ?? '?';
  console.log(
    `Integration guard passed: HEAD contains ${BRANCH} (${target.slice(0, 7)}, committed ${fetchedAt}); ${ahead} commit(s) ahead.`,
  );
  process.exit(0);
}

const behind = tryGit('rev-list', '--count', `HEAD..${target}`) ?? '?';
const overlap = (tryGit('diff', '--name-only', `HEAD...${target}`) ?? '')
  .split('\n')
  .filter(Boolean);

console.error(`Integration guard failed: this work is built on a stale base.

HEAD does not contain ${BRANCH} (${target.slice(0, 7)}, committed ${fetchedAt}).
It is ${behind} commit(s) behind, across ${overlap.length} file(s).

Reconcile before writing more code, not after:

  git fetch origin develop
  git merge origin/develop        # resolve keeping BOTH intents
  pnpm install --frozen-lockfile  # the merge can move the lockfile
  pnpm test:all

Resolving a conflict by discarding the other side is not reconciling. Keep the
other branch's feature and its tests, keep yours, and say in the commit message
which reading won where the two disagreed.

If the stale base is deliberate, set ${ESCAPE}=1 for this command and say why in
the commit message. The work still has to land on develop.`);
process.exit(1);
