// Rediseño v6 sobre la app real: pruebas de navegador de los hallazgos del
// revisor de pantallas (informe 01-dic) y de los comportamientos nuevos.
// Uso: npm run test:e2e   (Chromium real, reloj fijo 01-dic-2026 12:00 UY).
import { test, before, after } from 'node:test';
import { strict as assert } from 'node:assert';
import { arrancar, cerrar, pagina, abrir, contraste, BASE, disponible, motivoSalto } from './apoyo.mjs';
import { auditarContraste } from './contraste.mjs';

const t = (nombre, fn) => test(nombre, { skip: motivoSalto }, fn);
before(async () => { if (disponible) await arrancar(); });
after(async () => { if (disponible) await cerrar(); });

/* ----------------------------------------------- hallazgo 4: arranque */
t('arranque: mientras carga el JS no se muestran clases ni fechas inventadas', async () => {
  const p = await pagina();
  await p.route('**/propuesta.ts*', () => { /* nunca responde: carga eterna */ });
  // Los módulos son diferidos: DOMContentLoaded espera al módulo colgado,
  // así que se mira la página apenas el HTML está parseado.
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.waitForSelector('.tabbar', { state: 'attached' });
  const texto = await p.locator('body').innerText();
  assert.doesNotMatch(texto, /Grupo Martes|Grupo Viernes|17 de noviembre|Noviembre 2026/, 'sin datos de ejemplo');
  assert.match(texto, /Cargando tus clases/);
  assert.equal(await p.getAttribute('html', 'data-arranque'), 'cargando');
  await p.context().close();
});

t('arranque: si el módulo no carga aparece «No pudimos cargar tus clases» y «Reintentar» recarga', async () => {
  const p = await pagina();
  await p.route('**/propuesta.ts*', (r) => r.abort());
  await p.goto(BASE, { waitUntil: 'load' });
  const alerta = p.getByRole('alert').filter({ hasText: 'No pudimos cargar tus clases' });
  await alerta.waitFor({ state: 'visible', timeout: 4000 });
  const reintentar = p.getByRole('button', { name: 'Reintentar' });
  assert.equal(await reintentar.isVisible(), true);
  await p.unroute('**/propuesta.ts*');
  await reintentar.click();
  await p.waitForFunction(() => document.documentElement.dataset.arranque === 'lista', null, { timeout: 8000 });
  assert.equal(await alerta.isVisible(), false);
  await p.context().close();
});

t('arranque: con el módulo cargado la app queda «lista» y sin error', async () => {
  const p = await pagina();
  await abrir(p);
  assert.equal(await p.getByRole('alert').filter({ hasText: 'No pudimos cargar' }).isVisible(), false);
  assert.deepEqual(p.errores, []);
  await p.context().close();
});

/* ------------------------------- hallazgo 2: movimiento reducido en JS */
t('movimiento reducido: el anillo no llama a animate() ni destella y pinta el valor final', async () => {
  const p = await pagina({ reducir: true });
  await p.addInitScript(() => {
    const original = Element.prototype.animate;
    window.__animaciones = [];
    Element.prototype.animate = function (...args) {
      window.__animaciones.push(this.getAttribute('class'));
      return original.apply(this, args);
    };
  });
  await abrir(p);
  assert.deepEqual(await p.evaluate(() => window.__animaciones), [], 'arranque sin animate()');
  // Cambiar el progreso del día (marcar la próxima clase) tampoco anima.
  const id = await p.evaluate(() => window.ximeV5.clases.find((c) => c.fecha === '2026-12-01' && c.estado === 'programada').id);
  await p.evaluate((i) => document.querySelector(`[data-ciclo="${i}"]`).click(), id);
  assert.deepEqual(await p.evaluate(() => window.__animaciones), [], 'cambio de estado sin animate()');
  // La transición global de 0,01 ms del modo reducido termina enseguida; con
  // la máquina cargada pueden hacer falta más de dos cuadros: se espera a que
  // el anillo quede en su valor (tope 2 s), sin cambiar la expectativa.
  const mitad = 2 * Math.PI * 38 / 2;
  await p.waitForFunction((m) => Math.abs(Number(getComputedStyle(document.querySelector('.anillo-valor')).strokeDashoffset.replace('px', '')) - m) < 0.5, mitad, { timeout: 2000 }).catch(() => {});
  const offset = await p.evaluate(() => Number(getComputedStyle(document.querySelector('.anillo-valor')).strokeDashoffset.replace('px', '')));
  assert.ok(Math.abs(offset - mitad) < 0.5, `1 de 2 dadas: mitad del anillo (es ${offset})`);
  // Ninguna animación CSS larga ni con demora sigue viva.
  const largas = await p.evaluate(() => document.getAnimations()
    .map((a) => a.effect.getTiming())
    .filter((tm) => Number(tm.duration) > 100 || Number(tm.delay) > 0).length);
  assert.equal(largas, 0);
  await p.context().close();
});

t('movimiento normal: el anillo sí anima su llenado', async () => {
  const p = await pagina();
  await p.addInitScript(() => {
    const original = Element.prototype.animate;
    window.__animaciones = [];
    Element.prototype.animate = function (...args) {
      window.__animaciones.push(this.getAttribute('class'));
      return original.apply(this, args);
    };
  });
  await abrir(p);
  assert.ok((await p.evaluate(() => window.__animaciones)).includes('anillo-valor'));
  await p.context().close();
});

