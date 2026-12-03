// Auditoría de contraste en el navegador: recorre cada texto visible de una
// vista y mide su color contra el fondo REAL detrás (compone capas con
// alfa; si hay degradado, toma el peor de sus colores). Devuelve los pares
// que no llegan a AA (4.5:1; 3:1 en texto grande ≥24px o ≥18.66px negrita).
// Se inyecta con page.evaluate(auditarContraste, selectorRaiz).
export function auditarContraste(raiz) {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => [r, g, b].map((v) => v / 255)
    .map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
    .reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05); };
  const sobre = (arriba, abajo) => ({
    r: arriba.r * arriba.a + abajo.r * (1 - arriba.a),
    g: arriba.g * arriba.a + abajo.g * (1 - arriba.a),
    b: arriba.b * arriba.a + abajo.b * (1 - arriba.a), a: 1,
  });
  /** Fondos posibles detrás de `el` (más de uno si hay degradado). */
  const fondos = (el) => {
    const capas = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const img = cs.backgroundImage;
      if (img && img !== 'none' && /gradient/.test(img) && !n.matches('html')) {
        const stops = (img.match(/rgba?\([^)]+\)/g) ?? []).map(parse).filter((s) => s && s.a > 0.5);
        if (stops.length) { capas.push({ grad: stops }); break; }
      }
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { capas.push({ color: c }); if (c.a >= 1) break; }
    }
    let base = [parse(getComputedStyle(document.documentElement).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 }];
    for (const capa of capas.reverse()) {
      if (capa.grad) base = capa.grad.map((s) => ({ ...s, a: 1 }));
      else base = base.map((b) => sobre(capa.color, b));
    }
    return base;
  };
  const fallos = [];
  const visto = new Set();
  const caminante = document.createTreeWalker(document.querySelector(raiz), NodeFilter.SHOW_TEXT);
  for (let t = caminante.nextNode(); t; t = caminante.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || visto.has(el)) continue;
    visto.add(el);
    const cs = getComputedStyle(el);
    const caja = el.getBoundingClientRect();
    if (caja.width === 0 || caja.height === 0 || cs.visibility === 'hidden' || el.closest('[hidden], [aria-hidden="true"] [hidden]')) continue;
    if (el.closest('button:disabled, .sr-only')) continue;
    let opaco = 1;
    for (let n = el; n; n = n.parentElement) opaco *= Number(getComputedStyle(n).opacity);
    if (opaco < 0.95) continue;   // mitad de una transición o decorativo
    const color = parse(cs.color);
    const px = parseFloat(cs.fontSize);
    const grande = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
    const minimo = grande ? 3 : 4.5;
    const peor = Math.min(...fondos(el).map((f) => ratio(color.a < 1 ? sobre(color, f) : color, f)));
    if (peor < minimo) fallos.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} «${t.textContent.trim().slice(0, 28)}» ${peor.toFixed(2)}`);
  }
  return fallos;
}
