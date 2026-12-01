// Iconos v6 (01-dic): el sprite de icons.js es el set propio de 29 iconos
// (rejilla 24, trazo --ico-trazo, tinte suave 16 %) y conserva todos los
// `#i-…` que ya usan index.html y propuesta.ts.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const leer = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

function sprite(): Map<string, string> {
  let html = '';
  const documento = { body: { insertAdjacentHTML: (_: string, h: string) => { html += h; } } };
  runInNewContext(leer('icons.js'), { document: documento, window: {} });
  const out = new Map<string, string>();
  for (const m of html.matchAll(/<symbol id="([^"]+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g)) out.set(m[1], `${m[2]}|${m[3]}`);
  return out;
}

const V6 = ['hoy', 'agenda', 'alumnos', 'cobros', 'mas', 'agregar', 'mas-simple', 'editar', 'cancelar', 'cerrar',
  'aviso', 'alerta', 'dada', 'check', 'por-dar', 'whatsapp', 'efectivo', 'transferencia', 'deshacer', 'izquierda',
  'derecha', 'buscar', 'ajustes', 'tema', 'mensual', 'por-clase', 'persona', 'sin-conexion', 'destello'];

test('el sprite trae los 29 iconos v6', () => {
  const ids = sprite();
  assert.equal(V6.length, 29);
  assert.deepEqual(V6.filter((n) => !ids.has(`i-${n}`)), []);
});

test('todos los #i-… que referencian index.html y propuesta.ts existen en el sprite', () => {
  const ids = sprite();
  const fuentes = leer('index.html') + leer('propuesta.ts');
  const usados = new Set([...fuentes.matchAll(/#i-([a-z0-9-]+)/g)].map((m) => m[1]));
  // Iconos pasados por nombre a abrirDialogoCobros(…, 'nombre', …).
  for (const m of fuentes.matchAll(/abrirDialogoCobros\([^;]*?,\s*'([a-z0-9-]+)',\s*(?:contenido|`|'|pagos|origen|\w)/g)) usados.add(m[1]);
  for (const n of ['alumnos', 'reloj', 'campana', 'ajustes']) usados.add(n);
  const faltan = [...usados].filter((n) => !ids.has(`i-${n}`));
  assert.deepEqual(faltan, []);
});

test('misma métrica en todo el set: viewBox 24 y trazo de la variable --ico-trazo', () => {
  const malos = [...sprite()].filter(([, v]) => {
    const [vb, cuerpo] = v.split('|');
    return vb !== '0 0 24 24' || !cuerpo.includes('var(--ico-trazo');
  }).map(([id]) => id);
  assert.deepEqual(malos, []);
});