/* ------------------------------------------- Hoy: próxima clase en grande */
t('Hoy: el hero trae fecha, titular, anillo centrado y la banda de la próxima clase — sin botones', async () => {
  const p = await pagina();
  await abrir(p);
  const hero = p.locator('#v-hoy .hero');
  // La app NO marca clases: el estado lo pone el horario, el hero no ofrece acciones.
  assert.equal(await hero.getByRole('button').count(), 0, 'ningún botón en el hero');
  assert.notEqual((await hero.locator('.hero-fecha').innerText()).trim(), '', 'fecha arriba');
  assert.equal((await hero.locator('.hero-titulo').innerText()).trim(), '2 clases grupales por dar');
  assert.equal((await hero.locator('.hero-hora').innerText()).trim(), '15:00', 'hora en la banda');
  assert.equal((await hero.locator('.hero-grupo').innerText()).trim(), 'Grupo Martes A', 'grupo en la banda');
  assert.match(await hero.locator('.hero-estado-clase').innerText(), /Por dar/, 'chip de estado en la banda');
  assert.equal(await hero.locator('.hero-anillo').getAttribute('aria-label'), '0 de 2 clases dadas');
  assert.match(await hero.locator('.anillo-texto').innerText(), /0/);
  await p.context().close();
});

t('Hoy: al marcar desde la lista la banda pasa a la siguiente clase y, con todo dado, dice «Día completo»', async () => {
  const p = await pagina();
  await abrir(p);
  const hero = p.locator('#v-hoy .hero');
  await p.locator('#v-hoy .hero-grupos [data-ciclo="c-mar-a"]').click();
  await hero.locator('.hero-grupo', { hasText: 'Grupo Martes B' }).waitFor();
  assert.equal((await hero.locator('.hero-hora').innerText()).trim(), '17:30');
  assert.equal(await hero.locator('.hero-anillo').getAttribute('aria-label'), '1 de 2 clases dadas');
  await p.locator('#v-hoy .hero-grupos [data-ciclo="c-mar-b"]').click();
  await hero.getByRole('heading', { name: 'Día completo' }).waitFor();
  assert.equal(await hero.getByRole('button').count(), 0, 'sin acción en el hero');
  await p.context().close();
});

/* --------------- Vuelta 2: el foco no se pierde al marcar desde la lista */
/** Deja en el almacenamiento solo las clases indicadas y recarga la app. */
async function soloClases(p, ids) {
  await p.evaluate((ids) => {
    // El modo demo (seguridad 28-nov) persiste en sessionStorage; si no hay
    // nada ahí se usa localStorage, como hacía la app antes del cambio.
    const clave = 'xime.v5.estado';
    const origen = sessionStorage.getItem(clave) ?? localStorage.getItem(clave);
    const e = JSON.parse(origen);
    e.clases = e.clases.filter((c) => ids.includes(c.id));
    const texto = JSON.stringify(e);
    sessionStorage.setItem(clave, texto);
    localStorage.setItem(clave, texto);
  }, ids);
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => document.documentElement.dataset.arranque === 'lista', null, { timeout: 8000 });
}
const focoActual = (p) => p.evaluate(() => {
  const a = document.activeElement;
  return {
    etiqueta: a?.tagName.toLowerCase(), texto: a?.textContent?.trim() ?? '',
    enHoy: Boolean(a?.closest('#v-hoy')), visible: Boolean(a?.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })),
    contorno: a ? getComputedStyle(a).outlineStyle : '',
  };
});

t('Hoy: con UNA sola clase, Enter en el chip de la lista cierra el día y el foco no cae al body', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p);
  await soloClases(p, ['c-mar-a']);
  const hero = p.locator('#v-hoy .hero');
  await p.locator('#v-hoy .hero-grupos [data-ciclo="c-mar-a"]').focus();
  await p.keyboard.press('Enter');
  await hero.getByRole('heading', { name: 'Día completo' }).waitFor();
  const f = await focoActual(p);
  assert.notEqual(f.etiqueta, 'body', 'el foco no cae al body');
  assert.ok(f.enHoy, `el foco queda en la vista Hoy (${f.etiqueta})`);
  assert.match(f.texto, /Dada/, 'el foco queda en el chip que acaba de cambiar');
  await p.evaluate(() => Promise.all(document.querySelector('#v-hoy .hero-cuerpo').getAnimations().map((a) => a.finished)));
  const g = await focoActual(p);
  assert.equal(g.texto, f.texto, 'el foco sigue en el mismo chip tras la entrada');
  assert.ok(g.visible, 'el elemento enfocado es visible');
  await p.context().close();
});

t('Hoy: con dos clases, Enter marca la primera y el foco queda en el chip de la que cambió', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p);
  const hero = p.locator('#v-hoy .hero');
  await p.locator('#v-hoy .hero-grupos [data-ciclo="c-mar-a"]').focus();
  await p.keyboard.press('Enter');
  await hero.locator('.hero-grupo', { hasText: 'Grupo Martes B' }).waitFor();
  const f = await focoActual(p);
  assert.ok(f.enHoy && f.etiqueta === 'button' && /Dada/.test(f.texto), JSON.stringify(f));
  await p.context().close();
});

t('Hoy: un repintado sin cambio de clase conserva el foco del titular del hero', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p);
  await p.locator('#v-hoy .hero .hero-titulo').focus();
  await p.evaluate(() => { document.activeElement.__marca = 'mismo'; window.ximeV5.refrescar(); });
  assert.equal(await p.evaluate(() => document.activeElement?.__marca ?? document.activeElement?.tagName), 'mismo');
  await p.context().close();
});

