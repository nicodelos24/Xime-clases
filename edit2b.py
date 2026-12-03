import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/propuesta.ts'
s=io.open(p,encoding='utf-8').read()

ancla = '/** Un toque en cualquier tarjeta de cobro abre la ficha con su historial. */'
assert s.count(ancla)==1, s.count(ancla)

nuevo = '''/* ------------------------------------------------- vista MENSUAL de Cobros */

/** Mes mirado en Cobros, o el mes de hoy la primera vez (mismo criterio que Clases). */
function mesCobrosAbierto(): string {
  return mesCobros ?? mesDe(hoyLocal(reloj.ahora()));
}

/** El día elegido en la grilla, o el de hoy si aún no se tocó ninguno. */
function diaMesCobrosElegido(): string {
  const hoy = hoyLocal(reloj.ahora());
  return diaMesCobros && diaMesCobros.slice(0, 7) === mesCobrosAbierto() ? diaMesCobros : hoy;
}

/** Título y flechas del calendario mensual de Cobros, con el mes concreto. */
function pintarTituloMesCobros(primero: string): void {
  const h2 = $('#v-cobros-calendario .cobros-titulo-semana h2') as HTMLElement | null;
  if (h2) {
    h2.textContent = etiquetaMes(primero).replace(/^./, (l) => l.toUpperCase());
    h2.removeAttribute('aria-label');
  }
  const { y, m } = parseFecha(primero);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const next = new Date(Date.UTC(y, m, 1));
  const nomMes = (d: Date) => etiquetaMes(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`);
  const [anterior, siguiente] = $$('#v-cobros-calendario .cobros-titulo-semana .flecha');
  anterior?.setAttribute('aria-label', `Mes anterior: ${nomMes(prev)}`);
  siguiente?.setAttribute('aria-label', `Mes siguiente: ${nomMes(next)}`);
}

/**
 * Agenda MENSUAL de Cobros (pedido de Nico 27/11): la rejilla de 7 columnas
 * del almanaque de Clases, pero cada día muestra sus VENCIMIENTOS. Un toque
 * elige el día y lista sus cobros debajo; las flechas mueven el mes.
 */
function pintarAgendaMesCobros(): void {
  const hoy = hoyLocal(reloj.ahora());
  const primero = `${mesCobrosAbierto()}-01`;
  pintarTituloMesCobros(primero);
  const celdas = cobrosDelMes(filasAgendaCobros(verCobros()), primero);
  const elegido = diaMesCobrosElegido();
  const cont = $('#mes-cobros');
  if (cont) {
    cont.innerHTML = celdas.map((d) => {
      if (!d.dentroDelMes) return `<button class="mes-dia vacio" type="button" disabled aria-hidden="true"></button>`;
      const dia = parseFecha(d.fecha);
      const vencidos = d.cobros.filter((c) => c.estado === 'vencido').length;
      const puntos = vencidos ? ' vencido' : tieneCobros(d) ? ' tiene' : '';
      const activo = d.fecha === hoy ? ' activo' : '';
      const seleccionado = d.fecha === elegido ? ' seleccionado' : '';
      const resumen = d.cobros.length
        ? `, ${d.cobros.length} ${d.cobros.length === 1 ? 'vencimiento' : 'vencimientos'}${vencidos ? `, ${vencidos} vencido${vencidos === 1 ? '' : 's'}` : ''}`
        : ', sin vencimientos';
      return `<button class="mes-dia cobro-dia${puntos}${activo}${seleccionado}" type="button" data-fecha="${d.fecha}"
        aria-label="${esc(etiquetaDiaCompleta(d.fecha))}${resumen}"${seleccionado ? ' aria-current="date"' : ''}>${dia.d}</button>`;
    }).join('');
    cont.querySelectorAll<HTMLButtonElement>('.mes-dia:not(.vacio)').forEach((b) => {
      b.addEventListener('click', () => {
        diaMesCobros = b.dataset.fecha as string;
        $$('#mes-cobros .mes-dia').forEach((o) => {
          const on = o.getAttribute('data-fecha') === diaMesCobros;
          o.classList.toggle('seleccionado', on);
          if (on) o.setAttribute('aria-current', 'date'); else o.removeAttribute('aria-current');
        });
        pintarLineaMesCobros(celdas, diaMesCobros);
      });
    });
  }
  pintarLineaMesCobros(celdas, elegido);
}

/**
 * Los cobros del día elegido, con la MISMA tarjeta que usa la vista semanal
 * (misma fuente, mismo estilo: una sola pieza de UI para los dos periodos).
 */
function pintarLineaMesCobros(
  celdas: (DiaAgendaCobro & { dentroDelMes: boolean })[],
  elegido: string,
): void {
  const cont = $('#cobros-dia-elegido');
  if (!cont) return;
  const dia = celdas.find((d) => d.fecha === elegido && d.dentroDelMes)
    ?? celdas.find((d) => d.dentroDelMes);
  if (!dia) { cont.innerHTML = ''; return; }
  const esHoy = dia.fecha === hoyLocal(reloj.ahora());
  const encabezado = `${etiquetaDia(dia.fecha)}${esHoy ? ' · hoy' : ''}`;
  cont.innerHTML = `<p class="linea-fecha cobros-dia-titulo">${esc(encabezado)}</p>
    ${dia.cobros.length
      ? `<ul class="cobro-tarjetas cobros-dia-tarjetas">${tarjetasDeCobros(dia)}</ul>`
      : '<p class="cobro-dia-vacio">Sin vencimientos ese día</p>'}`;
  cablearTarjetasCobro(cont);
}

/** Mueve la grilla mensual de Cobros un mes para atrás o adelante. */
function moverMesCobros(delta: number): void {
  mesCobros = primerDiaDeMes(`${mesCobrosAbierto()}-01`, delta).slice(0, 7);
  diaMesCobros = null;
  pintarAgendaMesCobros();
}

/** Pinta el calendario de Cobros según el periodo elegido (Semana / Mes). */
function pintarPeriodoCobros(): void {
  const semana = $('#cobros-vista-semana') as HTMLElement | null;
  const mes = $('#cobros-vista-mes') as HTMLElement | null;
  const enSemana = periodoCobros === 'semana';
  if (semana) semana.hidden = !enSemana;
  if (mes) mes.hidden = enSemana;
  $$('#v-cobros-calendario .cobros-periodo').forEach((b) => {
    const on = (b as HTMLElement).dataset.periodo === periodoCobros;
    b.classList.toggle('activo', on);
    b.setAttribute('aria-pressed', String(on));
  });
  if (enSemana) pintarAgendaCobros();
  else pintarAgendaMesCobros();
}

/** Un toque en cualquier tarjeta de cobro abre la ficha con su historial. */'''

s = s.replace(ancla, nuevo, 1)
io.open(p,'w',encoding='utf-8').write(s)
print('edit2 ok')
