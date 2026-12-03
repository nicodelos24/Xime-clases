import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/propuesta.ts'
s=io.open(p,encoding='utf-8').read()

# Busca la firma de pintarLineaCobros y su cierre por llaves balanceadas.
ini=s.index('function pintarLineaCobros(')
# primer '{' después de la firma
i=s.index('{', ini)
prof=0; j=i
while True:
    if s[j]=='{': prof+=1
    elif s[j]=='}':
        prof-=1
        if prof==0: break
    j+=1
fin=j+1
viejo=s[ini:fin]
assert 'tarjetas' in viejo and 'linea.innerHTML' in viejo, 'rango raro'

nuevo = '''function pintarLineaCobros(dias: DiaAgendaCobro[], elegido: string): void {
  const linea = $('#linea-cobros');
  if (!linea) return;
  const elegidoIdx = Math.max(0, dias.findIndex((d) => d.fecha === elegido));
  const orden = [...dias.slice(elegidoIdx), ...dias.slice(0, elegidoIdx)];
  const hoy = hoyLocal(reloj.ahora());
  linea.innerHTML = orden.map((dia) => lineaDeDiaCobros(dia, dia.fecha === hoy)).join('');
  cablearTarjetasCobro(linea);
}

/** Una fila de la línea: encabezado del día + sus tarjetas (o el vacío). */
function lineaDeDiaCobros(dia: DiaAgendaCobro, esHoy: boolean): string {
  const etiqueta = `${etiquetaDia(dia.fecha)}${esHoy ? ' · hoy' : ''}`;
  return `<li class="linea-dia">
    <p class="linea-fecha">${esc(etiqueta)}</p>
    ${dia.cobros.length ? `<ul class="cobro-tarjetas">${tarjetasDeCobros(dia)}</ul>`
      : '<p class="cobro-dia-vacio">Sin vencimientos</p>'}
  </li>`;
}

/** Las tarjetas de ALUMNO de un día: avatar, grupo, monto y estado. */
function tarjetasDeCobros(dia: DiaAgendaCobro): string {
  return dia.cobros.map((c) => {
    const ficha = repo.listarAlumnos().find((f) => f.id === c.alumno.id) ?? null;
    const nomCobro = ficha ? nombreCompleto(ficha) : c.alumno.nombre;
    const avatar = avatarAlumno(c.alumno.nombre, ficha?.id ?? c.alumno.id, ficha?.foto, 30, ficha?.apellido);
    const monto = ficha ? (precio(ficha, ficha.formaPago === 'por-clase' ? 'clase-individual' : 'mensualidad', dia.fecha) ?? 0) : 0;
    const etiqueta = c.estado === 'pagado' ? 'Pagado' : c.estado === 'vencido' ? 'Vencido'
      : c.estado === 'hoy' ? 'Vence hoy' : 'Por vencer';
    return `<li>
      <button type="button" class="cobro-tarjeta ${c.estado}" data-cobro="${esc(c.alumno.id)}" aria-haspopup="dialog"
        aria-label="${esc(nomCobro)}, ${uyu(monto)}, ${etiqueta} el ${esc(fechaCorta(dia.fecha))}">
        ${avatar}
        <span class="cobro-tarjeta-datos">
          <span class="al-nombre">${esc(nomCobro)}</span>
          <span class="cobro-meta">${esc(ficha?.grupo ? `Grupo ${ficha.grupo} · ` : '')}${uyu(monto)}</span>
        </span>
        <span class="cobro-tarjeta-estado">${etiqueta}</span>
        <svg class="ico" width="13" height="13" aria-hidden="true"><use href="#i-der"/></svg>
      </button>
    </li>`;
  }).join('');
}

/** Un toque en cualquier tarjeta de cobro abre la ficha con su historial. */
function cablearTarjetasCobro(cont: ParentNode): void {
  cont.querySelectorAll<HTMLButtonElement>('[data-cobro]').forEach((b) => b.addEventListener('click', () => {
    const ficha = repo.listarAlumnos().find((f) => f.id === b.dataset.cobro) ?? null;
    abrirFichaConCobro(ficha, b);
  }));
}'''

s = s[:ini] + nuevo + s[fin:]

def sub(v, nvo, label):
    global s
    assert s.count(v) == 1, (label, s.count(v))
    s = s.replace(v, nvo)

sub("""  pintarAgendaCobros();
}

/* Modo Lista / Calendario dentro de Cobros (pedido de Nico 26/11). */""",
"""  pintarPeriodoCobros();
}

/* Modo Lista / Calendario dentro de Cobros (pedido de Nico 26/11). */""", 'pintarCobros')

sub("""  if (modo === 'calendario') pintarAgendaCobros();
  actualizarPistaCobros();
}""",
"""  if (modo === 'calendario') pintarPeriodoCobros();
  actualizarPistaCobros();
}""", 'aplicarModoCobros')

sub("""$('#cobros-semana-anterior')?.addEventListener('click', () => {
  const lunes = lunesCobros ?? lunesDe(hoyLocal(reloj.ahora()));
  lunesCobros = sumarDias(lunes, -7);
  diaCobrosSeleccionado = null;
  pintarAgendaCobros();
});
$('#cobros-semana-siguiente')?.addEventListener('click', () => {
  const lunes = lunesCobros ?? lunesDe(hoyLocal(reloj.ahora()));
  lunesCobros = sumarDias(lunes, 7);
  diaCobrosSeleccionado = null;
  pintarAgendaCobros();
});""",
"""/* Las flechas mueven lo que se está mirando: la semana o el mes. */
function moverPeriodoCobros(delta: number): void {
  if (periodoCobros === 'mes') { moverMesCobros(delta); return; }
  const lunes = lunesCobros ?? lunesDe(hoyLocal(reloj.ahora()));
  lunesCobros = sumarDias(lunes, 7 * delta);
  diaCobrosSeleccionado = null;
  pintarAgendaCobros();
}
$('#cobros-semana-anterior')?.addEventListener('click', () => moverPeriodoCobros(-1));
$('#cobros-semana-siguiente')?.addEventListener('click', () => moverPeriodoCobros(1));

/* Alternador Semana / Mes del calendario de Cobros (pedido de Nico 27/11). */
$$('#v-cobros-calendario .cobros-periodo').forEach((b) => b.addEventListener('click', () => {
  periodoCobros = (b as HTMLElement).dataset.periodo as PeriodoCobros;
  pintarPeriodoCobros();
}));""", 'flechas')

io.open(p,'w',encoding='utf-8').write(s)
print('edit1 ok')
