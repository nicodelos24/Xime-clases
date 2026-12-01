/**
 * Movimiento con permiso (hallazgo 2, revisión 01-dic).
 *
 * Las animaciones de CSS ya obedecen `prefers-reduced-motion` desde tokens;
 * las de JS (Web Animations) no: hay que preguntar antes de llamar a
 * `.animate()`. Con movimiento reducido no se anima nada y quien llama ya
 * dejó pintado el valor final (estilo inline), así que no hay salto.
 *
 * Sin DOM real: recibe el entorno y el elemento por parámetro para probarlo.
 */

/** Entorno mínimo: `window` en la app, un objeto falso en los tests. */
export type EntornoMovimiento = { matchMedia?: (consulta: string) => { matches: boolean } };

/** ¿El sistema pide reducir movimiento? Sin `matchMedia` se asume que no. */
export function prefiereMenosMovimiento(entorno: EntornoMovimiento = globalThis as EntornoMovimiento): boolean {
  return typeof entorno.matchMedia === 'function'
    && entorno.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Elemento animable mínimo (un `Element` cumple). */
export type Animable<R> = { animate: (fotogramas: Keyframe[] | PropertyIndexedKeyframes, opciones: KeyframeAnimationOptions) => R };

/**
 * `el.animate(...)` solo si el movimiento está permitido; si no, `null`.
 * `reducir` se puede forzar (tests); por defecto se consulta en el momento.
 */
export function animar<R>(
  el: Animable<R>,
  fotogramas: Keyframe[] | PropertyIndexedKeyframes,
  opciones: KeyframeAnimationOptions,
  reducir: boolean = prefiereMenosMovimiento(),
): R | null {
  if (reducir) return null;
  return el.animate(fotogramas, opciones);
}
