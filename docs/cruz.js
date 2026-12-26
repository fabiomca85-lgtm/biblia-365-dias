// Cruz de 365 quadrados: haste de 5 x 45 e braços de 14 x 5 de cada lado. Preenche da base ao topo.
const Cruz = (() => {
  const LADO = 8, LINHAS = 45, quadros = [];
  for (let linha = LINHAS - 1; linha >= 0; linha--) {
    const alcance = linha >= 12 && linha < 17 ? 16 : 2;
    for (let coluna = -alcance; coluna <= alcance; coluna++) quadros.push([coluna * LADO, (linha - 22) * LADO]);
  }

  // acesa(n) diz se a leitura n foi feita.
  const desenhar = (acesa, atual, nova) => `<svg viewBox="-134 -182 268 364" aria-hidden="true">${
    quadros.map(([x, y], i) => {
      const n = i + 1;
      return `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" rx="2" data-n="${n}" class="${acesa(n) ? "luz" : "vidro"}${n === atual ? " atual" : ""}${n === nova ? " nova" : ""}"/>`;
    }).join("")}</svg>`;

  // Leitura do quadrado mais próximo de um toque no desenho.
  const maisPerto = (svg, clientX, clientY) => {
    const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
    const distancia = ([a, b]) => (a - x) ** 2 + (b - y) ** 2;
    return quadros.reduce((melhor, q, i) => distancia(q) < distancia(quadros[melhor]) ? i : melhor, 0) + 1;
  };
  return { desenhar, maisPerto, total: quadros.length };
})();
if (typeof module !== "undefined") module.exports = Cruz;
