/**
 * Derivaciones de presentación del rediseño v6 (01-dic).
 *
 * Eligen qué mostrar a partir de datos que el dominio ya calculó (resumen
 * del día, estados de clase, filas de cobro). No calculan importes, fechas
 * de vencimiento ni estados: si algo de eso cambiara, el cambio va en el
 * dominio (src/cobros.ts, src/resumen.ts), no acá. Sin DOM, para probarlo.
 */
import { finClase, horaClase, type Clase } from './clases.ts';
import { formatoHora } from './reloj.ts';
import type { ResumenHoy } from './resumen.ts';

const plural = (n: number, uno: string, muchos: string) => `${n} ${n === 1 ? uno : muchos}`;

/* ------------------------------------------------------------ Hoy: hero */
export type HeroHoy =
  | { tipo: 'proxima'; clase: Clase; orden: string; meta: string; progreso: string }
  | { tipo: 'completo'; titulo: string; texto: string; progreso: string }
  | { tipo: 'libre'; titulo: string; texto: string; progreso: string };

/**
 * El hero de Hoy muestra UNA cosa: la próxima clase por dar (con su única
 * acción «Marcar como dada»). El progreso del día queda como dato chico.
 */
export function heroDeHoy(r: ResumenHoy): HeroHoy {
  const [dadas, total] = r.anillo;
  const progreso = total === 0 ? '' : `${dadas} de ${total} ${total === 1 ? 'dada' : 'dadas'}`;
  const proxima = r.clases.find((c) => c.estado === 'programada');
  if (proxima) {
    return {
      tipo: 'proxima',
      clase: proxima,
      orden: `Próxima · ${horaClase(proxima)}`,
      meta: `${horaClase(proxima)} – ${formatoHora(finClase(proxima))} · ${plural(proxima.alumnos.length, 'alumno', 'alumnos')}`,
      progreso,
    };
  }
  if (total > 0) {
    return { tipo: 'completo', titulo: 'Día completo', texto: `Diste ${dadas} de ${plural(total, 'clase', 'clases')} de hoy.`, progreso };
  }
  return { tipo: 'libre', titulo: 'Sin clases hoy', texto: 'Cuando agendes una, aparece acá.', progreso };
}

/* ------------------------------------------- Agenda mensual: estado del día */
export type EstadoDiaMes = { estado: 'pordar' | 'dadas' | 'cancelada'; clase: string; texto: string };

/**
 * Estado de un día del calendario (misma regla que v5: si hay alguna
 * cancelada manda «cancelada»; si todas están dadas, «dadas»; si no, «por
 * dar»). Devuelve también el texto para el nombre accesible de la fecha, así
 * el estado no depende solo del color del marcador (hallazgo 5 del informe).
 */
export function estadoDiaMes(delDia: readonly Clase[]): EstadoDiaMes | null {
  if (delDia.length === 0) return null;
  if (delDia.some((c) => c.estado === 'cancelada')) return { estado: 'cancelada', clase: ' tiene-cancelada', texto: 'con una clase cancelada' };
  if (delDia.every((c) => c.estado === 'dada')) return { estado: 'dadas', clase: ' todas-dadas', texto: 'todas las clases dadas' };
  return { estado: 'pordar', clase: '', texto: 'con clases por dar' };
}

/* ------------------------------------------------ Cobros: grupos por urgencia */
export type FilaUrgencia = { dias: number; pagado: boolean; individual: boolean };
export type GrupoCobro = { clave: 'vencidas' | 'sueltas' | 'semana' | 'adelante' | 'pagadas'; titulo: string; indices: number[] };

/**
 * Reparte las filas YA filtradas y ordenadas (ordenarCobros) en tramos de
 * urgencia, sin reordenar dentro de cada tramo. `dias` es el que calculó
 * resumenCobros (negativo = vencida). «Esta semana» = hoy a 7 días, el mismo
 * corte que usa el aviso de vencimientos.
 */
export function gruposDeCobro(filas: readonly FilaUrgencia[]): GrupoCobro[] {
  const grupos: GrupoCobro[] = [
    { clave: 'vencidas', titulo: 'Vencidas', indices: [] },
    { clave: 'sueltas', titulo: 'Clases sueltas sin pagar', indices: [] },
    { clave: 'semana', titulo: 'Vencen esta semana', indices: [] },
    { clave: 'adelante', titulo: 'Más adelante', indices: [] },
    { clave: 'pagadas', titulo: 'Pagadas', indices: [] },
  ];
  const tramo = (f: FilaUrgencia): GrupoCobro['clave'] => {
    if (f.pagado) return 'pagadas';
    if (f.individual) return 'sueltas';
    if (f.dias < 0) return 'vencidas';
    return f.dias <= 7 ? 'semana' : 'adelante';
  };
  filas.forEach((f, i) => grupos.find((g) => g.clave === tramo(f))!.indices.push(i));
  return grupos.filter((g) => g.indices.length > 0);
}
