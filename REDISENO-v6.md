# Rediseño v6 — qué es, cómo se construye y qué se revisó

Este documento acompaña al rediseño visual **v6** de Xime Clases, fusionado en `master`. La app sigue
siendo la v5 en funcionamiento: lo que cambió es la capa visual, la accesibilidad y tres textos que
decían cosas falsas sobre dinero.

## De dónde salió

La propuesta v6 se diseñó primero como maqueta (tokens, iconos y tres pantallas de referencia) y después
se aplicó **encima** de la app real, sin tocar la lógica de negocio:

```
rama: feat/v6-rediseno   (16 commits, fusionada con --no-ff)
base: master @ 50e290e7  →  merge df82d91d
```

## Qué cambió

| Área | Cambio |
|---|---|
| **Tokens** | `v5-diseno/tokens.css`: roles nuevos `--c-*` (color por función y por estado), `--sh-*` (8 sombras nombradas), `--m-*` (duraciones y curvas). Los nombres v5 siguen existiendo como alias: nada se renombró de golpe. |
| **Capa visual** | `v5-diseno/v6.css` (551 líneas): hero de Hoy, agenda y mes, Cobros, componente de vacío, Alumnos y barra de pestañas de vidrio. Se carga **después** de `propuesta.css`; si se quita el `<link>`, la app vuelve a v5. |
| **Iconos** | Sprite de 29 iconos propios en rejilla 24, mismo trazo, generado por `v5-diseno/generar-icons.mjs`. Los `id` v5 quedan como alias, así que el HTML existente no se tocó. |
| **Hoy** | La próxima clase manda, con una sola acción («Marcar como dada»). El contador dejó de ser el protagonista. |
| **Agenda** | El día activo en tema oscuro pasa de **1,87:1 a 5,74:1** (AA pide 4,5). El estado de cada día del mes se distingue por forma y por nombre accesible, no solo por color. |
| **Cobros** | La cifra cobrada del mes manda; la lista se ordena por urgencia y cada fila trae «Avisar» y «Registrar pago». |
| **Movimiento** | `v5-diseno/src/movimiento.ts`: con `prefers-reduced-motion` no se llama a `.animate()` y se pinta el valor final. |
| **Arranque** | Si el JS no carga, no se muestran datos inventados: aparece «No pudimos cargar tus clases» + «Reintentar». |
| **Vacíos** | Un solo componente que distingue «sin resultados para tu búsqueda» de «todavía no hay», con su acción para salir. |

## Tres defectos que solo se ven leyendo el código

1. El aviso de WhatsApp decía «tu mensualidad está **por vencer**» también para deudas **vencidas**.
   Ahora la plantilla se elige según `f.dias`.
2. El pie de Cobros decía «N deben» contando **filas de cobro**, no personas. Ahora dice
   «N cobros pendientes» y el chip sigue contando filas.
3. Al marcar la última clase del día, el botón se reemplazaba y el foco quedaba en el `<body>`.
   Ahora el foco va al título del hero.

## Cómo se construye y se comprueba

```bash
cd v5-diseno
npm test          # 290 tests
npm run typecheck # limpio
npm run test:e2e  # 23 escenarios en Chromium real
node build-docs.mjs   # regenera docs/ (lo que publica GitHub Pages)
```

`docs/` **se genera**: no se edita a mano. Cualquier cambio de fuente va en `v5-diseno/` y después se
regenera.

## Cómo se revisó

El cambio pasó por una cadena de agentes independientes, cada uno arrancando de cero y recibiendo solo
el informe del anterior:

| Paso | Resultado |
|---|---|
| Revisor de seguridad | sin hallazgos explotables (sin secretos, sin dependencias nuevas, `innerHTML` escapado, enlaces a host fijo) |
| Revisor de uso | flujo completo ejecutado en Chromium: marcar, deshacer, agendar, registrar pago, doble clic sin duplicar |
| Revisor de pantallas | los 5 hallazgos cerrados **con medición**, no con opinión |
| Revisor de código | 2 defectos + 1 riesgo → fueron el motivo de la vuelta 2 |
| Aprobador | vuelta 1: **DEVOLVER** por los defectos de código · vuelta 2: **APROBAR** sobre `3195d24a` |
| Guardián de riesgo | nivel **ALTO** por tocar `docs/`, `package.json` y los E2E con `skip`; requirió autorización explícita del dueño |

## Pendiente y conocido

- **`docs/.nojekyll`**: existe en el commit. Un rebuild posterior lo dejó fuera del árbol de trabajo y se
  guardó en `git stash`; no hay que commitear esa eliminación o Pages deja de servir bien.
- **Entrada única**: el prototipo Expo viejo (`docs/_expo/**`, `docs/(tabs)/*.html`) sigue en `docs/`.
  Conviene aislarlo o retirarlo: sus enlaces `.html` dan «Unmatched Route» en local.
- **E2E con `skip`**: en otra máquina podrían quedar sin correr. Es lo que el guardián de riesgo marcó.
- **«Deshacer» del toast** no se alcanza por teclado (preexistente, no del v6).
- **Metadatos a 10,5 px** en Alumnos y en el rótulo «Debe» (preexistente): el color cumple AA, el tamaño no.

## Cómo se vuelve atrás

```bash
git revert -m 1 df82d91d     # deshace el merge completo
# o, solo la capa visual:
# quitar el <link> a v6.css de docs/index.html
```
