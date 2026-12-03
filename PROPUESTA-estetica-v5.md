# Propuesta estética v5 — de «plano» a premium, que se entienda leyendo

Para: Nico · 26/11/2026 · Vera (diseño visual)
Estado: **propuesta para aprobación**. No toqué código ni la app. Si aprobás, recién ahí se abre worktree limpio desde `master` y se implementa.

## 1. Qué vi (ANTES)

La captura que mandaste es «Editar ficha» en el celular. Tres cosas rompen la vista:

1. **Burbujas «?» que informan lo obvio.** Aparecen junto a «Venció hace 5 días · $1.200», junto a «Tarifa en UYU», en la cabecera… y una de ellas repetía *literalmente* el mismo texto que ya estaba escrito al lado.
2. **El mismo dato dicho dos veces.** Los chips `Carla T. · $1.200 · Venció hace 5 días` y debajo una línea «Venció hace 5 días · $1.200 (vence 21-11-2026)». El ojo no sabe dónde mirar.
3. **Jerarquía plana y pareja.** Todo del mismo tamaño y peso: chips, texto, links y botón compiten. El botón WhatsApp está bien, pero lo que lo precede no lo jerarquiza.

Ya existe un cambio en `master` (`2a4ad165`, 21:30) que pasó las burbujas «?» a un ícono SVG sutil y sacó varias. **Esta propuesta va un paso más allá**: que el diseño mismo cuente qué es qué, y que las ayudas queden solo donde aportan algo nuevo.

## 2. Principio rector

> Si hace falta un globito para entender la pantalla, el diseño no terminó.

- Cada dato **visible, con su rótulo y su color**, en el lugar donde se lee.
- Ayuda solo para lo que **no se ve** (ej.: «qué implica registrar un pago»), nunca para repetir un número o una fecha que ya está en la tarjeta.
- Sin emojis. Íconos SVG del sprite propio (`icons.js`), trazo 2, 14–18 px, `currentColor`.
- Premium ≠ infantil: contraste AA, sombras suaves cálidas, movimiento 150–320 ms, nada de rebotes exagerados ni colorido de juguete.

## 3. Sistema visual (usando los tokens que ya existen)

| Elemento | Antes | Propuesta |
|---|---|---|
| fondo de sheet | blanco parejo | `var(--bg-alt)` + separador `var(--linea)` entre grupos lógicos |
| dato principal (deuda) | chip rosa + texto rosa repetido | un solo bloque: número grande `tabular-nums` en `--rosa`, rótulo «Deuda» en `--tinta-2` 11 px arriba |
| estado (vencido / al día / por vencer) | chip con texto | **punto de estado SVG** (`--rosa`/`--verde`/`--ambar`) + etiqueta corta; el color hace el trabajo |
| agrupación | todo pegado | 3 grupos con 12–14 px de separación: **Identidad** → **Cobro** → **Acciones** |
| ayuda | burbuja «?» redonda | ícono `i-ayuda` 14 px en `--tinta-2`, sin borde, `aria-label`, sola al final de la etiqueta |
| sombras | plana | `var(--sombra-crema)` en tarjetas; `var(--sombra)` en controles |
| movimiento | — | entrada escalonada `var(--ease)` 150–220 ms; `prefers-reduced-motion` respetado |

## 4. Pantalla por pantalla

### Editar ficha (la de la captura)
- **Cabecera**: avatar + nombre + «Alta 20-11-2026» + `ID a0` alineado a la derecha, sin cambios de tamaño.
- **Bloque Cobro** (tarjeta nueva, fondo `var(--bg)`):
  - Fila 1: rótulo «Deuda» (11 px, `--tinta-2`) sobre el monto `$ 1.200` (20 px, `--rosa`, tabular). A la derecha, chip «Venció hace 5 días» con punto rosa.
  - Fila 2, secundaria: «Vence 21-11-2026» en `--tinta-2`, 12 px.
  - **Se borra** la línea que repetía monto + vencimiento. Se borra la burbuja que repetía lo mismo.
  - WhatsApp con ícono `i-wa` y número en `--tinta`, sin burbuja.
- **Acciones**: botón primario «Enviar WhatsApp» (46 px, sin tocar su tamaño). Links «Avisar por WhatsApp (por vencer)» y «Registrar pago» como texto subrayado. La nota «los links abren WhatsApp…» queda como texto 12 px, **sin burbuja**.
- **Formulario**: etiquetas «Nombre *», «Tarifa en UYU *», «Grupo (opcional)» sin globos. La única ayuda que se conserva es «La identidad y la fecha de alta no se cambian», como nota 12 px debajo del bloque, no como globo junto a cada campo.

### Hoy
- El hero ya está bien (anillo 1/2, clases, turquesa). Solo: el KPI «Vencen hoy» pasa a tener un punto ámbar y su rótulo, para que se entienda sin leer el texto; el aviso ámbar conserva su ícono `i-alerta` y su contraste 5.77 medido.
- Las tarjetas de clase mantienen **altura fija** al pasar a Cancelada (el chip cambia de color y texto, no de tamaño); el botón «Revertir» va a la izquierda del chip. Esto ya está encaminado en `master`; la propuesta lo confirma como regla visual.

### Clases (semana / mes)
- Tarjetas compactas por defecto: hora + grupo + chip de estado. El detalle «12 alumnos inscriptos» solo al desplegar «Ver quiénes van».
- Día activo con «pop» suave (`var(--ease)`), sin agrandar la tarjeta.

### Alumnos / ficha
- Lista: avatar + nombre + grupo; a la derecha un único punto de estado con etiqueta corta («Al día», «Vence», «Debe»). No tres puntos sueltos.
- Los filtros («Todos / A→Z / Vencimiento…») van como chips discretos con el número de resultados en `tabular-nums`.

### Cobros
- KPIs con rótulo arriba y número abajo, mismo patrón que la ficha (rótulo 11 px + número 20 px).
- Lista de vencimientos: nombre + fecha en una línea, monto en otra, chip de estado con punto. Sin burbujas de ayuda: el estado se entiende por color + etiqueta.
- El aviso diferido «Clase cancelada · ¿Avisamos por WhatsApp?» **se conserva** (confirmación útil), pero se ubica sin tapar la tarjeta de mensualidades.

## 5. Reglas que respeta

- No tocar tamaños de botones (task_2612d2c92d174978). El WhatsApp de la ficha sigue en 46 px.
- No inventar reglas de negocio: monto, fecha y estado siguen viniendo de los datos reales.
- Nada se superpone; tarjetas compactas, detalle bajo demanda.
- Datos sintéticos en capturas; sin datos personales reales en documentación.

## 6. Entregable y próximo paso

Si aprobás esta propuesta (o me decís qué cambiar), el trabajo sigue así:
1. Worktree limpio desde `master` (rama `feat/revision-estetica-v5`).
2. Implementación de los cambios de arriba sobre `v5-diseno/` y `docs/`.
3. Capturas ANTES/DESPUÉS en `docs/capturas/`, verificación en Chrome real, tests y `build-check`.
4. Commit + push en la rama; el merge lo decides vos.

**Lo que necesito de vos:** el OK, o las correcciones puntuales (por ejemplo, si preferís mantener algún globo puntual).
