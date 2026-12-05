/**
 * Derivaciones de presentación del rediseño v6 (01-dic).
 *
 * Eligen qué mostrar a partir de datos que el dominio ya calculó (resumen
 * del día, estados de clase, filas de cobro). No calculan importes, fechas
 * de vencimiento ni estados: si algo de eso cambiara, el cambio va en el
 * dominio (src/cobros.ts, src/resumen.ts), no acá. Sin DOM, para probarlo.
 */
import { finClase, horaClase } from './clases.js?v=202612051929';
import { formatoHora } from './reloj.js?v=202612051929';
const plural = (n, uno, muchos) => `${n} ${n === 1 ? uno : muchos}`;
/**
 * El hero de Hoy muestra UNA cosa: la próxima clase por dar (o «Día
 * completo» cuando no queda ninguna), sin acción: el estado de cada clase
 * lo pone el horario. El progreso del día queda como dato chico (el anillo).
 */
export function heroDeHoy(r, ahoraMinutos) {
    const [dadas, total] = r.anillo;
    const progreso = total === 0 ? '' : `${dadas} de ${total} ${total === 1 ? 'dada' : 'dadas'}`;
    // La próxima sale del resumen, que ya calculó hora y cuánto falta según el
    // reloj (prueba: «en 30 min», «en 3 h», «ahora» cuando está en curso).
    // Si el reloj pasó de todas las "por dar", no queda ninguna: «Día completo».
    const programadas = r.clases.filter((c) => c.estado === 'programada');
    const terminoLaUltima = ahoraMinutos !== undefined && programadas.length > 0
        && programadas.every((c) => ahoraMinutos >= c.minutos + Math.max(1, c.duracionMin));
    // Con reloj: si la última "por dar" ya terminó, no queda ninguna (completo).
    // Sin reloj (tests sin hora) manda la clase elegida por el resumen.
    const proxima = terminoLaUltima ? undefined : r.proxima?.clase;
    if (proxima && r.proxima) {
        return {
            tipo: 'proxima',
            clase: proxima,
            orden: `Próxima · ${r.proxima.hora}`,
            meta: `${r.proxima.hora} – ${formatoHora(finClase(proxima))} · ${plural(proxima.alumnos.length, 'alumno', 'alumnos')} · ${r.proxima.falta}`,
            progreso,
        };
    }
    if (total > 0) {
        return { tipo: 'completo', titulo: 'Día completo', texto: `Diste ${dadas} de ${plural(total, 'clase', 'clases')} de hoy.`, progreso };
    }
    return { tipo: 'libre', titulo: 'Sin clases hoy', texto: 'Cuando agendes una, aparece acá.', progreso };
}
/**
 * Contenido de la banda del hero de Hoy: hora, grupo y chip de estado de la
 * clase que se muestra. Mientras queda una «por dar» es la próxima; cuando ya
 * no queda ninguna, la última del día (como en la composición publicada); si
 * el día no tiene clases, no hay banda. No marca nada: el estado es el que
 * calculó el dominio por horario.
 */
export function bandaHero(r, ahoraMinutos) {
    const h = heroDeHoy(r, ahoraMinutos);
    const clase = h.tipo === 'proxima'
        ? h.clase
        : [...r.clases].reverse().find((c) => c.estado !== 'cancelada');
    if (!clase)
        return null;
    const estado = clase.estado === 'dada' ? 'dada' : clase.estado === 'cancelada' ? 'cancelada' : 'pordar';
    return { hora: horaClase(clase), grupo: clase.nombre, estado };
}
/**
 * Estado de un día del calendario (misma regla que v5: si hay alguna
 * cancelada manda «cancelada»; si todas están dadas, «dadas»; si no, «por
 * dar»). Devuelve también el texto para el nombre accesible de la fecha, así
 * el estado no depende solo del color del marcador (hallazgo 5 del informe).
 */
export function estadoDiaMes(delDia) {
    if (delDia.length === 0)
        return null;
    if (delDia.some((c) => c.estado === 'cancelada'))
        return { estado: 'cancelada', clase: ' tiene-cancelada', texto: 'con una clase cancelada' };
    if (delDia.every((c) => c.estado === 'dada'))
        return { estado: 'dadas', clase: ' todas-dadas', texto: 'todas las clases dadas' };
    return { estado: 'pordar', clase: '', texto: 'con clases por dar' };
}
/**
 * Reparte las filas YA filtradas y ordenadas (ordenarCobros) en tramos de
 * urgencia, sin reordenar dentro de cada tramo. `dias` es el que calculó
 * resumenCobros (negativo = vencida). «Esta semana» = hoy a 7 días, el mismo
 * corte que usa el aviso de vencimientos.
 */
