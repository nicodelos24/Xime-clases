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
