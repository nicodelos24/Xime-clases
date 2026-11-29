/**
 * Contacto de la ficha (arreglo funcional, retomado de la Pieza B descartada).
 *
 * Tres invariantes del dueño:
 *  - El teléfono se VE en la ficha: si la alumna tiene número, la ficha muestra
 *    el número real, no «sin teléfono cargado».
 *  - El botón de WhatsApp usa `wa.me` con ESE número (con el prefijo de país
 *    configurado), no un enlace genérico sin destinatario.
 *  - Sin número no se inventa un link ni se dice que sí lo hay.
 *
 * Sin DOM y sin reloj: solo texto y URL, para poder probarlo.
 */
import { conPrefijo, telefonoEsValido, PREFIJO_POR_DEFECTO } from './prefijo.ts';

/** Aviso único para un teléfono con formato inseguro o incompleto. */
export const ERROR_CONTACTO =
  'Revisá el teléfono: solo números y los signos +, espacios, guiones y paréntesis.';

/**
 * Formato del deep link: solo dígitos, con el prefijo de país ya aplicado.
 * Devuelve '' si el número trae letras o caracteres de URL: un valor hostil
 * como `123?text=otro` no debe llegar nunca a `wa.me`.
 */
export function numeroWaMe(telefono: string, prefijo = PREFIJO_POR_DEFECTO): string {
  if (!telefonoEsValido(telefono)) return '';
  return conPrefijo(telefono, prefijo).replace(/[^\d]/g, '');
}

/** El número tal como se muestra en la ficha (legible, con + del país). */
export function telefonoVisible(telefono: string, prefijo = PREFIJO_POR_DEFECTO): string {
  const legible = conPrefijo(telefono, prefijo);
  // Si ya traía el prefijo sin «+» («598 99…») se muestra igual como se cargó.
  return legible;
}

/** Saludo pre-cargado; el primer nombre de la alumna, sin inventar nada. */
export function saludoContacto(nombre: string): string {
  const primero = nombre.trim().split(/\s+/)[0] ?? '';
  return primero ? `Hola ${primero}, te escribo de las clases.` : 'Hola, te escribo de las clases.';
}

/** Datos del bloque WhatsApp de la ficha. */
export type BloqueContacto = {
  /** Texto visible del número, o null cuando no hay teléfono cargado. */
  visible: string | null;
  /** Deep link wa.me al número real, o null cuando no hay teléfono. */
  link: string | null;
  /** Ayuda corta cuando no hay número (nunca «sin teléfono» con número). */
  ayuda: string | null;
};

/** Resuelve el bloque de contacto de una ficha; no toca el estado guardado. */
export function bloqueContacto(nombre: string, telefono: string, prefijo = PREFIJO_POR_DEFECTO): BloqueContacto {
  const cargado = String(telefono ?? '').trim();
  const numero = numeroWaMe(cargado, prefijo);
  if (!cargado) {
    return {
      visible: null,
      link: null,
      ayuda: 'Agregá el número en «Teléfono / WhatsApp» para poder escribirle.',
    };
  }
  if (!numero) {
    // El número SE VE tal como se cargó (la dueña encuentra el error), pero
    // no se arma ningún link: wa.me no recibe un valor con letras o `?`.
    return { visible: cargado, link: null, ayuda: ERROR_CONTACTO };
  }
  return {
    visible: telefonoVisible(cargado, prefijo),
    link: `https://wa.me/${numero}?text=${encodeURIComponent(saludoContacto(nombre))}`,
    ayuda: null,
  };
}