export function gruposDeCobro(filas) {
    const grupos = [
        { clave: 'vencidas', titulo: 'Vencidas', indices: [] },
        { clave: 'sueltas', titulo: 'Clases sueltas sin pagar', indices: [] },
        { clave: 'semana', titulo: 'Vencen esta semana', indices: [] },
        { clave: 'adelante', titulo: 'Más adelante', indices: [] },
        { clave: 'pagadas', titulo: 'Pagadas', indices: [] },
    ];
    const tramo = (f) => {
        if (f.pagado)
            return 'pagadas';
        if (f.individual)
            return 'sueltas';
        if (f.dias < 0)
            return 'vencidas';
        return f.dias <= 7 ? 'semana' : 'adelante';
    };
    filas.forEach((f, i) => grupos.find((g) => g.clave === tramo(f)).indices.push(i));
    return grupos.filter((g) => g.indices.length > 0);
}
/** Alumnos: distingue «no hay ninguno» de «tu búsqueda/filtro no encontró». */
export function vacioAlumnos(e) {
    if (e.total === 0) {
        return { icono: 'persona', titulo: 'Todavía no hay alumnos', texto: 'Cargá el primero para ver su ficha y sus cobros.', accion: 'nuevo-alumno', etiqueta: 'Nuevo alumno' };
    }
    const q = e.busqueda.trim();
    if (q && e.filtros > 0) {
        return { icono: 'buscar', titulo: 'Sin resultados para tu búsqueda', texto: `Ningún alumno coincide con «${q}» y los filtros elegidos.`, accion: 'limpiar-todo', etiqueta: 'Limpiar búsqueda y filtros' };
    }
    if (q) {
        return { icono: 'buscar', titulo: 'Sin resultados para tu búsqueda', texto: `Ningún alumno coincide con «${q}».`, accion: 'limpiar-busqueda', etiqueta: 'Limpiar búsqueda' };
    }
    return { icono: 'buscar', titulo: 'Ningún alumno con estos filtros', texto: 'Probá con menos filtros o con otra combinación.', accion: 'limpiar-filtros', etiqueta: 'Limpiar filtros' };
}
/**
 * Cobros: sin nada que cobrar. Título y acción, sin frase explicativa — la
 * app se entiende sin leer (hallazgo 4 de la revisión prepublicación).
 */
export function vacioCobros(total) {
    if (total === 0) {
        return { icono: 'cobros', titulo: 'Todavía no hay cobros', texto: '', accion: 'ir-alumnos', etiqueta: 'Ir a Alumnos' };
    }
    return null;
}
export const VACIO_HISTORIAL = {
    icono: 'reloj', titulo: 'Todavía no registraste pagos', texto: 'Cuando registres uno, queda acá con su fecha y quién lo cargó.', accion: null, etiqueta: null,
};
/**
 * Hoy: el día sin ninguna clase. Antes era una línea suelta («Sin clases
 * grupales hoy») que no decía qué hacer; ahora usa el mismo componente que
 * Alumnos y Cobros, con la única acción que destraba la vista. El título NO
 * repite el del hero («Sin clases hoy», que ya va en grande justo arriba):
 * nombra lo que falta en la lista.
 */
export const VACIO_HOY = {
    icono: 'hoy', titulo: 'Ninguna clase agendada', texto: 'Agendá una y la ves acá con su horario y quiénes van.', accion: 'ir-agendar', etiqueta: 'Agendar una clase',
};
/**
 * Clases (semana): el día elegido no tiene ninguna. Va SIN botón propio a
 * propósito: la vista ya trae «Agendar» a un dedo de distancia y repetirlo
 * sería ofrecer dos veces la misma acción, así que el texto nombra ese botón.
 */
export function vacioClases(e) {
    return {
        icono: 'agenda',
        titulo: e.esHoy ? 'Sin clases hoy' : 'Sin clases ese día',
        texto: 'Tocá «Agendar» para sumar una clase a este día.',
        accion: null, etiqueta: null,
    };
}
/**
 * Cuenta FILAS de cobro pendientes, no personas: un alumno con la mensualidad
 * y una clase suelta sin pagar suma 2. Mismo corte que el chip «Deben»
 * (vencidas + por vencer en 7 días + clases sueltas sin pagar). No cuenta
 * alumnos únicos: eso ya sería cálculo de dominio.
 */
export function pendientesDeCobro(mensuales, individuales) {
    const n = mensuales.filter((f) => !f.pago && f.dias <= 7).length + individuales.filter((f) => !f.pago).length;
    if (n === 0)
        return { chip: '', pie: { numero: null, texto: 'Sin cobros pendientes' } };
    return { chip: String(n), pie: { numero: n, texto: n === 1 ? 'cobro pendiente' : 'cobros pendientes' } };
}
/* ------------------------- Agenda mes/semana: íconos SVG propios de estado */
/** Ícono del sprite (icons.js) que dibuja cada estado del día: reloj, tilde, cruz. */
export const ICONO_ESTADO_DIA = {
    pordar: 'por-dar', dadas: 'dada', cancelada: 'cancelar',
};
/**
 * Marca de estado dentro de la celda del día. Es decorativa (aria-hidden): el
 * estado ya va en el nombre accesible del botón. La forma del dibujo —reloj,
 * tilde o cruz— distingue el estado sin depender del color.
 */
export function marcaEstadoDia(estado) {
    return `<svg class="marca-estado marca-${estado}" width="12" height="12" aria-hidden="true" focusable="false"><use href="#i-${ICONO_ESTADO_DIA[estado]}"/></svg>`;
}
/** Leyenda compartida por mes y semana: mismo ícono que la celda + su nombre. */
export function leyendaEstados() {
    const items = [['pordar', 'Por dar'], ['dadas', 'Dada'], ['cancelada', 'Cancelada']];
    return `<ul class="leyenda-estados" aria-label="Referencias de estado de las clases">${items
        .map(([e, txt]) => `<li class="ley-${e}"><svg class="ico" width="14" height="14" aria-hidden="true" focusable="false"><use href="#i-${ICONO_ESTADO_DIA[e]}"/></svg>${txt}</li>`)
        .join('')}</ul>`;
}
