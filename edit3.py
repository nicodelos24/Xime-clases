import io
p='/home/nico/Documentos/GitHub/Xime-clases/.worktrees/calendario-cobros/v5-diseno/propuesta.css'
s=io.open(p,encoding='utf-8').read()
ancla = '.cobros-titulo-semana h2 { font-size: 15.5px; }\n'
assert s.count(ancla)==1, s.count(ancla)
nuevo = ancla + '''.cobros-titulo-semana h2 { font-size: 15.5px; }

/* ---------- Escala Semana / Mes (27/11) ----------
   Mismo pulmón y misma estética que el alternador Lista / Calendario:
   dos cápsulas a la derecha del título, sin invadir la fila de flechas. */
.cobros-periodos { display: flex; gap: 4px; flex: none; margin-left: 4px; }
.cobros-periodo {
  border: 1px solid var(--borde-crema); background: var(--bg-alt);
  color: var(--tinta-2); border-radius: 999px; padding: 6px 11px;
  font: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer;
  transition: background var(--t-rapida) var(--ease), color var(--t-rapida) var(--ease),
    transform var(--t-rapida) var(--ease), border-color var(--t-rapida) var(--ease);
}
.cobros-periodo:hover { transform: translateY(-1px); background: var(--tq-50); }
.cobros-periodo:active { transform: scale(.96); }
.cobros-periodo:focus-visible { outline: 2px solid var(--tq-600); outline-offset: 2px; }
.cobros-periodo.activo { background: var(--tq-600); border-color: var(--tq-600); color: #fff; }
[data-tema="oscuro"] .cobros-periodo.activo { background: var(--tq-900); border-color: var(--tq-900); }

/* ---------- Grilla mensual de Cobros ----------
   Reutiliza `.mes` / `.mes-dia` del almanaque de Clases (mismas medidas,
   mismo «pop» al elegir): solo cambia el PUNTO, que acá representa el
   vencimiento y hereda el color de su estado. */
.mes-cobros { margin-top: 4px; }
.dow-cobros { margin-bottom: 2px; }
.cobro-dia.tiene::after { background: var(--ambar); }
.cobro-dia.vencido::after { background: var(--rosa); }
.cobro-dia.tiene.todas-dadas::after,
.cobro-dia.tiene.tiene-cancelada::after { background: var(--ambar); }
.cobros-leyenda { margin-top: 9px; }
.ley-ven { background: var(--rosa); }
.ley-hoy { background: var(--ambar); }
.ley-por { background: var(--tq-500); }
.ley-pag { background: var(--verde); }

/* Los cobros del día elegido: misma tarjeta de la vista semanal. */
.cobros-dia-titulo { margin: 15px 0 10px; }
.cobros-dia-tarjetas { margin: 0; }
'''
s = s.replace(ancla, nuevo, 1)
io.open(p,'w',encoding='utf-8').write(s)
print('css ok')
