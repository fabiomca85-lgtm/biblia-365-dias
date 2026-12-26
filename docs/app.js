{
  const R = Regras;
  const TESTE = document.documentElement.hasAttribute("data-teste");
  const CHAVE = "biblia365";
  const GATILHOS = ["Depois do café", "No ônibus ou no trem", "Depois do almoço", "Antes de dormir"];
  const HORAS = Array.from({ length: 38 }, (_, i) => `${String(5 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
  const tela = document.getElementById("tela"), menu = document.getElementById("menu"), aviso = document.getElementById("aviso");
  const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let plano, livros, capitulos, estado = { lidas: {} }, vista = "hoje", aberta = null, nuvem = null, relogio, desfazer = null, nova = null;

  const el = (tag, props = {}, ...filhos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
    return e;
  };
  const botao = (texto, classe, onclick) => el("button", { type: "button", className: classe, onclick }, texto);
  const hoje = () => R.chave(new Date());
  const porExtenso = dia => new Date(dia + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const avisar = texto => { aviso.textContent = texto; clearTimeout(relogio); relogio = setTimeout(() => aviso.textContent = "", 4000); };

  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
  const usar = dados => {
    const lidas = R.validar(dados);
    if (lidas) estado = { ...dados, lidas, novenas: Oracoes.validar(dados.novenas) };
  };
  const salvar = () => {
    estado.em = Date.now();
    let ok = false;
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); ok = true; } catch { /* tratado abaixo */ }
    if (nuvem) nuvem.set(JSON.parse(JSON.stringify(estado))).catch(() => ok || avisar("Não foi possível guardar o progresso."));
    else if (!ok) avisar("Não foi possível guardar o progresso neste aparelho.");
  };

  const marcar = (n, dia) => {
    desfazer = nova = n;
    estado.lidas[n] = dia;
    salvar();
    ir("hoje");
  };
  const desmarcar = n => { delete estado.lidas[n]; desfazer = null; salvar(); };

  const aparencia = () => {
    if (estado.tema) document.documentElement.dataset.theme = estado.tema;
    document.documentElement.style.setProperty("--letra", `${estado.letra || 20}px`);
  };

  // Telas por onde a pessoa passou, para o botão Voltar. Abrir uma aba esvazia a lista.
  let caminho = [];
  const ir = (nome, n = null, trocar = false) => {
    if (n === null) caminho = [];
    else if (!trocar) caminho.push([vista, aberta, scrollY]);
    vista = nome; aberta = n; aviso.textContent = "";
    desenhar();
    scrollTo(0, 0);
    tela.focus({ preventScroll: true });
  };

  const voltar = () => {
    const [nome, n, altura] = caminho.pop() || [vista === "leitura" ? "hoje" : vista, null, 0];
    ir(nome, n, true);
    scrollTo(0, altura);
  };
  const botaoVoltar = () => {
    const b = botao("Voltar", "voltar", voltar);
    b.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.500 5-7 7 7 7"/></svg>');
    return b;
  };

  const desenhar = () => {
    if (!plano) return;
    aparencia();
    const nome = estado.gatilho ? vista : "inicio";
    menu.hidden = nome === "inicio";
    for (const b of menu.children) b.dataset.ir === (nome === "leitura" ? "hoje" : nome) ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current");
    tela.className = nome;
    tela.replaceChildren(...telas[nome]().filter(Boolean));
  };

  const escolhaGatilho = aoMudar => GATILHOS.map(g => el("label", { className: "opcao" }, g,
    el("input", { type: "radio", name: "gatilho", value: g, checked: g === (estado.gatilho || GATILHOS[0]), onchange: () => aoMudar?.(g) })));

  const guiaInstalar = () => !TESTE && !instalado && el("div", { className: "nota" },
    el("p", {}, el("b", {}, "Instale antes de começar")),
    el("p", {}, iphone
      ? "No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. Abra o app pelo ícone novo, porque o progresso marcado aqui no Safari não passa para ele."
      : "No menu do navegador, toque em Instalar app ou Adicionar à tela inicial."));

  const campo = (acesa, atual) => {
    const faixa = el("div", { className: "campo" });
    faixa.innerHTML = Cruz.desenhar(acesa, atual, nova);
    nova = null;
    return faixa;
  };
  const faixaTitulo = texto => el("div", { className: "campo" }, el("h1", {}, texto));

  const titulos = trechos => trechos.map(t => el("h1", {}, R.nomeTrecho(t, livros)));

  const nomeCapitulo = (livro, cap) => `${livro === "PSA" ? "Salmo" : livros[livro]} ${cap}`;

  const botaoLetra = () => Object.assign(botao("Aa", "", () => {
    const tamanhos = [18, 20, 23, 27];
    estado.letra = tamanhos[(tamanhos.indexOf(estado.letra || 20) + 1) % tamanhos.length];
    salvar(); aparencia();
  }), { ariaLabel: "Mudar o tamanho da letra" });

  const textoDe = trechos => {
    const texto = el("div", { className: "texto" }, el("p", {}, "Abrindo o texto…"));
    const mostrar = async () => {
      try {
        const partes = await Promise.all(trechos.map(async t => [t, await abrirLivro(t[0])]));
        texto.replaceChildren(...partes.flatMap(([[livro, a, b], caps]) =>
          caps.slice(a - 1, b).flatMap((versos, i) => {
            const cap = a + i;
            const outro = livro === "PSA" && R.salmoAtual(cap) !== String(cap) && `Salmo ${R.salmoAtual(cap)} em muitas Bíblias`;
            return [el("h2", { id: `${livro}-${cap}` }, nomeCapitulo(livro, cap), outro && el("small", {}, outro)),
              ...versos.map(([v, t]) => el("p", {}, el("sup", {}, String(v)), t))];
          })));
      } catch {
        texto.replaceChildren(el("p", {}, "O texto não abriu. Verifique a internet e tente de novo."), botao("Tentar de novo", "fraco", mostrar));
      }
    };
    mostrar();
    return texto;
  };

  const telas = {
    inicio: () => [
      campo(() => true),
      el("h1", {}, "Quando você vai ler?"),
      el("p", {}, "Escolha algo que você já faz todo dia. São cerca de 13 minutos, e cada leitura preenche uma parte da cruz."),
      guiaInstalar(),
      ...escolhaGatilho(),
      botao("Começar a leitura 1", "forte", () => {
        estado.gatilho = tela.querySelector("[name=gatilho]:checked").value;
        salvar();
        navigator.storage?.persist?.().catch(() => {});
        ir("hoje");
      }),
    ],

    hoje: () => {
      const dia = hoje(), n = R.proxima(estado.lidas), feitas = Object.keys(estado.lidas).length;
      const jaLeu = Object.values(estado.lidas).includes(dia);
      const seq = R.sequencia(estado.lidas, dia);
      const cruz = campo(i => i in estado.lidas, n);
      if (!n) return [cruz, el("p", { className: "num" }, "365 de 365"), el("h1", {}, "Você leu a Bíblia inteira"),
        el("p", {}, "Para ler de novo, abra Ajustes e toque em Recomeçar do zero.")];
      const [minutos, trechos] = plano[n - 1];
      const ontem = R.somar(dia, -1);
      const parou = feitas && !jaLeu && !seq.dias;
      return [
        cruz,
        el("p", { className: "num" }, jaLeu ? `Leitura de hoje feita. Próxima: ${n} de 365` : `Leitura ${n} de 365`),
        ...titulos(trechos),
        el("p", {}, `Cerca de ${minutos} minutos, ${estado.gatilho[0].toLowerCase()}${estado.gatilho.slice(1)}`),
        parou && el("p", {}, `Bom te ver de novo. Você já leu ${feitas} de 365.`),
        el("div", { className: "par" }, botao(jaLeu ? "Ler mais uma" : "Abrir leitura", "forte", () => ir("leitura", n)),
          !jaLeu && botao("Li hoje", "fraco", () => marcar(n, dia))),
        jaLeu && desfazer && desfazer in estado.lidas && botao("Desfazer a última marcação", "elo meio", () => { desmarcar(desfazer); desenhar(); }),
        feitas > 0 && !Object.values(estado.lidas).includes(ontem) &&
          botao("Li ontem e não marquei", "elo meio", () => { marcar(n, ontem); avisar("Leitura de ontem marcada."); }),
        el("div", { className: "dois" },
          el("div", {}, el("b", {}, `${seq.dias} ${seq.dias === 1 ? "dia" : "dias"}`), "de sequência"),
          el("div", {}, el("b", {}, `${seq.folgas} ${seq.folgas === 1 ? "folga" : "folgas"}`), "em 7 dias")),
        el("p", {}, `Lendo todo dia, você termina em ${porExtenso(R.termino(estado.lidas, dia))}.`),
      ];
    },

    leitura: () => {
      const n = aberta, [, trechos] = plano[n - 1];
      const texto = textoDe(trechos);
      const lida = n in estado.lidas;
      return [
        el("div", { className: "barra" }, botaoVoltar(), el("span", {}, `Leitura ${n}`), botaoLetra()),
        el("div", { className: "saltos" }, ...trechos.map(t => botao(R.nomeTrecho(t, livros), "elo",
          () => document.getElementById(`${t[0]}-${t[1]}`)?.scrollIntoView()))),
        texto,
        lida ? botao("Marcar como não lida", "fraco", () => { desmarcar(n); ir("progresso"); })
          : botao("Li hoje", "forte", () => marcar(n, hoje())),
      ];
    },

    // aberta: null mostra os livros, [livro] os capítulos e [livro, cap] o texto.
    biblia: () => {
      const codigos = Object.keys(livros), [livro, cap] = aberta || [];
      if (!livro) {
        const grade = lista => el("div", { className: "livros" }, ...lista.map(l => botao(livros[l], "",
          () => ir("biblia", capitulos[l] === 1 ? [l, 1] : [l]))));
        const novo = codigos.indexOf("MAT");
        return [
          faixaTitulo("Bíblia"),
          el("p", {}, "Leia o que quiser. Isso não altera o seu plano."),
          estado.ultimo && botao(`Continuar em ${nomeCapitulo(...estado.ultimo)}`, "forte", () => ir("biblia", estado.ultimo)),
          el("h2", {}, "Antigo Testamento"), grade(codigos.slice(0, novo)),
          el("h2", {}, "Novo Testamento"), grade(codigos.slice(novo)),
        ];
      }
      if (!cap) return [
        el("div", { className: "barra" }, botaoVoltar()),
        el("h1", {}, livros[livro]),
        el("div", { className: "caps" }, ...Array.from({ length: capitulos[livro] }, (_, i) =>
          Object.assign(botao(String(i + 1), "", () => ir("biblia", [livro, i + 1])), { ariaLabel: nomeCapitulo(livro, i + 1) }))),
      ];
      if (String(estado.ultimo) !== String(aberta)) { estado.ultimo = [livro, cap]; salvar(); }
      const i = codigos.indexOf(livro);
      const antes = cap > 1 ? [livro, cap - 1] : i > 0 && [codigos[i - 1], capitulos[codigos[i - 1]]];
      const depois = cap < capitulos[livro] ? [livro, cap + 1] : i < codigos.length - 1 && [codigos[i + 1], 1];
      return [
        el("div", { className: "barra" }, botaoVoltar(), botaoLetra()),
        textoDe([[livro, cap, cap]]),
        el("div", { className: "par iguais" },
          antes && botao(nomeCapitulo(...antes), "fraco", () => ir("biblia", antes, true)),
          depois && botao(nomeCapitulo(...depois), "fraco", () => ir("biblia", depois, true))),
      ];
    },

    // aberta: null mostra a lista, "terco" o terço e um id a oração ou a novena.
    oracoes: () => {
      const barra = () => el("div", { className: "barra" }, botaoVoltar(), botaoLetra());
      const rezar = linhas => el("div", { className: "texto" }, ...linhas.map(l =>
        l[0] === "(" ? el("p", { className: "instrucao" }, l.slice(1, -1)) : el("p", {}, l)));
      const oracao = Oracoes.lista.find(o => o[0] === aberta), novena = Oracoes.novenas.find(o => o[0] === aberta);

      if (oracao) return [barra(), el("h1", {}, oracao[1]), rezar(oracao[2])];

      if (aberta === "terco") {
        const doDia = Oracoes.doDia[new Date().getDay()];
        const misterios = el("ol", { className: "misterios" });
        const mostrar = nome => misterios.replaceChildren(...Oracoes.misterios[nome].map(m => el("li", {}, m)));
        mostrar(doDia);
        return [
          barra(), el("h1", {}, "Santo Terço"),
          el("label", { className: "linha" }, "Mistérios", el("select", { id: "misterios", onchange: e => mostrar(e.target.value) },
            ...Object.keys(Oracoes.misterios).map(m => el("option", { value: m, selected: m === doDia }, m === doDia ? `${m} (hoje)` : m)))),
          misterios,
          el("h2", {}, "Como rezar"),
          el("ol", { className: "misterios" },
            el("li", {}, "Faça o Sinal da Cruz e reze o Creio."),
            el("li", {}, "Reze um Pai-Nosso, três Ave-Marias e um Glória ao Pai."),
            el("li", {}, "Em cada um dos cinco mistérios, reze um Pai-Nosso, dez Ave-Marias, um Glória ao Pai e Ó meu Jesus."),
            el("li", {}, "Termine com a Salve-Rainha.")),
          el("h2", {}, "Textos"),
          el("div", { className: "livros" }, ...["sinal", "credo", "pai", "ave", "gloria", "jesus", "salve"].map(id =>
            botao(Oracoes.lista.find(o => o[0] === id)[1], "", () => ir("oracoes", id)))),
        ];
      }

      if (novena) {
        const [id, nome, sobre, linhas] = novena, dias = estado.novenas?.[id] || [], dia = hoje();
        const rezou = dias.includes(dia), fim = dias.length === 9;
        const guardar = lista => { estado.novenas = { ...estado.novenas, [id]: lista }; salvar(); desenhar(); };
        return [
          barra(), el("h1", {}, nome), el("p", {}, sobre),
          el("ol", { className: "nove", ariaLabel: `${dias.length} de 9 dias rezados` }, ...Array.from({ length: 9 }, (_, i) =>
            el("li", { className: i < dias.length ? "feito" : i === dias.length && !rezou ? "agora" : "" }, String(i + 1)))),
          el("p", {}, fim ? "Você completou os nove dias." : rezou ? `Dia ${dias.length} rezado. Volte amanhã para o dia ${dias.length + 1}.` : `Dia ${dias.length + 1} de 9`),
          rezar([...linhas, "(Termine com um Pai-Nosso, uma Ave-Maria e um Glória ao Pai.)"]),
          !fim && !rezou && botao("Rezei hoje", "forte", () => { guardar([...dias, dia]); scrollTo(0, 0); }),
          rezou && botao("Desfazer a marcação de hoje", "elo meio", () => guardar(dias.filter(d => d !== dia))),
          fim && botao("Começar de novo", "fraco", () => { guardar([]); scrollTo(0, 0); }),
        ];
      }

      const andamento = id => {
        const feitos = estado.novenas?.[id]?.length;
        return feitos ? (feitos === 9 ? "Completa" : `${feitos} de 9 dias`) : null;
      };
      return [
        faixaTitulo("Orações"),
        botao("Rezar o Santo Terço", "forte", () => ir("oracoes", "terco")),
        el("h2", {}, "Novenas"),
        el("p", {}, "Nove dias seguidos de oração por uma intenção. O app marca os dias para você."),
        el("div", { className: "lista" }, ...Oracoes.novenas.map(([id, nome, sobre]) => {
          const b = botao(nome, "", () => ir("oracoes", id));
          b.append(el("small", {}, andamento(id) || sobre));
          return b;
        })),
        ...Oracoes.grupos.flatMap(([titulo, lista]) => [el("h2", {}, titulo),
          el("div", { className: "livros" }, ...lista.map(([id, nome]) => botao(nome, "", () => ir("oracoes", id))))]),
      ];
    },

    progresso: () => {
      const feitas = Object.keys(estado.lidas).length, atual = R.proxima(estado.lidas);
      const cruz = campo(n => n in estado.lidas, atual);
      const resumo = el("p", {});
      const numero = el("input", { id: "numero", type: "number", inputMode: "numeric", min: 1, max: R.TOTAL, value: atual || R.TOTAL });
      const resumir = () => {
        const n = +numero.value, dia = plano[n - 1];
        resumo.textContent = dia ? `${dia[1].map(t => R.nomeTrecho(t, livros)).join(", ")}${n in estado.lidas ? ", já lida" : ""}` : "";
      };
      numero.oninput = resumir;
      cruz.onclick = e => { numero.value = Cruz.maisPerto(cruz.firstChild, e.clientX, e.clientY); resumir(); };
      resumir();
      const abrir = () => {
        const n = +numero.value;
        if (Number.isInteger(n) && n >= 1 && n <= R.TOTAL) ir("leitura", n);
        else avisar("Digite um número de 1 a 365.");
      };
      numero.onkeydown = e => e.key === "Enter" && abrir();
      return [
        cruz,
        el("h1", {}, feitas === 1 ? "1 leitura feita" : `${feitas} leituras feitas`),
        el("p", {}, `Faltam ${R.TOTAL - feitas}. A cruz se completa da base ao topo.`),
        el("div", { className: "linha" }, el("label", { htmlFor: "numero" }, "Leitura"), numero, botao("Abrir", "fraco", abrir)),
        resumo,
        el("p", {}, "Toque na cruz ou digite um número. Abra a leitura para reler o texto ou corrigir a marcação."),
      ];
    },

    ajustes: () => {
      const codigo = el("textarea", { id: "codigo", ariaLabel: "Código do progresso", placeholder: "Cole aqui o código copiado" });
      const tema = el("select", { id: "tema", onchange: e => {
        estado.tema = e.target.value; salvar();
        if (!estado.tema) delete document.documentElement.dataset.theme;
        aparencia();
      } }, ...[["", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([v, t]) => el("option", { value: v, selected: v === (estado.tema || "") }, t)));
      const lembrete = el("a", { className: "elo" }, "Adicionar ao calendário");
      const apontar = () => lembrete.href = `lembrete/${(estado.hora || "07:00").replace(":", "")}.ics`;
      apontar();
      const hora = el("select", { id: "hora", onchange: e => { estado.hora = e.target.value; salvar(); apontar(); } },
        ...HORAS.map(h => el("option", { value: h, selected: h === (estado.hora || "07:00") }, h)));
      let certeza = false;
      return [
        faixaTitulo("Ajustes"),
        el("h2", {}, "Quando você lê"),
        ...escolhaGatilho(g => { estado.gatilho = g; salvar(); }),
        el("h2", {}, "Lembrete diário"),
        !TESTE && el("label", { className: "linha" }, "Horário", hora),
        !TESTE && el("p", {}, lembrete),
        el("p", {}, TESTE ? "Nesta versão de teste, use o alarme do celular: abra o Relógio, crie um alarme e escolha repetir todos os dias."
          : "O aviso vem do calendário do celular. Se não abrir, crie um alarme no Relógio e escolha repetir todos os dias."),
        el("label", { className: "linha" }, "Aparência", tema),
        el("h2", {}, "Cópia de segurança"),
        el("p", {}, "Copie o código e guarde em uma nota. Para recuperar, cole o código e toque em Restaurar."),
        codigo,
        botao("Copiar meu progresso", "fraco", async () => {
          codigo.value = JSON.stringify({ app: CHAVE, lidas: estado.lidas, novenas: estado.novenas });
          codigo.select();
          try { await navigator.clipboard.writeText(codigo.value); avisar("Código copiado."); }
          catch { avisar("Copie o código selecionado."); }
        }),
        botao("Restaurar", "fraco", () => {
          let lidas = null, novenas;
          try { const dados = JSON.parse(codigo.value); lidas = R.validar(dados); novenas = Oracoes.validar(dados?.novenas); } catch { /* tratado abaixo */ }
          if (!lidas) return avisar("Este código não é válido. Copie de novo, inteiro.");
          estado.lidas = { ...lidas, ...estado.lidas };
          estado.novenas = { ...novenas, ...estado.novenas };
          salvar(); avisar("Progresso restaurado.");
        }),
        el("h2", {}, "Recomeçar"),
        botao("Recomeçar do zero", "fraco", e => {
          if (!certeza) { certeza = true; e.target.textContent = "Toque de novo para apagar o progresso"; return; }
          estado.lidas = {}; delete estado.ultimo; desfazer = null; salvar(); ir("hoje");
        }),
        el("h2", {}, "Sobre o texto"),
        el("p", {}, "Bíblia Figueiredo, edição Toma e Lê (", el("a", { href: "https://tomaele.com.br" }, "tomaele.com.br"),
          "). Tradução do Pe. António Pereira de Figueiredo, estabelecida pelo Toma e Lê a partir das edições de 1782, 1828, 1885 e 1950. ",
          el("a", { href: "https://creativecommons.org/licenses/by/4.0/deed.pt-br" }, "Licença CC BY 4.0"), "."),
        el("p", {}, "São os 73 livros, na numeração da Vulgata. Esta edição digital ainda não tem aprovação eclesiástica própria, e parte dos versículos segue em conferência."),
        el("p", {}, "As orações são textos tradicionais, comparados com páginas católicas. Algumas palavras mudam de uma edição para outra."),
        el("p", {}, "Letra dos títulos: Grenze, da Omnibus-Type, licença SIL OFL 1.1."),
      ];
    },
  };

  const guardados = {};
  const abrirLivro = livro => guardados[livro] ??= (async () => {
    const resposta = await fetch(TESTE ? `biblia/${livro}.json` : `biblia/${livro}.bin`);
    if (!resposta.ok) throw new Error(resposta.status);
    const bytes = new Uint8Array(await resposta.arrayBuffer());
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(bytes));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
  })().catch(erro => { delete guardados[livro]; throw erro; });

  // Só na versão de teste, publicada no Claude: guarda o progresso na página.
  const ligarNuvem = async () => {
    const db = await window.claude?.use?.("db");
    if (!db) return;
    const doc = db.doc("progresso/leitor"), foto = await doc.get();
    if (foto.exists && (foto.data().em || 0) > (estado.em || 0)) { usar(foto.data()); if (vista !== "leitura") desenhar(); }
    nuvem = doc;
    if (estado.em && (!foto.exists || estado.em > (foto.data().em || 0))) salvar();
  };

  menu.onclick = e => { const b = e.target.closest("[data-ir]"); if (b) ir(b.dataset.ir); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && vista === "hoje" && estado.gatilho) desenhar(); });

  usar(ler());
  fetch("plano.json").then(r => r.json()).then(d => { ({ plano, livros } = d);
    capitulos = {};
    for (const [, trechos] of plano) for (const [l, , b] of trechos) capitulos[l] = Math.max(capitulos[l] || 0, b);
    if (!Array.isArray(estado.ultimo) || !(estado.ultimo[1] <= capitulos[estado.ultimo[0]])) delete estado.ultimo;
    desenhar();
  })
    .catch(() => tela.replaceChildren(el("p", {}, "O app não abriu. Verifique a internet e tente de novo.")));
  if (TESTE) ligarNuvem().catch(() => {});
  else navigator.serviceWorker?.register("sw.js").catch(() => {});
}