/* ------------------------------------------ hallazgo 3: «Ver en Cobros» */
t('Hoy: «Ver en Cobros» es un enlace real, llega con Tab y lleva al cobro indicado', async () => {
  const p = await pagina();
  await abrir(p);
  const enlace = p.locator('#v-hoy .aviso').getByRole('link', { name: /Ver en Cobros/ });
  assert.equal(await enlace.count(), 1);
  assert.equal(await enlace.getAttribute('href'), '#v-cobros');
  // Llega con el teclado: recorrer Tab hasta encontrarlo (máx. 40 pasos).
  let llego = false;
  for (let i = 0; i < 40 && !llego; i++) {
    await p.keyboard.press('Tab');
    llego = await enlace.evaluate((a) => a === document.activeElement);
  }
  assert.ok(llego, 'Tab llega al enlace');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('#v-cobros')?.classList.contains('activa'));
  const foco = await p.evaluate(() => document.activeElement?.closest('li')?.innerText ?? document.activeElement?.outerHTML);
  assert.match(foco, /Lucía C\./, 'el foco queda en el cobro que vence hoy');
  await p.context().close();
});

/* --------------------- hallazgo 1 + estado del día: Agenda mensual */
for (const tema of ['oscuro', 'claro']) {
  t(`Agenda (${tema}): el número del día de hoy tiene ≥ 4.5:1 en reposo, hover, foco y seleccionado`, async () => {
    const p = await pagina({ tema, reducir: true });
    await abrir(p, '#v-mes');
    const hoy = p.locator('#v-mes .mes-dia.activo');
    const medir = async (etiqueta) => {
      await p.waitForTimeout(150);
      const [c, f] = await hoy.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
      const r = contraste(c, f);
      assert.ok(r >= 4.5, `${etiqueta}: ${c} sobre ${f} = ${r.toFixed(2)}`);
    };
    await medir('reposo');
    await hoy.hover();
    await medir('hover');
    await p.mouse.move(0, 0);
    await hoy.focus();
    await medir('foco');
    await hoy.click();
    await p.mouse.move(0, 0);
    assert.match(await hoy.getAttribute('class'), /seleccionado/);
    await medir('seleccionado');
    await p.context().close();
  });
}

t('Agenda: cada día con clases dice su estado en el nombre y lo marca con FORMA distinta, no solo color', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p, '#v-mes');
  // Desde el mismo mes: hoy todo dado; el viernes 4, una clase cancelada
  // (chip: Por dar → Dada → Cancelada).
  const ciclar = async (fecha, veces) => {
    await p.click(`#v-mes .mes-dia[data-fecha="${fecha}"]`);
    const ids = await p.evaluate((f) => window.ximeV5.clases.filter((c) => c.fecha === f).map((c) => c.id), fecha);
    for (const id of veces === 2 ? ids.slice(0, 1) : ids) {
      for (let i = 0; i < veces; i++) await p.evaluate((x) => document.querySelector(`#v-mes [data-ciclo="${x}"]`).click(), id);
    }
  };
  await ciclar('2026-12-01', 1);
  await ciclar('2026-12-04', 2);
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  // La forma es el dibujo SVG del estado (reloj, tilde, cruz), visible.
  const dias = await p.$$eval('#v-mes .mes-dia.tiene', (els) => els.map((el) => {
    const svg = el.querySelector('svg.marca-estado');
    const caja = svg?.getBoundingClientRect();
    return {
      nombre: el.getAttribute('aria-label'),
      forma: svg && caja.width > 0 && getComputedStyle(svg).visibility !== 'hidden' ? svg.querySelector('use').getAttribute('href') : 'sin ícono visible',
    };
  }));
  const porEstado = (re) => dias.filter((d) => re.test(d.nombre));
  const pordar = porEstado(/con clases por dar$/);
  const dadas = porEstado(/todas las clases dadas$/);
  const canc = porEstado(/con una clase cancelada$/);
  assert.ok(pordar.length && dadas.length && canc.length, `los tres estados presentes: ${JSON.stringify(dias.map((d) => d.nombre))}`);
  assert.equal(pordar.length + dadas.length + canc.length, dias.length, 'todo día con clases nombra su estado');
  const formas = new Set([pordar[0].forma, dadas[0].forma, canc[0].forma]);
  assert.equal(formas.size, 3, `tres formas distintas: ${[...formas].join(' | ')}`);
  // La leyenda repite las mismas formas y los días de la semana están rotulados.
  assert.equal(await p.locator('#v-mes .mes-dow').count(), 7);
  assert.match(await p.locator('#v-mes .mes-leyenda').innerText(), /Por dar[\s\S]*Dada[\s\S]*Cancelada/);
  await p.context().close();
});

/* ------------------ Agenda mes/semana: íconos SVG de estado y sin recorte */
t('Agenda mes: cada día con clases lleva el ícono SVG de su estado y la leyenda usa los mismos íconos', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p, '#v-mes');
  const dias = await p.$$eval('#v-mes .mes-dia.tiene', (els) => els.map((el) => ({
    nombre: el.getAttribute('aria-label'),
    icono: el.querySelector('svg.marca-estado use')?.getAttribute('href') ?? null,
    oculto: el.querySelector('svg.marca-estado')?.getAttribute('aria-hidden') ?? null,
  })));
  assert.ok(dias.length > 0);
  for (const d of dias) {
    const esperado = /por dar$/.test(d.nombre) ? '#i-por-dar' : /dadas$/.test(d.nombre) ? '#i-dada' : '#i-cancelar';
    assert.equal(d.icono, esperado, `ícono de ${d.nombre}`);
    assert.equal(d.oculto, 'true', 'el ícono es decorativo: el estado ya está en el nombre');
  }
  const ley = p.getByRole('list', { name: 'Referencias de estado de las clases' });
  assert.equal(await ley.locator('li').count(), 3);
  assert.deepEqual(await ley.locator('li use').evaluateAll((u) => u.map((x) => x.getAttribute('href'))), ['#i-por-dar', '#i-dada', '#i-cancelar']);
  assert.match(await ley.innerText(), /Por dar[\s\S]*Dada[\s\S]*Cancelada/);
  await p.context().close();
});

