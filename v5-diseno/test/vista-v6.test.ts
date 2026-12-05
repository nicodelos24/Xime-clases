// Derivaciones de presentación del rediseño v6 (01-dic). Solo eligen QUÉ
// mostrar a partir de datos ya calculados por el dominio; no calculan nada
// de cobros ni de agenda.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { Clase } from '../src/clases.ts';
import { resumenHoy } from '../src/resumen.ts';
import { heroDeHoy, bandaHero, estadoDiaMes, gruposDeCobro, vacioAlumnos, vacioClases, vacioCobros, VACIO_HISTORIAL, VACIO_HOY, pendientesDeCobro, ICONO_ESTADO_DIA, marcaEstadoDia, leyendaEstados } from '../src/vista-v6.ts';

const clase = (id: string, minutos: number, estado: Clase['estado'], alumnos = 3): Clase => ({
  id, nombre: `Grupo ${id}`, fecha: '2026-12-01', minutos, duracionMin: 60, estado,
  alumnos: Array.from({ length: alumnos }, (_, i) => ({ id: `${id}${i}`, nombre: `A${i}` })),
} as unknown as Clase);

/* ------------------------------------------------------------ Hoy: hero */
test('hero de Hoy: la próxima es la primera «por dar» por hora, con su franja y alumnos', () => {
  const r = resumenHoy([clase('B', 1050, 'programada', 9), clase('A', 900, 'dada', 12), clase('C', 1200, 'programada')], '2026-12-01', 780);
  const h = heroDeHoy(r);
  assert.equal(h.tipo, 'proxima');
  if (h.tipo !== 'proxima') return;
  assert.equal(h.clase.id, 'B');
  assert.equal(h.orden, 'Próxima · 17:30');
  assert.equal(h.meta, '17:30 – 18:30 · 9 alumnos · en 4 h 30 min');
  assert.equal(h.progreso, '1 de 3 dadas');
});

test('hero de Hoy: la referencia temporal cambia con el reloj («ahora» cuando la clase está en curso)', () => {
  const r = resumenHoy([clase('A', 900, 'programada', 2)], '2026-12-01', 930);
  const h = heroDeHoy(r);
  assert.equal(h.tipo === 'proxima' && h.meta, '15:00 – 16:00 · 2 alumnos · ahora');
  const antes = heroDeHoy(resumenHoy([clase('A', 900, 'programada', 2)], '2026-12-01', 870));
  assert.equal(antes.tipo === 'proxima' && antes.meta, '15:00 – 16:00 · 2 alumnos · en 30 min');
});

test('hero de Hoy: la próxima ya pasó, la próxima es la siguiente hora', () => {
  // A las 16:30 la de 15:00 terminó: la próxima es la de 17:30 (aunque ya
  // pasó su hora de inicio, sigue "por dar"), no «Día completo».
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'programada'), clase('B', 1050, 'programada', 2)], '2026-12-01', 990), 990);
  assert.equal(h.tipo, 'proxima');
  if (h.tipo !== 'proxima') return;
  assert.equal(h.clase.id, 'B');
  assert.equal(h.meta, '17:30 – 18:30 · 2 alumnos · en 1 h');
});

test('hero de Hoy: la última "por dar" ya terminó, no queda ninguna por dar', () => {
  // 18:10: la de 17:30 (1 h de duración) terminó y no hay más "por dar".
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'dada'), clase('B', 1050, 'programada', 2)], '2026-12-01'), 1090);
  assert.equal(h.tipo, 'completo');
});

test('hero de Hoy: con todo dado es «Día completo», sin acción', () => {
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'dada'), clase('B', 1050, 'cancelada')], '2026-12-01', 900));
  assert.deepEqual(h, { tipo: 'completo', titulo: 'Día completo', texto: 'Diste 1 de 1 clase de hoy.', progreso: '1 de 1 dada' });
});

test('hero de Hoy: sin clases (o todas canceladas) es «Sin clases hoy»', () => {
  assert.deepEqual(heroDeHoy(resumenHoy([], '2026-12-01', 900)), {
    tipo: 'libre', titulo: 'Sin clases hoy', texto: 'Cuando agendes una, aparece acá.', progreso: '',
  });
  assert.equal(heroDeHoy(resumenHoy([clase('A', 900, 'cancelada')], '2026-12-01', 900)).tipo, 'libre');
});

