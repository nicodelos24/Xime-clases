/**
 * Espejo de las pantallas de la app v5 (prototipo HTML): estado de las clases
 * del día, de la semana y los KPIs de la vista Hoy.
 *
 * Puro y sin reloj propio: la hora entra por parámetro, así los tests usan
 * `relojFalso` y la UI usa el reloj del dispositivo.
 */
import type { Clase } from './clases.ts';
import { lunesDe, sumarDias } from './fechas.ts';
import type { InstanteMs, Reloj } from './reloj.ts';

export type ResumenHoy = {
  fecha: string;
  /** Clases de esa fecha, ordenadas por hora. */
  clases: Clase[];
  /** Cuántas de ellas siguen "por dar" (programadas). */
  porDar: number;
  /** Cuántas quedaron dadas (o canceladas y contadas aparte abajo). */
  dadas: number;
  canceladas: number;
  /** Para el anillo: [dadas, total] de las clases no canceladas. */
  anillo: [number, number];
  /** "1 clase grupal por dar" / "2 clases grupales por dar"… */
  frase: string;
  /** La primera clase "por dar" del día, con su hora y cuánto falta. */
  proxima?: {
    clase: Clase;
    /** "15:00" */
    hora: string;
    /** "en 30 min" / "en 3 h" / "ahora" (clase en curso) / "ya pasó" */
    falta: string;
  };
  /** ¿Pasó la primera hora del día? (para el saludo de la barra) */
  algunaClasePasada: boolean;
};

const plural = (n: number, uno: string, muchos: string) => (n === 1 ? uno : muchos);

/** "15:00" a partir de los minutos locales del día (0 = medianoche). */
function horaDeMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Cuánto falta para una clase, en lenguaje de todos los días.
 * `ahora` son los minutos locales del reloj (0 = medianoche), el mismo eje
 * que `Clase.minutos`, así no depende de husos: si la clase está en curso
 * (entre su inicio y su fin) dice «ahora».
 */
export function faltaParaClase(clase: Clase, ahora: number): string {
  const inicio = clase.minutos;
  const fin = inicio + Math.max(1, clase.duracionMin);
  if (ahora >= inicio && ahora < fin) return 'ahora';
  const diff = inicio - ahora;
  if (diff <= 0) return 'ya pasó';
  if (diff < 60) return `en ${diff} min`;
  if (diff < 60 * 24) {
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return m === 0 ? `en ${h} h` : `en ${h} h ${m} min`;
  }
  const dias = Math.round(diff / (60 * 24));
  return `en ${plural(dias, 'día', 'días')}`;
}

/**
 * La próxima clase "por dar" del día, con su hora y cuánto falta.
 * La que ya terminó sigue "por dar" (el chip la lista igual): si terminó, la
 * próxima es la siguiente. Así el hero nunca promete una clase que ya pasó.
 */
export function proximaClaseDe(
  programadas: readonly Clase[],
  ahora: number,
): { clase: Clase; hora: string; falta: string } | undefined {
  const siguiente = programadas.find((c) => ahora < c.minutos + Math.max(1, c.duracionMin))
    ?? programadas[programadas.length - 1];
  if (!siguiente) return undefined;
  return { clase: siguiente, hora: horaDeMinutos(siguiente.minutos), falta: faltaParaClase(siguiente, ahora) };
}

/** Resumen de un día concreto (ya reconciliado).
 *
 * `ahoraMinutos` es opcional: si se pasa, el resumen calcula también la
 * próxima clase con su hora y cuánto falta (el hero de Hoy lo muestra). */
export function resumenHoy(clases: Clase[], fecha: string, ahoraMinutos?: number): ResumenHoy {
  const delDia = clases
    .filter((c) => c.fecha === fecha)
    .sort((a, b) => a.minutos - b.minutos);

  const programadas = delDia.filter((c) => c.estado === 'programada');
  const dadas = delDia.filter((c) => c.estado === 'dada');
  const canceladas = delDia.filter((c) => c.estado === 'cancelada');
  const activas = delDia.filter((c) => c.estado !== 'cancelada');

  const porDar = programadas.length;
  // La próxima es la primera "por dar" cuya franja no terminó (delDia ya está
  // ordenado por hora); con reloj, trae hora y cuánto falta.
  const proxima = ahoraMinutos !== undefined
    ? proximaClaseDe(programadas, ahoraMinutos)
    : undefined;
  return {
    fecha,
    clases: delDia,
    porDar,
    dadas: dadas.length,
    canceladas: canceladas.length,
    anillo: [dadas.length, activas.length],
    frase:
      porDar === 0
        ? 'Sin clases por dar'
        : `${porDar} ${plural(porDar, 'clase grupal', 'clases grupales')} por dar`,
    ...(proxima ? { proxima } : {}),
    algunaClasePasada: dadas.length > 0 || delDia.some((c) => c.estado === 'dada'),
  };
}

/** ¿El día tiene alguna clase? (para el punto de la tira). */
export function tieneClases(clases: Clase[], fecha: string): boolean {
  return clases.some((c) => c.fecha === fecha);
}

/** Las clases de un día en orden de hora. */
export function clasesDelDia(clases: Clase[], fecha: string): Clase[] {
  return clases.filter((c) => c.fecha === fecha).sort((a, b) => a.minutos - b.minutos);
}

/** Clases de la semana (lunes a domingo) de la fecha dada, en orden de día. */
export function clasesDeLaSemana(clases: Clase[], fecha: string): { fecha: string; clases: Clase[] }[] {
  const lunes = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => {
    const dia = sumarDias(lunes, i);
    return { fecha: dia, clases: clasesDelDia(clases, dia) };
  });
}

/**
 * Reconciliación de arranque: corre la función inyectada con el reloj de la
 * app. Desde el 23/11 el reconciliador del dominio NO marca nada (el
 * auto-marcado por reloj está descartado): sirve para dejar un único camino
 * al abrir la app, tocar el cron y volver del segundo plano.
 */
export function alAbrir<T extends { estado: string }>(
  clases: T[],
  reconciliar: (cs: T[], ahora: InstanteMs) => T[],
  reloj: Reloj,
): T[] {
  return reconciliar(clases, reloj.ahora());
}