t('Agenda semana: cada día con clases nombra su estado, lleva su ícono y hay leyenda', async () => {
  const p = await pagina({ reducir: true });
  await abrir(p, '#v-semana');
  const dias = await p.$$eval('#v-semana .tira-dia.tiene', (els) => els.map((el) => ({
    nombre: el.getAttribute('aria-label') ?? '',
    icono: el.querySelector('svg.marca-estado use')?.getAttribute('href') ?? null,
  })));
  assert.ok(dias.length > 0);
  for (const d of dias) {
    assert.match(d.nombre, /(con clases por dar|todas las clases dadas|con una clase cancelada)$/, d.nombre);
    assert.ok(d.icono, `ícono en ${d.nombre}`);
  }
  assert.equal(await p.locator('#v-semana').getByRole('list', { name: 'Referencias de estado de las clases' }).locator('li').count(), 3);
  await p.context().close();
});

for (const ancho of [320, 390]) {
  t(`Agenda a ${ancho}px: mes y semana entran enteros (domingo visible, sin scroll horizontal)`, async () => {
    const p = await pagina({ ancho, reducir: true });
    for (const vista of ['#v-mes', '#v-semana']) {
      await abrir(p, vista);
      const m = await p.evaluate((v) => {
        const sel = v === '#v-mes' ? '#v-mes .mes > *' : '#v-semana .tira > *';
        const der = Math.max(...[...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect().right));
        const ley = document.querySelector(`${v} .leyenda-estados`)?.getBoundingClientRect().right ?? 0;
        return { der, ley, vista: document.querySelector(v).getBoundingClientRect().right, sw: document.documentElement.scrollWidth, vw: innerWidth };
      }, vista);
      assert.ok(m.sw <= m.vw, `${vista}: sin scroll horizontal (${m.sw} > ${m.vw})`);
      assert.ok(m.der <= m.vista, `${vista}: el domingo termina dentro de la vista (${m.der} > ${m.vista})`);
      assert.ok(m.ley <= m.vista, `${vista}: la leyenda entra (${m.ley} > ${m.vista})`);
    }
    await p.context().close();
  });
}

/* ---------------- Hallazgo 1: la banda del hero no trunca el nombre ---- */
t('Hoy a 320px: el nombre en la banda del hero se lee completo, en uno o dos renglones', async () => {
  const p = await pagina({ ancho: 320, reducir: true });
  await abrir(p, '#v-hoy');
  const m = await p.evaluate(() => {
    const g = document.querySelector('#v-hoy .hero-grupo');
    const cs = getComputedStyle(g);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    return {
      truncado: g.scrollWidth > g.clientWidth + 1,
      lineas: Math.round(g.getBoundingClientRect().height / lh),
      texto: g.textContent.trim(),
    };
  });
  assert.ok(m.texto.length > 0, 'hay nombre de grupo');
  assert.equal(m.truncado, false, `sin recorte: el texto completo entra («${m.texto}»)`);
  assert.ok(m.lineas >= 1 && m.lineas <= 2, `en uno o dos renglones, como el mock (${m.lineas})`);
  await p.context().close();
});

/* --------- Hallazgo 2: ningún control queda debajo de la nav fija ------ */
for (const ancho of [320, 390]) {
  t(`Nav fija a ${ancho}px: el Tab y el final del scroll nunca dejan un control debajo de la barra`, async () => {
    const p = await pagina({ ancho, reducir: true });
    await abrir(p, '#v-hoy');
    // Recorrido con Tab: el scroll reservado (scroll-padding) mantiene el
    // control enfocado por encima de la nav; la nav misma queda excluida.
    let enfocadoDebajo = null;
    for (let i = 0; i < 60 && !enfocadoDebajo; i++) {
      await p.keyboard.press('Tab');
      const m = await p.evaluate(() => {
        const a = document.activeElement;
        if (!a || a === document.body || a.closest?.('.tabbar') || a.closest?.('dialog')) return null;
        const nav = document.querySelector('.tabbar').getBoundingClientRect();
        const r = a.getBoundingClientRect();
        return { etiqueta: a.tagName.toLowerCase(), texto: (a.textContent || '').trim().slice(0, 24), debajo: r.bottom > nav.top && r.top < nav.bottom };
      });
      if (m && m.debajo) enfocadoDebajo = m;
    }
    assert.equal(enfocadoDebajo, null, `control enfocado bajo la nav: ${JSON.stringify(enfocadoDebajo)}`);
    // Final del scroll: el último control queda por encima de la nav.
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(150);
    const fin = await p.evaluate(() => {
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const controles = [...document.querySelectorAll('#v-hoy .chip, #v-hoy a, #v-hoy button')]
        .filter((el) => el.checkVisibility?.({ visibilityProperty: true }));
      return {
        navTop: Math.round(nav.top),
        tapados: controles.filter((el) => el.getBoundingClientRect().bottom > nav.top)
          .map((el) => el.textContent.trim().slice(0, 20)),
        // Hueco real bajo el contenido al final del scroll (barra + aire).
        hueco: Math.round(innerHeight - document.querySelector('#v-hoy').getBoundingClientRect().bottom),
      };
    });
    assert.deepEqual(fin.tapados, [], `controles bajo la nav al final del scroll (navTop=${fin.navTop})`);
    // El espacio bajo el contenido es el de siempre (nav + aire), sin hueco de más.
    assert.ok(fin.hueco >= 84 && fin.hueco <= 140, `hueco inferior ${fin.hueco}px (esperado 84..140)`);
    await p.context().close();
  });
}

