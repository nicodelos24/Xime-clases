// Derivaciones de presentación del rediseño v6 (01-dic). Solo eligen QUÉ
// mostrar a partir de datos ya calculados por el dominio; no calculan nada
// de cobros ni de agenda.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { Clase } from '../src/clases.ts';
import { resumenHoy } from '../src/resumen.ts';
import { heroDeHoy, estadoDiaMes, gruposDeCobro } from '../src/vista-v6.ts';

const clase = (id: string, minutos: number, estado: Clase['estado'], alumnos = 3): Clase => ({
  id, nombre: `Grupo ${id}`, fecha: '2026-12-01', minutos, duracionMin: 60, estado,
  alumnos: Array.from({ length: alumnos }, (_, i) => ({ id: `${id}${i}`, nombre: `A${i}` })),
} as unknown as Clase);

/* ------------------------------------------------------------ Hoy: hero */
test('hero de Hoy: la próxima es la primera «por dar» por hora, con su franja y alumnos', () => {
  const r = resumenHoy([clase('B', 1050, 'programada', 9), clase('A', 900, 'dada', 12), clase('C', 1200, 'programada')], '2026-12-01');
  const h = heroDeHoy(r);
  assert.equal(h.tipo, 'proxima');
  if (h.tipo !== 'proxima') return;
  assert.equal(h.clase.id, 'B');
  assert.equal(h.orden, 'Próxima · 17:30');
  assert.equal(h.meta, '17:30 – 18:30 · 9 alumnos');
  assert.equal(h.progreso, '1 de 3 dadas');
});

test('hero de Hoy: con todo dado es «Día completo», sin acción', () => {
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'dada'), clase('B', 1050, 'cancelada')], '2026-12-01'));
  assert.deepEqual(h, { tipo: 'completo', titulo: 'Día completo', texto: 'Diste 1 de 1 clase de hoy.', progreso: '1 de 1 dada' });
});

test('hero de Hoy: sin clases (o todas canceladas) es «Sin clases hoy»', () => {
  assert.deepEqual(heroDeHoy(resumenHoy([], '2026-12-01')), {
    tipo: 'libre', titulo: 'Sin clases hoy', texto: 'Cuando agendes una, aparece acá.', progreso: '',
  });
  assert.equal(heroDeHoy(resumenHoy([clase('A', 900, 'cancelada')], '2026-12-01')).tipo, 'libre');
});

test('hero de Hoy: «1 alumno» en singular', () => {
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'programada', 1)], '2026-12-01'));
  assert.equal(h.tipo === 'proxima' && h.meta, '15:00 – 16:00 · 1 alumno');
});

/* ------------------------------------------- Agenda mensual: estado del día */
test('estado del día en el mes: misma regla v5 (cancelada > todas dadas > por dar) con texto propio', () => {
  assert.equal(estadoDiaMes([]), null, 'día sin clases: sin estado');
  assert.deepEqual(estadoDiaMes([clase('A', 900, 'programada')]), { estado: 'pordar', clase: '', texto: 'con clases por dar' });
  assert.deepEqual(estadoDiaMes([clase('A', 900, 'dada'), clase('B', 1050, 'programada')]), { estado: 'pordar', clase: '', texto: 'con clases por dar' });
  assert.deepEqual(estadoDiaMes([clase('A', 900, 'dada'), clase('B', 1050, 'dada')]), { estado: 'dadas', clase: ' todas-dadas', texto: 'todas las clases dadas' });
  assert.deepEqual(estadoDiaMes([clase('A', 900, 'dada'), clase('B', 1050, 'cancelada')]), { estado: 'cancelada', clase: ' tiene-cancelada', texto: 'con una clase cancelada' });
});

/* ------------------------------------------------ Cobros: grupos por urgencia */
test('cobros por urgencia: vencidas, sueltas sin pagar, esta semana, más adelante, pagadas (sin grupos vacíos)', () => {
  const filas = [
    { dias: 12, pagado: false, individual: false },  // 0 más adelante
    { dias: -3, pagado: false, individual: false },  // 1 vencida
    { dias: 0, pagado: false, individual: false },   // 2 esta semana (hoy)
    { dias: -1, pagado: true, individual: false },   // 3 pagada
    { dias: -1, pagado: false, individual: true },   // 4 clase suelta sin pagar
    { dias: 7, pagado: false, individual: false },   // 5 esta semana (borde)
    { dias: -9, pagado: false, individual: false },  // 6 vencida
  ];
  assert.deepEqual(gruposDeCobro(filas), [
    { clave: 'vencidas', titulo: 'Vencidas', indices: [1, 6] },
    { clave: 'sueltas', titulo: 'Clases sueltas sin pagar', indices: [4] },
    { clave: 'semana', titulo: 'Vencen esta semana', indices: [2, 5] },
    { clave: 'adelante', titulo: 'Más adelante', indices: [0] },
    { clave: 'pagadas', titulo: 'Pagadas', indices: [3] },
  ]);
  assert.deepEqual(gruposDeCobro([]), []);
  assert.deepEqual(gruposDeCobro([{ dias: 3, pagado: false, individual: false }]).map((g) => g.clave), ['semana']);
});
