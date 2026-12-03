import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/src/agenda-cobros.ts'
s=io.open(p,encoding='utf-8').read()
s=s.replace("import { sumarDias, diasDelMes } from './fechas.ts';",
            "import { sumarDias, diasDelMes, diaSemanaIndex } from './fechas.ts';",1)
viejo = """  const dow = (f: string) => (new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const inicio = sumarDias(primero, -dow(primero));"""
nuevo = """  const dow = diaSemanaIndex; // 0 = lunes … 6 = domingo
  const inicio = sumarDias(primero, -dow(primero));"""
assert s.count(viejo)==1, s.count(viejo)
io.open(p,'w',encoding='utf-8').write(s.replace(viejo,nuevo))
print('ok')