/* ---------------- Clases: «Ver quiénes van» en un renglón propio a 320 px */
t('Clases a 320px: el desplegable baja a su propio renglón, sin partir el rótulo y sin scroll horizontal', async () => {
  const p = await pagina({ ancho: 320, reducir: true });
  await abrir(p, '#v-semana');
  const medir = () => p.evaluate(() => {
    const suelto = document.querySelector('#v-semana .linea .clase > .clase-alumnos');
    const resumen = suelto?.querySelector(':scope > summary');
    const caja = resumen?.getBoundingClientRect();
    const tarjeta = suelto?.parentElement;
    const estilo = tarjeta ? getComputedStyle(tarjeta) : null;
    return {
      directo: Boolean(suelto),
      unaLinea: Boolean(caja) && Math.round(caja.height) <= 48,
      anchoFila: caja ? Math.round(caja.width) : 0,
      anchoUtil: tarjeta ? Math.round(tarjeta.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight)) : 0,
      sw: document.documentElement.scrollWidth, vw: innerWidth,
    };
  });
  const m = await medir();
  assert.ok(m.directo, 'a 320 px el desplegable es hijo directo de la tarjeta');
  assert.ok(m.unaLinea, 'el rótulo ocupa un solo renglón');
  assert.ok(m.anchoFila >= m.anchoUtil - 2, `la fila ocupa el ancho útil de la tarjeta (${m.anchoFila}/${m.anchoUtil})`);
  assert.ok(m.sw <= m.vw, `sin scroll horizontal (${m.sw} > ${m.vw})`);
  // Al agrandar vuelve adentro de .clase-datos, como en el resto de los anchos.
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => !document.querySelector('#v-semana .linea .clase > .clase-alumnos'), null, { timeout: 2000 });
  assert.equal(await p.locator('#v-semana .linea .clase .clase-datos > .clase-alumnos').count() > 0, true, 'a 390 px vuelve dentro de los datos');
  await p.context().close();
});

/* ------------------------------------------------- Cobros: número + urgencia */
t('Cobros: la cifra protagonista es «Por cobrar» con el monto pendiente (mock)', async () => {
  const p = await pagina();
  await abrir(p, '#v-cobros');
  const cifra = p.locator('#v-cobros .cobros-cifra');
  assert.equal(await cifra.isVisible(), true);
  assert.match(await cifra.innerText(), /^\$\s?[\d.]+$/);
  const px = await cifra.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(px >= 32, `cifra protagonista (${px}px)`);
  assert.match((await p.locator('#v-cobros .cobros-hero-rotulo').innerText()).trim(), /^Por cobrar$/);
  // Coherente con el KPI «Por cobrar» de Hoy: mismo resumen, mismo importe.
  const kpiHoy = await p.locator('#v-hoy .kpi-por .kpi-valor').evaluate((el) => el.textContent ?? '');
  assert.equal((await cifra.innerText()).trim(), kpiHoy.trim(), 'la cifra = el pendiente del resumen');
  // El cobrado queda como dato secundario, en el desglose.
  assert.match(await p.locator('#v-cobros .cobros-desglose [data-estado="pagado"] dd').innerText(), /^\$\s?[\d.]+$/);
  assert.doesNotMatch(await p.locator('#v-cobros .cobros-hero').innerText(), /Cobrado en diciembre/);
  // El mes se lee una sola vez, en el encabezado: el hero no lo repite.
  assert.match((await p.locator('#v-cobros .conteo').innerText()).trim(), /diciembre 2026/i);
  assert.doesNotMatch(await p.locator('#v-cobros .cobros-hero').innerText(), /diciembre 2026/i);
  await p.context().close();
});

t('Clases a 320 px: la fila da ancho completo al grupo y no lo parte en tres renglones', async () => {
  const p = await pagina({ ancho: 320, reducir: true });
  await abrir(p, '#v-semana');
  const geo = await p.evaluate(() => {
    const fila = document.querySelector('#v-semana .linea .clase');
    const datos = fila?.querySelector('.clase-datos');
    const nombre = fila?.querySelector('.clase-nombre');
    const chip = fila?.querySelector('.clase-acciones');
    if (!fila || !datos || !nombre || !chip) return null;
    const r = (el) => el.getBoundingClientRect();
    return {
      datos: Math.round(r(datos).width),
      nombreAlto: Math.round(r(nombre).height),
      lh: parseFloat(getComputedStyle(nombre).lineHeight),
      chipTop: Math.round(r(chip).top),
      datosTop: Math.round(r(datos).top),
      filaAlto: Math.round(r(fila).height),
    };
  });
  assert.ok(geo, 'hay fila de clase con datos');
  assert.ok(geo.datos >= 200, `columna del grupo a ancho completo (${geo.datos}px)`);
  assert.ok(geo.nombreAlto <= geo.lh * 1.6, `el grupo no se parte en tres renglones (${geo.nombreAlto}px / ${geo.lh})`);
  assert.ok(geo.datosTop > geo.chipTop, 'hora y chip arriba, el grupo debajo');
  await p.context().close();
});

