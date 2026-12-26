// Rosácea: 1 vidro no centro e 364 em sete anéis. A leitura 1 é o centro e a última fecha o círculo.
const Rosacea = (() => {
  const ANEIS = [[14, 19, 46], [28, 46, 73], [42, 73, 97], [56, 97, 119], [70, 119, 140], [70, 140, 161], [84, 161, 184]];
  const f = n => n.toFixed(1);
  const ponto = (r, a) => `${f(r * Math.sin(a))} ${f(-r * Math.cos(a))}`;
  // Vidro em pétala: lados retos, base curva e ponta arredondada.
  const petala = (r0, r1, a0, a1) => {
    const folga = .8, d0 = folga / r0, d1 = folga / r1, meio = (a1 - a0) / 2, ombro = r1 - Math.min(r1 * meio, (r1 - r0) * .55);
    const raio = f(ombro * Math.sin(meio - d1));
    return `M${ponto(r0 + folga, a0 + d0)}L${ponto(ombro, a0 + d1)}A${raio} ${f(r1 - ombro - folga)} ${f((a0 + a1) * 90 / Math.PI)} 0 1 ${ponto(ombro, a1 - d1)}L${ponto(r0 + folga, a1 - d0)}A${f(r0)} ${f(r0)} 0 0 0 ${ponto(r0 + folga, a0 + d0)}Z`;
  };
  const vidros = ["M0-17.5A17.5 17.5 0 1 1 0 17.5A17.5 17.5 0 1 1 0-17.5Z"];
  ANEIS.forEach(([n, r0, r1]) => {
    const passo = 2 * Math.PI / n;
    for (let i = 0; i < n; i++) vidros.push(petala(r0, r1, (i - .5) * passo, (i + .5) * passo));
  });

  // acesa(n) diz se o vidro da leitura n está aceso.
  const desenhar = (acesa, atual, nova) => `<svg viewBox="-186 -186 372 372" aria-hidden="true">${
    vidros.map((d, i) => {
      const n = i + 1, luz = acesa(n);
      return `<path d="${d}" data-n="${n}" class="${luz ? "luz" : "vidro"}${n === atual ? " atual" : ""}${n === nova ? " nova" : ""}"/>`;
    }).join("")}</svg>`;
  return { desenhar, total: vidros.length };
})();
if (typeof module !== "undefined") module.exports = Rosacea;
