import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/test/agenda-cobros.test.ts'
s=io.open(p,encoding='utf-8').read()

viejo = "import { cobrosDeLaSemana, estadoCobro, tieneCobros, type FilaAgendaCobro } from '../src/agenda-cobros.ts';"
nuevo = "import { cobrosDeLaSemana, cobrosDelMes, estadoCobro, tieneCobros, type FilaAgendaCobro } from '../src/agenda-cobros.ts';"
assert s.count(viejo)==1, s.count(viejo)
s = s.replace(viejo, nuevo)

s += '''
test('la grilla mensual arranca en el lunes de la semana del día 1 y cierra en domingo', () => {
  // noviembre 2026 empieza un viernes: la grilla lleva 4 celdas de octubre.
  const celdas = cobrosDelMes([], '2026-11-01');
  assert.equal(celdas[0].fecha, '2026-10-26');
  assert.equal(celdas[0].dentroDelMes, false);
  assert.equal(celdas[4].fecha, '2026-11-01');
  assert.equal(celdas[4].dentroDelMes, true);
  // 30 días desde el día 1: cierra el domingo 29 y nunca corta a mitad de semana.
  assert.equal(celdas[celdas.length - 1].fecha, '2026-11-29');
  assert.equal(celdas.length % 7, 0);
  assert.ok(celdas.every((d, i) => i === 0 || d.fecha > celdas[i - 1].fecha));
});

test('la grilla mensual cubre un mes de 31 días sin cortar la última semana', () => {
  // diciembre 2026 empieza martes y tiene 31 días: cierra el domingo 3 de enero.
  const celdas = cobrosDelMes([], '2026-12-01');
  assert.equal(celdas[0].fecha, '2026-11-30');
  assert.equal(celdas[celdas.length - 1].fecha, '2027-01-03');
  assert.equal(celdas.length % 7, 0);
});

test('los vencimientos del mes salen del MISMO resumen que la lista de Cobros', () => {
  const hoy = '2026-11-26';
  const r = resumenCobros(alumnosCobrosDemo, [], hoy);
  const celdas = cobrosDelMes(r.filas.map((f) => ({
    fecha: f.fecha, alumno: f.alumno, estado: estadoCobro(f.dias, Boolean(f.pago)),
  })), '2026-11-01');
  const enMes = celdas.filter((d) => d.dentroDelMes).flatMap((d) => d.cobros);
  // La lista mira 7 días hacia adelante; la grilla solo muestra los que
  // caen dentro de noviembre, sin inventar ni duplicar ninguno.
  const esperados = r.filas.filter((f) => f.fecha >= '2026-11-01' && f.fecha <= '2026-11-30');
  assert.equal(enMes.length, esperados.length);
  assert.deepEqual(
    enMes.map((c) => c.fecha).sort(),
    esperados.map((f) => f.fecha).sort(),
  );
});

test('cada celda del mes lleva los cobros de SU día, ordenados por nombre', () => {
  const celdas = cobrosDelMes([
    fila('2026-11-26', 'Zoe'), fila('2026-11-26', 'Ana', 'vencido'), fila('2026-11-30', 'Bruno'),
  ], '2026-11-01');
  const dia26 = celdas.find((d) => d.fecha === '2026-11-26');
  assert.ok(dia26);
  assert.deepEqual(dia26.cobros.map((c) => c.alumno.nombre), ['Ana', 'Zoe']);
  assert.equal(celdas.find((d) => d.fecha === '2026-11-30')?.cobros.length, 1);
  assert.equal(celdas.find((d) => d.fecha === '2026-11-15')?.cobros.length, 0);
});
'''
io.open(p,'w',encoding='utf-8').write(s)
print('test ok')