t('Cobros: la lista va por urgencia y cada cobro pendiente tiene «Avisar» y «Registrar pago» en su fila', async () => {
  const p = await pagina();
  await abrir(p, '#v-cobros');
  const orden = ['Vencidas', 'Clases sueltas sin pagar', 'Vencen esta semana', 'Más adelante', 'Pagadas'];
  const titulos = (await p.locator('#lista-cobros .cobros-grupo').allTextContents()).map((s) => s.trim());
  assert.ok(titulos.includes('Vencen esta semana'), `grupos: ${titulos}`);
  assert.deepEqual(titulos, orden.filter((x) => titulos.includes(x)), 'orden de urgencia');
  const pendientes = p.locator('#lista-cobros li.cobro-item.pendiente');
  const n = await pendientes.count();
  assert.ok(n > 0);
  for (let i = 0; i < n; i++) {
    const fila = pendientes.nth(i);
    assert.equal(await fila.getByRole('button', { name: /^Registrar pago/ }).count(), 1, `fila ${i}: Registrar pago`);
    assert.equal(await fila.locator('.cobro-avisar').count(), 1, `fila ${i}: Avisar`);
    assert.match(await fila.locator('.cobro-avisar').innerText(), /Avisar/);
  }
  // Lucía C. vence hoy y tiene WhatsApp: Avisar es un wa.me con el aviso escrito.
  const lucia = pendientes.filter({ hasText: 'Lucía C.' }).first();
  const href = await lucia.locator('a.cobro-avisar').getAttribute('href');
  assert.match(href, /^https:\/\/wa\.me\/598\d+\?text=/);
  // «Registrar pago» abre el mismo diálogo de pago de siempre.
  await lucia.getByRole('button', { name: /^Registrar pago/ }).click();
  await p.getByRole('dialog', { name: 'Registrar pago' }).waitFor();
  await p.context().close();
});

/* --------------- Vuelta 2: el pie del hero de Cobros cuenta cobros, no personas */
t('Cobros: el pie del hero cuenta COBROS pendientes y el desglose repite el mismo estado', async () => {
  const p = await pagina();
  await abrir(p, '#v-cobros');
  // Demo del martes 1: 3 mensualidades en la semana + 2 clases sueltas sin pagar.
  const pendientes = await p.locator('#lista-cobros li.cobro-item.pendiente').count();
  assert.equal(pendientes, 5);
  assert.equal((await p.locator('#v-cobros .cobros-hero-deben').innerText()).trim(), '5 cobros pendientes');
  assert.doesNotMatch(await p.locator('#v-cobros .cobros-hero').innerText(), /deben/i);
  await p.context().close();
});

/* ------------- Hallazgo 3: desglose por estado y sin barras de filtro */
t('Cobros: el card trae el desglose Vencido / Vence hoy / Cobrado del período, «Pagado» en la primera pantalla y sin filtros', async () => {
  const p = await pagina();
  await abrir(p, '#v-cobros');
  await p.evaluate(() => window.scrollTo(0, 0));
  const desglose = p.locator('#v-cobros .cobros-desglose');
  assert.equal(await desglose.isVisible(), true, 'el desglose está en el hero');
  const rotulos = (await desglose.locator('dt').allTextContents()).map((s) => s.trim());
  assert.deepEqual(rotulos, ['Vencido', 'Vence hoy', 'Cobrado del período']);
  for (const valor of await desglose.locator('dd').allTextContents()) {
    assert.match(valor.trim(), /^\$\s?[\d.]+$/, `monto del desglose: ${valor}`);
  }
  // El estado «Pagado» aparece en la primera pantalla con datos: el desglose
  // lo muestra como «Cobrado del período», como en el mock aprobado.
  const cobrado = await desglose.locator('[data-estado="pagado"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), enPantalla: r.top >= 0 && r.bottom <= innerHeight };
  });
  assert.ok(cobrado.enPantalla, `«Cobrado del período» visible sin scroll (${JSON.stringify(cobrado)})`);
  // Sin barras de filtro: el mock solo trae el switch Lista / Semana / Mes.
  assert.equal(await p.locator('#filtros-cobros').count(), 0, 'sin barra de filtros');
  assert.equal(await p.locator('#v-cobros .cobros-modo').count(), 3);
  await p.context().close();
});

/* ---------------- Vuelta 2: el aviso de una deuda vencida no dice «por vencer» */
t('Cobros: «Avisar» en una mensualidad VENCIDA dice «está vencida»; la que vence hoy, «está por vencer»', async () => {
  const p = await pagina();
  await abrir(p, '#v-cobros');
  // Con el estado de la demo ya guardado, el reloj pasa al jueves 3: la
  // mensualidad de Lucía C. (vencía el martes 1) queda vencida hace 2 días.
  await p.clock.setSystemTime(new Date('2026-12-03T12:00:00-03:00'));
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => document.documentElement.dataset.arranque === 'lista', null, { timeout: 8000 });
  const textoAviso = async (fila) => {
    const href = await fila.locator('a.cobro-avisar').getAttribute('href');
    assert.match(href, /^https:\/\/wa\.me\/598\d+\?text=/);
    return decodeURIComponent(href.split('?text=')[1]);
  };
  const lucia = p.locator('#lista-cobros li.cobro-item.pendiente.vencido').filter({ hasText: 'Lucía C.' });
  assert.equal(await lucia.count(), 1, 'Lucía C. figura como vencida');
  const texto = await textoAviso(lucia);
  assert.doesNotMatch(texto, /está por vencer/, texto);
  assert.match(texto, /tu mensualidad está vencida[\s\S]*Lucía C\. · \$6\.500 · venció 01\/12\/2026$/, texto);
  // Control: Sofía M. vence hoy (dias = 0), todavía no venció.
  const sofia = p.locator('#lista-cobros li.cobro-item.pendiente').filter({ hasText: 'Sofía M.' }).first();
  assert.match(await textoAviso(sofia), /tu mensualidad está por vencer[\s\S]*Sofía M\. · \$6\.500 · vence 03\/12\/2026$/);
  await p.context().close();
});

