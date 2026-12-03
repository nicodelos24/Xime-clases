// Genera icons.js desde iconos.svg (set propio v6, 29 iconos).
// Uso: node generar-icons.mjs
// - Toma cada <symbol id="i-…"> del sprite v6 tal cual (rejilla 24, trazo
//   var(--ico-trazo), tinte suave var(--ico-tinte-op)).
// - Conserva los ids v5 que la app ya referencia como ALIAS del dibujo v6
//   equivalente (campana → aviso, izq → izquierda…), así no se toca el HTML.
// - Dibuja en el mismo estilo los pocos que el set v6 no trae (sol, luna,
//   reloj, ayuda), porque la app los usa (tema, pestaña Hoy, Historial).
import { readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync(new URL('./iconos.svg', import.meta.url), 'utf8');
const simbolos = new Map();
for (const m of svg.matchAll(/<symbol id="i-([a-z0-9-]+)" viewBox="0 0 24 24">([\s\S]*?)<\/symbol>/g)) simbolos.set(m[1], m[2]);
if (simbolos.size !== 29) throw new Error(`Se esperaban 29 iconos v6 y hay ${simbolos.size}`);

const G = (cuerpo) => `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" style="stroke-width:var(--ico-trazo,1.75)">${cuerpo}</g>`;
const TINTE = 'style="fill:var(--ico-tinte,currentColor);fill-opacity:var(--ico-tinte-op,.16);stroke:none"';
const extra = {
  sol: G(`<circle ${TINTE} cx="12" cy="12" r="4.25"/><circle cx="12" cy="12" r="4.25"/><path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.45 5.45l1.4 1.4M17.15 17.15l1.4 1.4M18.55 5.45l-1.4 1.4M6.85 17.15l-1.4 1.4"/>`),
  luna: G(`<path ${TINTE} d="M19.5 14.6A7.75 7.75 0 0 1 9.4 4.5a7.75 7.75 0 1 0 10.1 10.1z"/><path d="M19.5 14.6A7.75 7.75 0 0 1 9.4 4.5a7.75 7.75 0 1 0 10.1 10.1z"/>`),
  reloj: G(`<circle ${TINTE} cx="12" cy="12" r="8.75"/><circle cx="12" cy="12" r="8.75"/><path d="M12 7.5V12l3 2"/>`),
  ayuda: G(`<circle ${TINTE} cx="12" cy="12" r="8.75"/><circle cx="12" cy="12" r="8.75"/><path d="M9.75 9.6c.25-1.2 1.1-1.95 2.3-1.95 1.3 0 2.25.85 2.25 2 0 1.75-2.3 1.6-2.3 3.35"/><circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none"/>`),
  // Punto lleno de la leyenda de Cobros (vista Mes): el set v6 no lo trae y
  // propuesta.ts lo usa en `pintarLeyendaCobros`; relleno sólido en currentColor.
  'punto-lleno': G(`<circle cx="12" cy="12" r="6.5" fill="currentColor" stroke="none"/>`),
};
const alias = { campana: 'aviso', mas2: 'mas-simple', izq: 'izquierda', der: 'derecha', wa: 'whatsapp', individual: 'por-clase' };

const S = new Map(simbolos);
for (const [n, cuerpo] of Object.entries(extra)) S.set(n, cuerpo);
for (const [viejo, nuevo] of Object.entries(alias)) S.set(viejo, simbolos.get(nuevo));

const entradas = [...S].map(([n, c]) => `    ${JSON.stringify(n)}: ${JSON.stringify(c)}`).join(',\n');
const js = `// Íconos SVG propios de Xime Clases v6 (generado por generar-icons.mjs desde
// iconos.svg: NO editar a mano). Rejilla 24, trazo var(--ico-trazo, 1.75),
// relleno suave al 16 % (var(--ico-tinte-op)). Cero emoji.
// Los ids v5 (campana, izq, der, mas2, wa, individual) son alias del dibujo v6.
(function () {
  var S = {
${entradas}
  };
  var sprite = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none">';
  for (var k in S) sprite += '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + S[k] + '</symbol>';
  document.body.insertAdjacentHTML('afterbegin', sprite + '</svg>');
  window.ico = function (n, s, c) {
    return '<svg class="ico ' + (c || '') + '" width="' + s + '" height="' + s + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
  };
})();
`;
writeFileSync(new URL('./icons.js', import.meta.url), js);
console.log(`icons.js: ${S.size} símbolos (${simbolos.size} v6 + ${Object.keys(extra).length} propios + ${Object.keys(alias).length} alias)`);
