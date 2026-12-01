// Rediseño v6 (01-dic): el sistema de tokens v6 vive en tokens.css junto a
// los nombres v5 (que no se renombran: la app los sigue usando), y cada par
// texto/fondo de los roles nuevos pasa AA en claro y en oscuro.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Sin los bloques @media: :root dentro de prefers-reduced-motion no es el tema base. */
const base = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');

/** Variables declaradas en TODOS los bloques cuyo selector es exactamente `sel`. */
function bloque(sel: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(base))) {
    if (m[1].trim() !== sel) continue;
    for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(d[1], d[2].trim());
  }
  return out;
}
const claro = bloque(':root');
const oscuro = new Map([...claro, ...bloque('[data-tema="oscuro"]')]);

function lum(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const hex = (t: Map<string, string>, n: string) => {
  const v = t.get(n);
  assert.ok(v && /^#[0-9a-f]{6}$/i.test(v), `${n} debe ser un hex (es ${v})`);
  return v!;
};

test('los nombres v5 que usa la app siguen existiendo (no se renombró nada)', () => {
  for (const n of ['--tq-900', '--tq-700', '--tq-600', '--tq-500', '--tq-300', '--tq-200', '--tq-100', '--tq-50',
    '--bg', '--bg-alt', '--bg-fuera', '--bg-crema', '--borde-crema', '--sombra-crema', '--tinta', '--tinta-2',
    '--linea', '--lila', '--lila-tinte', '--azul', '--azul-tinte', '--rosa', '--rosa-tinte', '--ambar',
    '--ambar-tinte', '--verde', '--verde-tinte', '--r-chico', '--r-med', '--r-grande', '--sombra',
    '--sombra-fuerte', '--t-rapida', '--t-media', '--t-larga', '--ease']) {
    assert.ok(claro.has(n), `falta ${n}`);
  }
  assert.equal(claro.get('--tq-600'), '#0E7C7B', 'marca turquesa conservada');
  assert.equal(claro.get('--tq-700'), '#0B6B6A');
});

test('los roles v6 (color, tipografía, espaciado, radios, sombras, movimiento) están en :root', () => {
  const roles = [
    '--c-fondo', '--c-superficie', '--c-superficie-hundida', '--c-vidrio', '--c-vidrio-borde', '--c-borde',
    '--c-borde-control', '--c-aura-1', '--c-aura-2', '--c-aura-3', '--c-texto', '--c-texto-2', '--c-texto-3',
    '--c-marca', '--c-marca-fuerte', '--c-marca-suave', '--c-marca-suave-hover', '--c-sobre-marca', '--c-foco',
    '--c-peligro', '--c-peligro-texto', '--c-peligro-suave', '--g-marca', '--g-hero', '--g-tubo',
    '--c-hero-texto', '--c-hero-texto-2', '--c-hero-boton', '--c-hero-boton-texto', '--c-toast-fondo', '--c-toast-texto',
    '--c-pordar-fondo', '--c-pordar-texto', '--c-dada-fondo', '--c-dada-texto', '--c-cancelada-fondo', '--c-cancelada-texto',
    '--c-aldia-fondo', '--c-aldia-texto', '--c-porvencer-fondo', '--c-porvencer-texto', '--c-vencida-fondo', '--c-vencida-texto',
    '--c-mensual-fondo', '--c-mensual-texto', '--c-porclase-fondo', '--c-porclase-texto',
    '--ff-display', '--ff-texto', '--t-micro', '--t-pie', '--t-cuerpo-s', '--t-cuerpo', '--t-titulo-s', '--t-titulo',
    '--t-pantalla', '--t-cifra', '--w-semi', '--w-extra', '--e-1', '--e-2', '--e-3', '--e-4', '--e-5', '--e-6', '--e-8',
    '--toque-min', '--r-xs', '--r-s', '--r-m', '--r-l', '--r-xl', '--r-pildora',
    '--sh-reposo', '--sh-elevada', '--sh-flotante', '--sh-sheet', '--sh-accion', '--sh-hero', '--sh-presionada', '--sh-brillo-interno',
    '--m-instante', '--m-rapido', '--m-medio', '--m-lento', '--m-celebrar', '--m-escalon',
    '--curva-estandar', '--curva-salida', '--curva-entrada', '--curva-resorte', '--curva-liquida',
    '--m-distancia', '--m-elevar', '--m-escala-toque', '--c-sobre-acento', '--ico-trazo',
  ];
  const faltan = roles.filter((n) => !claro.has(n));
  assert.deepEqual(faltan, []);
});

test('movimiento reducido: duraciones, desplazamientos y celebración bajan a casi cero', () => {
  const reducido = new Map<string, string>();
  for (const m of css.matchAll(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*:root\s*\{([^}]*)\}/g)) {
    for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) reducido.set(d[1], d[2].trim());
  }
  assert.equal(reducido.get('--m-celebrar'), '0ms');
  assert.equal(reducido.get('--m-distancia'), '0px');
  assert.equal(reducido.get('--m-elevar'), '0px');
  assert.equal(reducido.get('--m-escala-toque'), '1');
  assert.equal(reducido.get('--m-escalon'), '0ms');
});

const pares: [string, string][] = [
  ['--c-texto', '--c-fondo'], ['--c-texto', '--c-superficie'], ['--c-texto-2', '--c-superficie'],
  ['--c-texto-2', '--c-fondo'], ['--c-texto-3', '--c-fondo'], ['--c-marca-fuerte', '--c-superficie'],
  ['--c-marca-fuerte', '--c-marca-suave'], ['--c-sobre-marca', '--c-marca'], ['--c-peligro-texto', '--c-superficie'],
  ['--c-hero-boton-texto', '--c-hero-boton'], ['--c-toast-texto', '--c-toast-fondo'],
  ['--c-pordar-texto', '--c-pordar-fondo'], ['--c-dada-texto', '--c-dada-fondo'], ['--c-cancelada-texto', '--c-cancelada-fondo'],
  ['--c-aldia-texto', '--c-aldia-fondo'], ['--c-porvencer-texto', '--c-porvencer-fondo'], ['--c-vencida-texto', '--c-vencida-fondo'],
  ['--c-mensual-texto', '--c-mensual-fondo'], ['--c-porclase-texto', '--c-porclase-fondo'],
  ['--tinta', '--bg'], ['--tinta-2', '--bg'], ['--tinta-2', '--bg-alt'], ['--c-sobre-acento', '--tq-600'],
];

for (const [nombre, tema] of [['claro', claro], ['oscuro', oscuro]] as const) {
  test(`AA en ${nombre}: cada par texto/fondo de los roles da ≥ 4.5:1`, () => {
    const fallos = pares
      .map(([t, f]) => ({ par: `${t} / ${f}`, r: contraste(hex(tema, t), hex(tema, f)) }))
      .filter((x) => x.r < 4.5)
      .map((x) => `${x.par} = ${x.r.toFixed(2)}`);
    assert.deepEqual(fallos, []);
  });
}

test('hallazgo 1: en oscuro, la tinta sobre el turquesa luminoso es #08454A (5.74:1), no blanco (1.86:1)', () => {
  assert.equal(oscuro.get('--tq-600'), '#4FD1C5');
  assert.equal(oscuro.get('--c-sobre-acento')?.toUpperCase(), '#08454A');
  assert.ok(contraste('#08454A', '#4FD1C5') >= 5.7);
  assert.equal(claro.get('--c-sobre-acento')?.toUpperCase(), '#FFFFFF', 'en claro sigue el blanco sobre #0E7C7B (5.2:1)');
});