/* ------------------------------ auditoría AA de todo texto visible */
for (const tema of ['claro', 'oscuro']) {
  t(`Contraste AA (${tema}): todo texto visible de las 5 vistas y las vistas Semana y Mes de Cobros`, async () => {
    const p = await pagina({ tema, reducir: true });
    await abrir(p);
    const fallos = [];
    // La vista Mes (OK de Nico) reemplazó al antiguo «Calendario»: Cobros
    // tiene ahora Lista / Semana / Mes y las dos vistas nuevas se auditan.
    for (const vista of ['v-hoy', 'v-semana', 'v-mes', 'v-alumnos', 'v-cobros', 'cobros-semana', 'cobros-mes']) {
      if (vista.startsWith('cobros-')) await p.click(`#v-cobros .cobros-modo[data-modo="${vista.slice('cobros-'.length)}"]`);
      else await p.evaluate((v) => window.ximeV5.irA(v), vista);
      await p.waitForTimeout(120);
      fallos.push(...(await p.evaluate(auditarContraste, '.cel')).map((f) => `${vista}: ${f}`));
    }
    // Diálogos que se abren desde Cobros: ficha del alumno y registrar pago.
    await p.click('#v-cobros .cobros-modo[data-modo="lista"]');
    await p.locator('#lista-cobros li.cobro-item.pendiente').filter({ hasText: 'Lucía C.' }).first().locator('.cobro-fila').click();
    await p.waitForSelector('dialog[open]');
    fallos.push(...(await p.evaluate(auditarContraste, 'dialog[open]')).map((f) => `ficha: ${f}`));
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    await p.locator('#lista-cobros li.cobro-item.pendiente').filter({ hasText: 'Lucía C.' }).first().getByRole('button', { name: /^Registrar pago/ }).click();
    await p.waitForSelector('dialog[open]');
    fallos.push(...(await p.evaluate(auditarContraste, 'dialog[open]')).map((f) => `pago: ${f}`));
    assert.deepEqual(fallos, []);
    await p.context().close();
  });
}

/* --------------- avatar base y día activo: AA por token, en vivo */
/* La auditoría global (arriba) recorre textos contra su fondo compuesto y ya
   pasa; este caso fija los DOS controles señalados por la revisión del 00:31
   (avatar sin paleta y día activo del calendario) contra los tokens que deben
   usar, para que un cambio de tokens no los rompa sin que se note. */
t('Contraste AA (oscuro): avatar base usa --c-marca-suave/--c-marca-fuerte y el día activo --c-sobre-acento sobre --tq-600, medido en vivo', async () => {
  const p = await pagina({ tema: 'oscuro', reducir: true });
  await abrir(p, '#v-alumnos');
  const lum = ({ r, g, b }) => [r, g, b].map((v) => v / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
    .reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const ratio = (tinta, fondo) => {
    const [x, y] = [lum(parse(tinta)), lum(parse(fondo))].sort((a, b) => b - a);
    return (x + 0.05) / (y + 0.05);
  };
  // Avatar base (sin paleta): `a5` cae en la clase base. Con el parche v6
  // queda fondo --c-marca-suave y texto --c-marca-fuerte; si una regla lo
  // vuelve a pintar con --tq-200 (fondo y tinta v5) cae a 1:1.
  const avatar = await p.$eval('#lista-alumnos .alumno-fila-btn[data-ficha="a5"] .avatar', (el) => {
    const s = getComputedStyle(el);
    return { color: s.color, bg: s.backgroundColor, clase: el.className };
  });
  const rAvatar = ratio(avatar.color, avatar.bg);
  assert.ok(rAvatar >= 4.5, `avatar base (oscuro) ≥4.5:1 (es ${rAvatar.toFixed(2)} con ${avatar.color} sobre ${avatar.bg})`);
  // Día activo en mes y tira semanal: texto --c-sobre-acento sobre --tq-600.
  await p.evaluate(() => window.ximeV5.irA('v-mes'));
  await p.waitForTimeout(120);
  const mes = await p.$eval('#v-mes .mes-dia.activo', (el) => {
    const s = getComputedStyle(el);
    return { color: s.color, bg: s.backgroundColor };
  });
  const rMes = ratio(mes.color, mes.bg);
  assert.ok(rMes >= 4.5, `día activo del mes (oscuro) ≥4.5:1 (es ${rMes.toFixed(2)} con ${mes.color} sobre ${mes.bg})`);
  await p.evaluate(() => window.ximeV5.irA('v-semana'));
  await p.waitForTimeout(120);
  const tira = await p.$eval('#v-semana .tira-dia.activo', (el) => {
    const s = getComputedStyle(el);
    return { color: s.color, bg: s.backgroundColor };
  });
  const rTira = ratio(tira.color, tira.bg);
  assert.ok(rTira >= 4.5, `día activo de la tira (oscuro) ≥4.5:1 (es ${rTira.toFixed(2)} con ${tira.color} sobre ${tira.bg})`);
  await p.context().close();
});

/* --------------------------------------------- hallazgo 5: estados vacíos */
t('Alumnos: búsqueda sin resultados ofrece «Limpiar búsqueda» y vuelve a la lista', async () => {
  const p = await pagina();
  await abrir(p, '#v-alumnos');
  const filas = p.locator('#lista-alumnos .fila-alumno');
  const antes = await filas.count();
  await p.fill('#buscar-alumno', 'zzzz');
  const vacio = p.locator('#lista-alumnos .vacio');
  assert.match(await vacio.innerText(), /Sin resultados para tu búsqueda[\s\S]*«zzzz»/);
  await vacio.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  assert.equal(await filas.count(), antes);
  assert.equal(await p.inputValue('#buscar-alumno'), '');
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'buscar-alumno', 'el foco vuelve al buscador');
  await p.context().close();
});

