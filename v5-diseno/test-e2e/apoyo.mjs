// Apoyo de las pruebas de navegador (rediseño v6): levanta `serve.mjs` en un
// puerto propio y abre Chromium con playwright-core. Sin dependencias nuevas
// en el proyecto: playwright-core y el ejecutable de Chromium se toman de la
// máquina (variables de entorno abajo). Si no están, las pruebas se saltan
// con el motivo, nunca pasan en silencio.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PW = process.env.PLAYWRIGHT_CORE
  ?? '/home/nico/Documentos/GitHub/traza/node_modules/playwright-core/index.mjs';
const CHROMIUM = process.env.CHROMIUM_BIN ?? '/usr/sbin/chromium';
export const PUERTO = Number(process.env.E2E_PUERTO ?? 8911);
export const BASE = `http://127.0.0.1:${PUERTO}/index.html`;
/** Martes 1-dic-2026 12:00 en Montevideo: Lucía C. vence hoy, dos clases por dar. */
export const AHORA = new Date('2026-12-01T12:00:00-03:00');

export const disponible = existsSync(PW) && existsSync(CHROMIUM);
export const motivoSalto = disponible ? undefined : `falta playwright-core (${PW}) o Chromium (${CHROMIUM})`;

let servidor;
let navegador;

export async function arrancar() {
  // Chromium crea un socket en TMPDIR: la ruta del scratch es demasiado larga.
  const tmp = process.env.E2E_TMP ?? join(process.env.HOME ?? '/tmp', '.cache', 'xv6');
  mkdirSync(tmp, { recursive: true });
  process.env.TMPDIR = tmp;
  servidor = spawn(process.execPath, ['serve.mjs'], { cwd: RAIZ, env: { ...process.env, PORT: String(PUERTO) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(BASE)).ok) break; } catch { /* todavía no */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  const { chromium } = await import(PW);
  navegador = await chromium.launch({ executablePath: CHROMIUM, headless: true });
  return navegador;
}

export async function cerrar() {
  await navegador?.close();
  servidor?.kill();
}

/**
 * Página nueva con reloj fijo y almacenamiento limpio.
 * `tema`: 'claro' | 'oscuro'; `reducir`: emula prefers-reduced-motion.
 */
export async function pagina({ ancho = 390, alto = 844, tema = 'claro', reducir = false, estado = null } = {}) {
  const contexto = await navegador.newContext({
    viewport: { width: ancho, height: alto },
    locale: 'es-UY',
    timezoneId: 'America/Montevideo',
    reducedMotion: reducir ? 'reduce' : 'no-preference',
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
  });
  await contexto.addInitScript(([t, e]) => {
    if (sessionStorage.getItem('__e2e_iniciado')) return;
    sessionStorage.setItem('__e2e_iniciado', '1');
    localStorage.clear();
    // El modo demo (seguridad 28-nov) persiste en sessionStorage, que es el
    // almacén que la app lee por defecto en el navegador; se siembra en los
    // dos para que el helper sirva con demo activo o no.
    localStorage.setItem('xime-tema', t);
    sessionStorage.setItem('xime-tema', t);
    if (e) {
      localStorage.setItem('xime.v5.estado', e);
      sessionStorage.setItem('xime.v5.estado', e);
    }
  }, [tema, estado ? JSON.stringify(estado) : null]);
  const p = await contexto.newPage();
  // El reloj avanza desde AHORA (setFixedTime congelaba también la línea de
  // tiempo de las transiciones y nada terminaba de pintarse).
  await p.clock.install({ time: AHORA });
  await p.clock.resume();
  const errores = [];
  p.on('pageerror', (err) => errores.push(err.message));
  p.errores = errores;
  return p;
}

export async function abrir(p, hash = '') {
  await p.goto(BASE + hash, { waitUntil: 'load' });
  await p.waitForFunction(() => document.documentElement.dataset.arranque === 'lista', null, { timeout: 8000 });
}

/** Contraste WCAG entre dos colores CSS `rgb(a)` ya resueltos. */
export function contraste(c1, c2) {
  const lum = (c) => {
    const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(c1), lum(c2)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
