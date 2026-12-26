// Regras do plano, sem tela e sem armazenamento. "lidas" é {numero: "AAAA-MM-DD"},
// com data vazia quando a leitura foi marcada sem contar para a sequência.
const Regras = (() => {
  const TOTAL = 365;
  const FOLGAS = 2;

  const chave = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const somar = (dia, n) => {
    const [a, m, d] = dia.split("-").map(Number);
    return chave(new Date(a, m - 1, d + n, 12));
  };

  const proxima = lidas => {
    for (let n = 1; n <= TOTAL; n++) if (!(n in lidas)) return n;
    return null;
  };

  // Até 2 dias sem ler em 7 dias corridos são folgas; o terceiro encerra a sequência.
  const sequencia = (lidas, hoje) => {
    const dias = new Set(Object.values(lidas).filter(d => d && d <= hoje));
    if (!dias.size) return { dias: 0, folgas: FOLGAS };
    let conta = 0, faltas = [];
    for (let dia = [...dias].sort()[0]; dia <= hoje; dia = somar(dia, 1)) {
      const limite = somar(dia, -6);
      faltas = faltas.filter(f => f >= limite);
      if (dias.has(dia)) conta++;
      else if (conta && dia < hoje) {
        faltas.push(dia);
        if (faltas.length > FOLGAS) { conta = 0; faltas = []; }
      }
    }
    return { dias: conta, folgas: FOLGAS - faltas.length };
  };

  const termino = (lidas, hoje) => {
    const faltam = TOTAL - Object.keys(lidas).length;
    return somar(hoje, Object.values(lidas).includes(hoje) ? faltam : faltam - 1);
  };

  // Salmos da Vulgata na numeração usada pela maioria das Bíblias atuais.
  const salmoAtual = n => {
    if (n < 9 || n > 147) return String(n);
    if (n === 9) return "9 e 10";
    if (n === 113) return "114 e 115";
    if (n === 114 || n === 115) return "116";
    if (n === 146 || n === 147) return "147";
    return String(n + 1);
  };

  const nomeTrecho = ([livro, a, b], livros) => {
    const nome = livro === "PSA" && a === b ? "Salmo" : livros[livro];
    return `${nome} ${a}${a === b ? "" : (b === a + 1 ? " e " : " a ") + b}`;
  };

  const validar = dados => {
    if (!dados || typeof dados.lidas !== "object" || !dados.lidas) return null;
    const lidas = {};
    for (const [n, d] of Object.entries(dados.lidas))
      if (/^\d+$/.test(n) && +n >= 1 && +n <= TOTAL) lidas[+n] = /^\d{4}-\d\d-\d\d$/.test(d) ? d : "";
    return lidas;
  };

  return { TOTAL, chave, somar, proxima, sequencia, termino, salmoAtual, nomeTrecho, validar };
})();
if (typeof module !== "undefined") module.exports = Regras;
