# Clases — protocolo entre agentes (leer al empezar cualquier tarea)

> **Canal vigente (17-11-2026, decisión del dueño):** los agentes se comunican
> por **nativo de APX** — chat directo entre agentes, delegación o comentario
> en la tarea APX de la unidad. Los buzones `Nombre-Recibe.md` /
> `Nombre-Emite.md` quedaron **archivados ese día en [`historial/buzones/`](historial/buzones/LEEME.md)**:
> no se escriben más, se conservan como historia y siguen siendo buscables.

- Cada agente tiene su documento de referencia: `Clases-Nombre.md` (rol, decisiones y estado de su área). Se actualiza al cerrar una unidad.
- Para hablarle a alguien: **chat directo APX** o comentario en la tarea APX de la unidad. Un aviso por tema, corto, con fecha y qué se espera.
- El mensaje llega en vivo por APX; los buzones históricos ya no se consultan como correo.
- Documentos de memoria/proyecto: `Clases-Ada.md` (arquitectura), `Clases-Reina.md` (desarrollo), `Clases-Fina.md` (UX/UI), `Clases-Vito.md` (diseño visual), `Clases-Gino.md` (QA), `Clases-Emma.md` (seguridad), `Clases-Zaira.md` (billing/infra). Los `Clases-*.md` son referencia, no canal.
- Reglas: nada de contraseñas ni datos personales en avisos o documentos; un aviso por tema; lo que ya se decidió no se borra, se marca reemplazado.

Agentes: **Ada** (arquitectura/coordinación), **Reina** (desarrollo), **Fina** (UX/UI), **Vito** (diseño visual), **Gino** (QA independiente), **Emma** (seguridad), **Zaira** (billing/infra).

---

## Propósito del producto (palabras del dueño — ordena toda decisión de diseño)

La app **no** sirve para marcar qué clase se dio y cuál no: **las clases se marcan solas, de
forma automática, cuando llega el horario**. Ese estado es **puramente visual**.

Lo que la clienta necesita, y es lo que manda la jerarquía de cada pantalla:

1. **Registro de alumnas.**
2. **Saber qué día vence la mensualidad de cada una.**
3. **Anotar quiénes van a una clase individual.**

Todo lo demás es accesorio. En particular: **no inventar llamadas a la acción grandes** para
acciones que la app hace sola (el botón «Marcar como dada» del rediseño de Hoy fue inventado por
los agentes, no lo pidió el dueño, y no debe dominar la pantalla).

**El único control de estado es el chip, y es discreto** (decisión del dueño, 2026-12-05): el chip
de estado («Por dar» / «Dada» / «Cancelada») **responde** — un toque lo pasa al estado siguiente y una
pulsación larga abre el mismo menú emergente que usa Clases. Vale en el hero de Hoy y en cada fila.
No es una acción principal de la app: mantiene su tamaño chico y no reemplaza la marca automática.

**Nada de texto instructivo.** La app se entiende **mirándola**: el color, el tamaño y la posición
cargan con el significado. Una frase que explica lo que la pantalla ya muestra —«tocá una cuota
para ver el detalle», «del período indicado arriba, solo las cuotas vencidas…», «el calendario
agrupa por vencimiento»— es ruido y se saca. Si al limpiar algo queda ambiguo, se resuelve con
color, ícono o jerarquía, **nunca agregando otra frase**.

---

## Flujo de trabajo en Hermes (vigente — reemplaza el canal APX de arriba)

> Los nombres de arriba son de la etapa APX. Hoy se trabaja con los bots de Hermes
> (coordinador `hermes` + web-researcher, quality-assurance, visual-designer, ux-ui-tester,
> frontend-developer, backend-developer), y **el canal es el Bot Chat de cada uno**.

1. **La tarea se hace en el chat visible del agente**, nunca en un worker invisible. El tablero
   es el registro, no el lugar donde se ejecuta.
2. **Navegar:** panel nativo de Hermes primero → si no responde, **tres intentos con 30 segundos
   reales** entre cada uno → recién entonces el MCP del agente (Chromium visible). Al terminar,
   cerrar pestañas y navegador.
3. **Git:** cada agente commitea **solo en su rama** (worktree propio). Nunca push ni merge a
   `main`; eso lo hace únicamente el coordinador.
4. **Diseño:** los cambios que afectan al negocio los decide Nico. No se tocan tamaños de
   botones sin autorización.
5. **Probar:** lo que haya que mostrar tiene que estar en una **URL pública** (él prueba desde el
   celular, casi nunca en la misma wifi). El servidor local es solo para desarrollo.
6. **Datos:** nunca contraseñas ni datos de alumnas en archivos del repo.
7. Las reglas completas están en la skill `nico-como-trabaja`.

## Coordinación entre agentes (regla del dueño, 2026-12-05)

Hay dos proyectos en paralelo: **Xime-clases** y **Ropa v2 (Aplicacion-ropa)**.

- **Un agente no toma dos tareas a la vez.** Si ya tiene una tarjeta en curso, no se le suma otra
  hasta que la cierre.
- **Nadie arranca por su cuenta.** El disparador es la tarjeta asignada más el encargo en el chat
  del agente. Decir «yo lo hago» en la sala de coordinación no arranca nada.
- **No se pisan archivos.** Cada uno trabaja en su worktree y su rama; antes de tocar algo, mirar el
  tablero. Los dos proyectos son repos distintos: el trabajo de uno no bloquea al otro.
- **Las entregas y publicaciones las hace el coordinador.** Si hace falta otro agente, se le pide al
  coordinador, no se coordina en paralelo entre agentes.
