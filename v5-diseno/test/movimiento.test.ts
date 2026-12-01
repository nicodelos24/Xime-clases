// Hallazgo 2 (revisión 01-dic): las animaciones JS (anillo, brillo) corrían
// 700-900 ms aunque el sistema pidiera reducir movimiento. `animar` decide
// una sola vez: con movimiento reducido no llama a .animate().
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { animar, prefiereMenosMovimiento } from '../src/movimiento.ts';

const elementoFalso = () => {
  const llamadas: unknown[][] = [];
  return { llamadas, animate: (...a: unknown[]) => { llamadas.push(a); return { id: 'anim' }; } };
};

test('con movimiento reducido no se llama a animate() y se devuelve null', () => {
  const el = elementoFalso();
  const r = animar(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 700 }, true);
  assert.equal(r, null);
  assert.equal(el.llamadas.length, 0);
});

test('sin preferencia, animar() delega en animate() con los mismos fotogramas y opciones', () => {
  const el = elementoFalso();
  const fotogramas = [{ opacity: 0 }, { opacity: 1 }];
  const opciones = { duration: 700, easing: 'ease' };
  const r = animar(el, fotogramas, opciones, false);
  assert.deepEqual(r, { id: 'anim' });
  assert.deepEqual(el.llamadas, [[fotogramas, opciones]]);
});

test('prefiereMenosMovimiento lee (prefers-reduced-motion: reduce) del entorno', () => {
  const consultas: string[] = [];
  const entorno = (matches: boolean) => ({ matchMedia: (q: string) => { consultas.push(q); return { matches }; } });
  assert.equal(prefiereMenosMovimiento(entorno(true)), true);
  assert.equal(prefiereMenosMovimiento(entorno(false)), false);
  assert.deepEqual(consultas, ['(prefers-reduced-motion: reduce)', '(prefers-reduced-motion: reduce)']);
  assert.equal(prefiereMenosMovimiento({}), false, 'sin matchMedia (tests, SSR) no se asume reducido');
});
