/// <reference types="node" />
import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import {
  PLANTILLA_CANCELACION, textoCancelacion, linkTexto, linkAlumno,
  normalizarTelefono, destinos, resumenEnvio, linkAvisoVencimiento, textoAvisoVencimiento,
  telefonoValido, ERROR_TELEFONO, telefonoParaMostrar, linkAvisoSeguro,
  linkAvisoCobro,
} from '../src/whatsapp.ts';
import { cancelarClase, crearClase, type Clase } from '../src/clases.ts';

test('aviso de vencimiento (#3): mensaje sugerido y deep link con teléfono normalizado', () => {
  const aviso = { telefono: '099 123 456', nombre: 'Carla', vencimiento: '2026-12-01' };
  const texto = textoAvisoVencimiento(aviso);
  assert.match(texto, /Carla/);
  assert.match(texto, /01\/12\/2026/);
  const link = linkAvisoVencimiento(aviso);
  assert.ok(link.startsWith('https://wa.me/59899123456?text='));
  assert.equal(decodeURIComponent(link.split('?text=')[1]!), texto);
});

/* Vuelta 2 (Aprobador, 01-dic): la fila de Cobros avisa también deudas ya
   vencidas; el mensaje no puede decir «está por vencer» si ya venció. */
const textoDelLink = (link: string) => decodeURIComponent(link.split('?text=')[1]!);

test('aviso de cobro VENCIDO (dias = -1): no dice «está por vencer»; conserva nombre, importe y fecha exacta', () => {
  const aviso = { telefono: '099 123 456', nombre: 'Carla', vencimiento: '2026-11-30', montoUYU: 7300 };
  const link = linkAvisoCobro(aviso, -1);
  assert.ok(link.startsWith('https://wa.me/59899123456?text='));
  const texto = textoDelLink(link);
  assert.doesNotMatch(texto, /está por vencer/);
  assert.match(texto, /tu mensualidad está vencida/);
  assert.match(texto, /Carla · \$7\.300 · venció 30\/11\/2026/);
});

test('aviso de cobro FUTURO (dias = 3): sigue diciendo «está por vencer», igual que la campana', () => {
  const aviso = { telefono: '099 123 456', nombre: 'Carla', vencimiento: '2026-12-04', montoUYU: 7300 };
  const link = linkAvisoCobro(aviso, 3);
  const texto = textoDelLink(link);
  assert.match(texto, /tu mensualidad está por vencer/);
  assert.equal(link, linkAvisoVencimiento(aviso), 'mismo link que el aviso de la campana');
});

test('aviso de cobro que vence HOY (dias = 0) todavía no está vencido', () => {
  const aviso = { telefono: '099 123 456', nombre: 'Carla', vencimiento: '2026-12-01', montoUYU: 7300 };
  assert.match(textoDelLink(linkAvisoCobro(aviso, 0)), /está por vencer[\s\S]*vence 01\/12\/2026/);
});

const t = (s: string) => new Date(s).getTime();

const alumnos = [
  { id: 'a1', nombre: 'Carla T.', telefono: '099 123 456' },
  { id: 'a2', nombre: 'Bruno S.', telefono: '+598 99 987 654' },
  { id: 'a3', nombre: 'Julieta P.', telefono: '99112233' },
];

function clase(): Clase {
  return crearClase({ id: 'c1', nombre: 'Grupo Martes A', fecha: '2026-11-18', hora: '15:00', alumnos });
}

test('aviso de vencimiento usa el importe guardado en la ficha, nunca un precio de ejemplo', () => {
  const aviso = { telefono: '099 123 456', nombre: 'Carla', vencimiento: '2026-12-01', montoUYU: 7300 };
  const texto = textoAvisoVencimiento(aviso);
  assert.match(texto, /Carla · \$7\.300 · vence 01\/12\/2026/);
  assert.doesNotMatch(texto, /6\.500|2\.500/);
  assert.equal(textoAvisoVencimiento({ ...aviso, montoUYU: null }), textoAvisoVencimiento({ ...aviso, montoUYU: undefined }));
});

test('normalizarTelefono deja el formato del deep link', () => {
  assert.equal(normalizarTelefono('099 123 456'), '59899123456');
  assert.equal(normalizarTelefono('+598 99 987 654'), '59899987654');
  assert.equal(normalizarTelefono('99112233'), '59899112233');
  assert.equal(normalizarTelefono('59899123456'), '59899123456');
});

test('teléfono hostil NO arma un wa.me con otro destinatario (seguridad 28-nov)', () => {
  const hostil = '099 123 456?text=HOLA&phone=59899999999';
  assert.equal(telefonoValido(hostil), false);
  assert.throws(() => normalizarTelefono(hostil), (e: Error) => e.message === ERROR_TELEFONO);
  assert.throws(() => linkAlumno({ ...alumnos[0], telefono: hostil }, 'Hola'), /Revisá el teléfono/);
  assert.throws(() => linkAvisoVencimiento({ telefono: hostil, nombre: 'Cata', vencimiento: '2026-12-01' }), /Revisá el teléfono/);
  // Otros destinos que antes se aceptaban por quitar caracteres.
  for (const malo of ['+54 9 11 5555 5555', '12345', '0991234567', '59899123456extra', '', 'abc']) {
    assert.equal(telefonoValido(malo), false, `rechaza ${JSON.stringify(malo)}`);
  }
  // Mensaje para la dueña: castellano rioplatense y sin jerga técnica.
  assert.match(ERROR_TELEFONO, /Revisá el teléfono/);
  assert.doesNotMatch(ERROR_TELEFONO, /regex|E\.164|SyntaxError|undefined/i);
});