t('Alumnos: sin alumnos dice «Todavía no hay alumnos» y su acción abre el alta', async () => {
  const p = await pagina({ estado: { version: 2, clases: [], alumnos: [], pagos: [], rutinas: [] } });
  await abrir(p, '#v-alumnos');
  const vacio = p.locator('#lista-alumnos .vacio');
  assert.match(await vacio.innerText(), /Todavía no hay alumnos/);
  await vacio.getByRole('button', { name: 'Nuevo alumno' }).click();
  await p.getByRole('dialog', { name: 'Nuevo alumno' }).waitFor();
  await p.context().close();
});

t('Historial vacío y Cobros sin alumnos usan el mismo componente de vacío', async () => {
  const p = await pagina({ estado: { version: 2, clases: [], alumnos: [], pagos: [], rutinas: [] } });
  await abrir(p, '#v-cobros');
  assert.match(await p.locator('#lista-cobros .vacio').innerText(), /Todavía no hay cobros/);
  // Con todo en cero la cifra no queda como un «$0» enorme sin contexto:
  // el estado ocupa su lugar, en tamaño chico.
  const cifra = p.locator('#v-cobros .cobros-cifra');
  assert.equal((await cifra.innerText()).trim(), 'Sin deuda por cobrar');
  const px = await cifra.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(px < 32, `sin cifra enorme en el vacío (${px}px)`);
  await p.click('#abrir-historial');
  const dlg = p.getByRole('dialog', { name: 'Historial de pagos' });
  await dlg.waitFor();
  assert.match(await dlg.locator('.vacio').innerText(), /Todavía no registraste pagos/);
  await p.context().close();
});

t('Hoy sin clases: el mismo componente de vacío y su acción abre el alta en Clases', async () => {
  const p = await pagina({ estado: { version: 2, clases: [], alumnos: [], pagos: [], rutinas: [] } });
  await abrir(p, '#v-hoy');
  const vacio = p.locator('#v-hoy .hero-grupos .vacio');
  await vacio.waitFor();
  // Dice qué falta, qué hacer y lleva ícono propio (no una línea de texto suelta).
  assert.match(await vacio.innerText(), /Ninguna clase agendada[\s\S]*Agendá una/);
  assert.equal(await vacio.locator('.vacio-ico use').getAttribute('href'), '#i-hoy');
  // No repite el título del hero, que ya dice «Sin clases hoy» arriba.
  assert.match(await p.locator('#v-hoy .hero-titulo').innerText(), /Sin clases hoy/);
  await vacio.getByRole('button', { name: 'Agendar una clase' }).click();
  await p.getByRole('dialog', { name: '¿Qué querés agregar?' }).waitFor();
  assert.equal(await p.evaluate(() => location.hash), '#v-semana', 'la acción deja al dueño en Clases');
  await p.context().close();
});

t('Clases: el día sin clases usa el mismo componente, con ícono y sin repetir el botón «Agendar»', async () => {
  const p = await pagina({ estado: { version: 2, clases: [], alumnos: [], pagos: [], rutinas: [] } });
  await abrir(p, '#v-semana');
  const vacio = p.locator('#v-semana .linea .vacio');
  await vacio.waitFor();
  assert.match(await vacio.innerText(), /Sin clases hoy[\s\S]*Tocá «Agendar»/);
  assert.equal(await vacio.locator('.vacio-ico use').getAttribute('href'), '#i-agenda');
  // El botón de la vista alcanza: el vacío no agrega un segundo «Agendar».
  assert.equal(await vacio.locator('button').count(), 0);
  assert.equal(await p.locator('#v-semana .fab').isVisible(), true);
  // La clase vieja de una sola línea ya no existe en ninguna vista.
  assert.equal(await p.locator('.linea-vacia, .grupo-vacio').count(), 0);
  await p.context().close();
});

t('las cuatro vistas pintan el MISMO vacío: misma caja, mismo borde y un ícono propio por vista', async () => {
  const p = await pagina({ estado: { version: 2, clases: [], alumnos: [], pagos: [], rutinas: [] } });
  await abrir(p, '#v-hoy');
  const sitios = [
    ['hoy', '#v-hoy .hero-grupos .vacio'],
    ['clases', '#v-semana .linea .vacio'],
    ['alumnos', '#lista-alumnos .vacio'],
    ['cobros', '#lista-cobros .vacio'],
  ];
  const vistos = [];
  for (const [vista, sel] of sitios) {
    await p.evaluate((v) => window.ximeV5.irA(v), vista === 'hoy' ? 'v-hoy' : `v-${vista === 'clases' ? 'semana' : vista}`);
    await p.locator(sel).waitFor();
    vistos.push(await p.$eval(sel, (el) => {
      const s = getComputedStyle(el);
      return {
        caja: [s.display, s.borderStyle, s.borderWidth, s.borderRadius, s.backgroundColor, s.textAlign].join('|'),
        icono: el.querySelector('.vacio-ico use')?.getAttribute('href') ?? null,
        titulo: el.querySelector('.vacio-titulo')?.textContent ?? null,
        rol: el.getAttribute('role'),
      };
    }));
  }
  // Una sola caja para las cuatro (incluye el borde punteado de .vacio).
  assert.equal(new Set(vistos.map((v) => v.caja)).size, 1, `cajas distintas: ${JSON.stringify(vistos.map((v) => v.caja))}`);
  assert.match(vistos[0].caja, /dashed/);
  assert.deepEqual(vistos.map((v) => v.rol), ['status', 'status', 'status', 'status']);
  // Cada vacío dice qué falta, con su propio ícono del set del proyecto.
  assert.deepEqual(vistos.map((v) => v.icono), ['#i-hoy', '#i-agenda', '#i-persona', '#i-cobros']);
  assert.equal(vistos.filter((v) => v.titulo && v.titulo.trim()).length, 4);
  await p.context().close();
});