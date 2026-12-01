// Rediseño v6 sobre la app real: pruebas de navegador de los hallazgos del
// revisor de pantallas (informe 01-dic) y de los comportamientos nuevos.
// Uso: npm run test:e2e   (Chromium real, reloj fijo 01-dic-2026 12:00 UY).
import { test, before, after } from 'node:test';
import { strict as assert } from 'node:assert';
import { arrancar, cerrar, pagina, abrir, BASE, disponible, motivoSalto } from './apoyo.mjs';

const t = (nombre, fn) => test(nombre, { skip: motivoSalto }, fn);
before(async () => { if (disponible) await arrancar(); });
after(async () => { if (disponible) await cerrar(); });

/* ----------------------------------------------- hallazgo 4: arranque */
t('arranque: mientras carga el JS no se muestran clases ni fechas inventadas', async () => {
  const p = await pagina();
  await p.route('**/propuesta.ts*', () => { /* nunca responde: carga eterna */ });
  // Los módulos son diferidos: DOMContentLoaded espera al módulo colgado,
  // así que se mira la página apenas el HTML está parseado.
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.waitForSelector('.tabbar', { state: 'attached' });
  const texto = await p.locator('body').innerText();
  assert.doesNotMatch(texto, /Grupo Martes|Grupo Viernes|17 de noviembre|Noviembre 2026/, 'sin datos de ejemplo');
  assert.match(texto, /Cargando tus clases/);
  assert.equal(await p.getAttribute('html', 'data-arranque'), 'cargando');
  await p.context().close();
});

t('arranque: si el módulo no carga aparece «No pudimos cargar tus clases» y «Reintentar» recarga', async () => {
  const p = await pagina();
  await p.route('**/propuesta.ts*', (r) => r.abort());
  await p.goto(BASE, { waitUntil: 'load' });
  const alerta = p.getByRole('alert').filter({ hasText: 'No pudimos cargar tus clases' });
  await alerta.waitFor({ state: 'visible', timeout: 4000 });
  const reintentar = p.getByRole('button', { name: 'Reintentar' });
  assert.equal(await reintentar.isVisible(), true);
  await p.unroute('**/propuesta.ts*');
  await reintentar.click();
  await p.waitForFunction(() => document.documentElement.dataset.arranque === 'lista', null, { timeout: 8000 });
  assert.equal(await alerta.isVisible(), false);
  await p.context().close();
});

t('arranque: con el módulo cargado la app queda «lista» y sin error', async () => {
  const p = await pagina();
  await abrir(p);
  assert.equal(await p.getByRole('alert').filter({ hasText: 'No pudimos cargar' }).isVisible(), false);
  assert.deepEqual(p.errores, []);
  await p.context().close();
});

/* ------------------------------- hallazgo 2: movimiento reducido en JS */
t('movimiento reducido: el anillo no llama a animate() ni destella y pinta el valor final', async () => {
  const p = await pagina({ reducir: true });
  await p.addInitScript(() => {
    const original = Element.prototype.animate;
    window.__animaciones = [];
    Element.prototype.animate = function (...args) {
      window.__animaciones.push(this.getAttribute('class'));
      return original.apply(this, args);
    };
  });
  await abrir(p);
  assert.deepEqual(await p.evaluate(() => window.__animaciones), [], 'arranque sin animate()');
  // Cambiar el progreso del día (marcar la próxima clase) tampoco anima.
  const id = await p.evaluate(() => window.ximeV5.clases.find((c) => c.fecha === '2026-12-01' && c.estado === 'programada').id);
  await p.evaluate((i) => document.querySelector(`[data-ciclo="${i}"]`).click(), id);
  assert.deepEqual(await p.evaluate(() => window.__animaciones), [], 'cambio de estado sin animate()');
  // Dos cuadros: la transición global de 0,01 ms del modo reducido termina.
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const offset = await p.evaluate(() => Number(getComputedStyle(document.querySelector('.anillo-valor')).strokeDashoffset.replace('px', '')));
  assert.ok(Math.abs(offset - 2 * Math.PI * 38 / 2) < 0.5, `1 de 2 dadas: mitad del anillo (es ${offset})`);
  // Ninguna animación CSS larga ni con demora sigue viva.
  const largas = await p.evaluate(() => document.getAnimations()
    .map((a) => a.effect.getTiming())
    .filter((tm) => Number(tm.duration) > 100 || Number(tm.delay) > 0).length);
  assert.equal(largas, 0);
  await p.context().close();
});

t('movimiento normal: el anillo sí anima su llenado', async () => {
  const p = await pagina();
  await p.addInitScript(() => {
    const original = Element.prototype.animate;
    window.__animaciones = [];
    Element.prototype.animate = function (...args) {
      window.__animaciones.push(this.getAttribute('class'));
      return original.apply(this, args);
    };
  });
  await abrir(p);
  assert.ok((await p.evaluate(() => window.__animaciones)).includes('anillo-valor'));
  await p.context().close();
});