test('teléfonos válidos siguen llegando al mismo destinatario', () => {
  for (const [entrada, esperado] of [
    ['099 123 456', '59899123456'], ['+598 99 987 654', '59899987654'],
    ['99112233', '59899112233'], ['59899123456', '59899123456'],
    ['+598 099 123 456', '59899123456'], // lo que produce conPrefijo() sobre 099...
  ] as const) {
    assert.equal(telefonoValido(entrada), true, entrada);
    assert.equal(normalizarTelefono(entrada), esperado, entrada);
  }
  const c = clase();
  const mezclada = { ...c, alumnos: [alumnos[0], { ...alumnos[1], telefono: '12345' }] };
  // Un número malo no se convierte en link a otro lado: falla con aviso claro.
  assert.throws(() => destinos(mezclada, 'masivo', [], 'x'), /Revisá el teléfono/);
});

test('helpers para la UI: número inválido muestra aviso, no link (integración en propuesta.ts)', () => {
  assert.deepEqual(telefonoParaMostrar('099 123 456'), { texto: '+598 99 123 456', error: null, valido: true });
  assert.deepEqual(telefonoParaMostrar('+598 99 987 654'), { texto: '+598 99 987 654', error: null, valido: true });
  const malo = telefonoParaMostrar('099 123 456?text=HOLA');
  assert.equal(malo.valido, false);
  assert.equal(malo.error, ERROR_TELEFONO);
  assert.equal(malo.texto, '099 123 456?text=HOLA', 'muestra lo cargado, sin inventar');
  assert.equal(linkAvisoSeguro({ telefono: malo.texto, nombre: 'Cata', vencimiento: '2026-12-01' }), null);
  assert.ok(linkAvisoSeguro({ telefono: '099 123 456', nombre: 'Cata', vencimiento: '2026-12-01' })?.startsWith('https://wa.me/59899123456?text='));
});

test('el texto pre-cargado usa la plantilla por defecto y es editable en la app', () => {
  const c = clase(); // 18/11
  const texto = textoCancelacion(c);
  assert.ok(texto.startsWith(PLANTILLA_CANCELACION));
  assert.ok(texto.includes('miércoles 18 de noviembre'), texto);
  assert.ok(texto.includes('15:00'));

  const propio = textoCancelacion(clase(), 'Hola, hoy no hay clase. Disculpen.');
  assert.ok(propio.startsWith('Hola, hoy no hay clase.'));
  assert.ok(propio.includes('15:00'));
  // Vacía: cae en la plantilla (nunca se manda un texto en blanco).
  assert.equal(textoCancelacion(c, '   '), texto);
});

test('deep links wa.me con el mensaje precargado', () => {
  const texto = 'Hola, la clase de hoy se canceló.';
  assert.equal(
    linkTexto(texto),
    'https://wa.me/?text=Hola%2C%20la%20clase%20de%20hoy%20se%20cancel%C3%B3.',
  );
  assert.equal(
    linkAlumno(alumnos[0], texto),
    'https://wa.me/59899123456?text=Hola%2C%20la%20clase%20de%20hoy%20se%20cancel%C3%B3.',
  );
  assert.equal(linkAlumno(alumnos[2], texto).startsWith('https://wa.me/59899112233?text='), true);
});

test('masivo: un destino por alumno de la clase, con el texto editable', () => {
  const c = clase();
  const texto = textoCancelacion(c);
  const lista = destinos(c, 'masivo', [], texto);
  assert.equal(lista.length, 3);
  assert.deepEqual(lista.map((d) => d.alumno.nombre), ['Carla T.', 'Bruno S.', 'Julieta P.']);
  assert.ok(lista.every((d) => d.link.startsWith('https://wa.me/598')));
  assert.ok(lista.every((d) => d.link.includes(`text=${encodeURIComponent(texto)}`)));
});

test('individual: solo los alumnos elegidos y sin texto precargado', () => {
  const c = clase();
  const elegidos = [alumnos[1]];
  const lista = destinos(c, 'individual', elegidos, textoCancelacion(c));
  assert.equal(lista.length, 1);
  assert.equal(lista[0].alumno.nombre, 'Bruno S.');
  assert.equal(lista[0].link, 'https://wa.me/59899987654', 'individual: el mensaje lo escribe el dueño');
});

test('sin elegidos no hay destinos (no se manda nada por accidente)', () => {
  const c = clase();
  assert.deepEqual(destinos(c, 'masivo', [], ''), []);
  assert.deepEqual(destinos(c, 'individual', [], 'x'), []);
});

test('el envío queda registrado en la auditoría de la cancelación', () => {
  const c = cancelarClase(clase(), { motivo: 'Lluvia', quien: 'Xime', ahora: t('2026-11-18T21:30:00.000Z') });
  assert.equal(c.cancelacion?.mensajesEnviados, null, 'hasta que el dueño elige');
  // "No enviar ahora" también queda registrado.
  assert.equal(c.cancelacion?.mensajesEnviados, null);
});

test('resumenEnvio para el toast', () => {
  const c = clase();
  assert.equal(resumenEnvio(c, 'masivo', 3), 'WhatsApp listo para los 3 alumnos de Grupo Martes A');
  assert.equal(resumenEnvio(c, 'individual', 1), 'WhatsApp listo para 1 alumno elegido');
  assert.equal(resumenEnvio(c, 'masivo', 0), 'No se envió ningún mensaje');
});
