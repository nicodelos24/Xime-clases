import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/src/agenda-cobros.ts'
s=io.open(p,encoding='utf-8').read()
viejo = """  const [anio, mes] = primero.split('-').map(Number);
  const total = diasDelMes(anio, mes);
  const dow = (f: string) => (new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const inicio = sumarDias(primero, -dow(primero));
  const celdas: (DiaAgendaCobro & { dentroDelMes: boolean })[] = [];
  for (let f = inicio; celdas.length <= 70; f = sumarDias(f, 1)) {
    const dentroDelMes = f.slice(0, 7) === primero.slice(0, 7);
    celdas.push({ fecha: f, cobros: cobrosDelDia(filas, f), dentroDelMes });
    // Corta recién después del último domingo completo del mes.
    if (dentroDelMes && Number(f.slice(8, 10)) >= total && dow(f) === 6) break;
  }
  return celdas;"""
nuevo = """  const [anio, mes] = primero.split('-').map(Number);
  const total = diasDelMes(anio, mes);
  const dow = (f: string) => (new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const inicio = sumarDias(primero, -dow(primero));
  const celdas: (DiaAgendaCobro & { dentroDelMes: boolean })[] = [];
  for (let f = inicio; celdas.length <= 70; f = sumarDias(f, 1)) {
    // El mes se compara por AÑO-MES del día, no por prefijo del día 1.
    const dentroDelMes = f.slice(0, 7) === `${anio}-${String(mes).padStart(2, '0')}`;
    celdas.push({ fecha: f, cobros: cobrosDelDia(filas, f), dentroDelMes });
    // Corta recién después del último domingo completo del mes.
    if (dentroDelMes && Number(f.slice(8, 10)) >= total && dow(f) === 6) break;
  }
  return celdas;"""
assert s.count(viejo)==1, s.count(viejo)
io.open(p,'w',encoding='utf-8').write(s.replace(viejo,nuevo))
print('fix ok')
