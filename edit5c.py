import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/src/agenda-cobros.ts'
s=io.open(p,encoding='utf-8').read()
viejo = "  for (let f = inicio; celdas.length <= 70; f = sumarDias(f, 1)) {"
nuevo = "  for (let f = inicio; celdas.length < 70; f = sumarDias(f, 1)) {"
assert s.count(viejo)==1, s.count(viejo)
io.open(p,'w',encoding='utf-8').write(s.replace(viejo,nuevo))
print('ok')