test('hero de Hoy: «1 alumno» en singular', () => {
  const h = heroDeHoy(resumenHoy([clase('A', 900, 'programada', 1)], '2026-12-01', 870));
  assert.equal(h.tipo === 'proxima' && h.meta, '15:00 – 16:00 · 1 alumno · en 30 min');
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

/* --------------------------------------------- hallazgo 5: estados vacíos */
test('vacío de Alumnos: «Todavía no hay alumnos» solo cuando no hay ninguno, con «Nuevo alumno»', () => {
  assert.deepEqual(vacioAlumnos({ total: 0, busqueda: 'x', filtros: 2 }), {
    icono: 'persona', titulo: 'Todavía no hay alumnos', texto: 'Cargá el primero para ver su ficha y sus cobros.',
    accion: 'nuevo-alumno', etiqueta: 'Nuevo alumno',
  });
});

test('vacío de Alumnos: búsqueda sin resultados ≠ filtros sin resultados, cada uno con su forma de limpiar', () => {
  assert.deepEqual(vacioAlumnos({ total: 13, busqueda: '  zz ', filtros: 0 }), {
    icono: 'buscar', titulo: 'Sin resultados para tu búsqueda', texto: 'Ningún alumno coincide con «zz».',
    accion: 'limpiar-busqueda', etiqueta: 'Limpiar búsqueda',
  });
  assert.deepEqual(vacioAlumnos({ total: 13, busqueda: '', filtros: 2 }), {
    icono: 'buscar', titulo: 'Ningún alumno con estos filtros', texto: 'Probá con menos filtros o con otra combinación.',
    accion: 'limpiar-filtros', etiqueta: 'Limpiar filtros',
  });
  assert.deepEqual(vacioAlumnos({ total: 13, busqueda: 'zz', filtros: 1 }), {
    icono: 'buscar', titulo: 'Sin resultados para tu búsqueda', texto: 'Ningún alumno coincide con «zz» y los filtros elegidos.',
    accion: 'limpiar-todo', etiqueta: 'Limpiar búsqueda y filtros',
  });
});

test('vacío de Cobros e Historial: mismo componente, mensaje que dice qué hacer', () => {
  assert.deepEqual(vacioCobros({ total: 0, filtroActivo: false }), {
    icono: 'cobros', titulo: 'Todavía no hay cobros', texto: 'Aparecen cuando cargues alumnos con su tarifa.',
    accion: 'ir-alumnos', etiqueta: 'Ir a Alumnos',
  });
  assert.deepEqual(vacioCobros({ total: 4, filtroActivo: true }), {
    icono: 'buscar', titulo: 'Ningún cobro con este filtro', texto: 'Probá con «Todos» para ver la lista completa.',
    accion: 'limpiar-filtro-cobros', etiqueta: 'Ver todos',
  });
  assert.equal(vacioCobros({ total: 4, filtroActivo: false }), null);
  assert.deepEqual(VACIO_HISTORIAL, {
    icono: 'reloj', titulo: 'Todavía no registraste pagos', texto: 'Cuando registres uno, queda acá con su fecha y quién lo cargó.',
    accion: null, etiqueta: null,
  });
});

test('vacío de Hoy: la misma forma que Alumnos y Cobros, con la acción que destraba el día', () => {
  assert.deepEqual(VACIO_HOY, {
    icono: 'hoy', titulo: 'Ninguna clase agendada', texto: 'Agendá una y la ves acá con su horario y quiénes van.',
    accion: 'ir-agendar', etiqueta: 'Agendar una clase',
  });
  // No repite el título del hero, que ya dice «Sin clases hoy» justo arriba.
  const hero = heroDeHoy(resumenHoy([], '2026-12-01'));
  assert.equal(hero.tipo, 'libre');
  if (hero.tipo === 'libre') assert.notEqual(VACIO_HOY.titulo, hero.titulo);
});

test('vacío de Clases: nombra el día elegido y manda al botón «Agendar» que ya está en la vista', () => {
  assert.deepEqual(vacioClases({ esHoy: true }), {
    icono: 'agenda', titulo: 'Sin clases hoy', texto: 'Tocá «Agendar» para sumar una clase a este día.',
    accion: null, etiqueta: null,
  });
  // Un día que no es hoy no puede decir «hoy».
  assert.equal(vacioClases({ esHoy: false }).titulo, 'Sin clases ese día');
  // Sin botón propio: la vista ya trae «Agendar» y duplicarlo sería repetir la acción.
  assert.equal(vacioClases({ esHoy: false }).accion, null);
});

test('los cuatro vacíos comparten la forma del componente y cada uno trae su propio ícono', () => {
  const todos = [
    VACIO_HOY,
    vacioClases({ esHoy: true }),
    vacioAlumnos({ total: 0, busqueda: '', filtros: 0 }),
    vacioCobros({ total: 0, filtroActivo: false })!,
  ];
  for (const v of todos) {
    assert.deepEqual(Object.keys(v).sort(), ['accion', 'etiqueta', 'icono', 'texto', 'titulo']);
    assert.ok(v.icono && v.titulo && v.texto, 'ícono, qué falta y qué hacer');
    // «Qué hacer» siempre está en el texto, haya botón o no.
    assert.match(v.texto, /\.$/);
    assert.equal(v.accion === null, v.etiqueta === null);
  }
  assert.deepEqual(todos.map((v) => v.icono), ['hoy', 'agenda', 'persona', 'cobros']);
});

/* ------------------------- Vuelta 2: pie del hero de Cobros cuenta COBROS */
test('pie de Cobros: un alumno con dos cobros pendientes dice «2 cobros pendientes» (no «2 deben») y el chip marca 2 filas', () => {
  // Carla: su mensualidad vencida y una clase suelta sin pagar = 2 filas.
  const mensuales = [
    { alumno: { id: 'carla' }, dias: -3, pago: null },
    { alumno: { id: 'carla' }, dias: 40, pago: null },             // fuera de la ventana de 7 días
    { alumno: { id: 'bruno' }, dias: -1, pago: { id: 'p1' } },     // pagada
  ];
  const individuales = [{ alumno: { id: 'carla' }, pago: null }];
  const r = pendientesDeCobro(mensuales, individuales);
  assert.equal(r.chip, '2', 'el chip «Deben» es la cantidad de filas');
  assert.deepEqual(r.pie, { numero: 2, texto: 'cobros pendientes' });
});

test('pie de Cobros: singular y sin pendientes', () => {
  assert.deepEqual(pendientesDeCobro([{ alumno: { id: 'a' }, dias: 0, pago: null }], []), { chip: '1', pie: { numero: 1, texto: 'cobro pendiente' } });
  assert.deepEqual(pendientesDeCobro([], [{ alumno: { id: 'a' }, pago: { id: 'p' } }]), { chip: '', pie: { numero: null, texto: 'Sin cobros pendientes' } });
});

/* ------------------------------- Agenda mes/semana: íconos SVG de estado */
test('estado del día: cada estado tiene su propio ícono SVG del sprite (no solo color)', () => {
  assert.deepEqual(ICONO_ESTADO_DIA, { pordar: 'por-dar', dadas: 'dada', cancelada: 'cancelar' });
  assert.equal(new Set(Object.values(ICONO_ESTADO_DIA)).size, 3, 'tres dibujos distintos');
});

test('marca de estado del día: SVG decorativo con el ícono del estado', () => {
  const html = marcaEstadoDia('cancelada');
  assert.match(html, /^<svg class="marca-estado marca-cancelada"[^>]*aria-hidden="true"[^>]*><use href="#i-cancelar"\/><\/svg>$/);
  assert.match(marcaEstadoDia('pordar'), /#i-por-dar/);
  assert.match(marcaEstadoDia('dadas'), /#i-dada/);
});

test('leyenda de estados: lista rotulada con ícono SVG + texto en el orden Por dar, Dada, Cancelada', () => {
  const html = leyendaEstados();
  assert.match(html, /^<ul class="leyenda-estados" aria-label="Referencias de estado de las clases">/);
  const items = [...html.matchAll(/<li[^>]*><svg[^>]*aria-hidden="true"[^>]*><use href="#i-([a-z-]+)"\/><\/svg>([^<]+)<\/li>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(items, [['por-dar', 'Por dar'], ['dada', 'Dada'], ['cancelar', 'Cancelada']]);
  assert.doesNotMatch(html, /<i /, 'sin las marcas geométricas viejas');
});

/* --------------------------------------- Hoy: banda de la próxima clase */
test('banda del hero: mientras queda una «por dar» muestra hora, grupo y chip «Por dar»', () => {
  const r = resumenHoy([clase('A', 900, 'dada'), clase('B', 1050, 'programada', 2)], '2026-12-01', 870);
  assert.deepEqual(bandaHero(r, 870), { hora: '17:30', grupo: 'Grupo B', estado: 'pordar' });
});

test('banda del hero: con el día cerrado muestra la última del día, ya dada (no ofrece acción)', () => {
  const r = resumenHoy([clase('A', 900, 'dada'), clase('B', 1050, 'dada')], '2026-12-01', 1200);
  assert.deepEqual(bandaHero(r, 1200), { hora: '17:30', grupo: 'Grupo B', estado: 'dada' });
});

test('banda del hero: sin clases no hay banda y una cancelada no puede ser la que se muestra', () => {
  assert.equal(bandaHero(resumenHoy([], '2026-12-01', 900), 900), null);
  const r = resumenHoy([clase('A', 900, 'cancelada')], '2026-12-01', 900);
  assert.equal(bandaHero(r, 900), null, 'solo canceladas: no hay banda');
});
