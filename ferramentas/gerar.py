"""Gera o plano de 365 leituras, os livros compactados e os lembretes.

Uso: python3 -I gerar.py <pasta json da biblia-figueiredo> <pasta do site> <plano.csv>
"""
import csv
import gzip
import json
import re
import sys
from pathlib import Path

DIAS = 365
PALAVRAS_POR_MINUTO = 180
PALAVRA = re.compile(r"[^\W\d_]+(?:[-'’][^\W\d_]+)*")


def dividir(itens, metas):
    """Divide itens, em ordem, em len(metas) blocos, perto das metas de palavras."""
    n, soma = len(itens), [0]
    for item in itens:
        soma.append(soma[-1] + item[2])
    infinito = float("inf")
    anterior, escolhas = [0] + [infinito] * n, []
    for j, meta in enumerate(metas):
        atual, escolha = [infinito] * (n + 1), [0] * (n + 1)
        for i in range(j + 1, n - (len(metas) - j - 1) + 1):
            for k in range(i - 1, max(j - 1, i - 16), -1):
                custo = anterior[k] + (soma[i] - soma[k] - meta) ** 2
                if custo < atual[i]:
                    atual[i], escolha[i] = custo, k
        escolhas.append(escolha)
        anterior = atual
    if anterior[n] == infinito:
        raise SystemExit("Não foi possível dividir os capítulos.")
    blocos, i = [], n
    for escolha in reversed(escolhas):
        blocos.append(itens[escolha[i]:i])
        i = escolha[i]
    return blocos[::-1]


def trechos(capitulos):
    """[(GEN,1),(GEN,2)] vira [[GEN,1,2]]."""
    saida = []
    for livro, cap, _ in capitulos:
        if saida and saida[-1][0] == livro and saida[-1][2] == cap - 1:
            saida[-1][2] = cap
        else:
            saida.append([livro, cap, cap])
    return saida


def main():
    origem, site, saida_csv = map(Path, sys.argv[1:4])
    livros = json.loads((origem / "livros.json").read_text("utf-8"))
    capitulos = []
    for info in livros:
        livro = json.loads((origem / f"{info['livro']}.json").read_text("utf-8"))
        texto = []
        for numero, cap in enumerate(livro["capitulos"], 1):
            versos = cap["versiculos"]
            assert cap["cap"] == numero, (info["livro"], numero)
            assert all(v["texto"].strip() for v in versos), (info["livro"], numero)
            texto.append([[v["v"], v["texto"]] for v in versos])
            palavras = sum(len(PALAVRA.findall(v["texto"])) for v in versos)
            capitulos.append((info["livro"], numero, palavras))
        dados = json.dumps(texto, ensure_ascii=False, separators=(",", ":")).encode()
        (site / "biblia" / f"{info['livro']}.bin").write_bytes(gzip.compress(dados, 9, mtime=0))

    codigos = [x["livro"] for x in livros]
    novo = set(codigos[codigos.index("MAT"):])
    salmos = [c for c in capitulos if c[0] == "PSA"]
    nt = [c for c in capitulos if c[0] in novo]
    at = [c for c in capitulos if c[0] not in novo and c[0] != "PSA"]
    dias_salmos = [d for d in range(1, DIAS + 1) if d % 7 in (6, 0) or d == DIAS]
    dias_nt = [d for d in range(1, DIAS + 1) if d not in dias_salmos]
    assert len(dias_nt) == len(nt)

    trilha = {d: [c] for d, c in zip(dias_nt, nt)}
    media = sum(c[2] for c in salmos) / len(dias_salmos)
    trilha.update(zip(dias_salmos, dividir(salmos, [media] * len(dias_salmos))))
    alvo = sum(c[2] for c in capitulos) / DIAS
    antigo = dividir(at, [alvo - sum(c[2] for c in trilha[d]) for d in range(1, DIAS + 1)])

    plano, vistos = [], []
    for dia in range(1, DIAS + 1):
        lidos = antigo[dia - 1] + trilha[dia]
        vistos += [c[:2] for c in lidos]
        minutos = round(sum(c[2] for c in lidos) / PALAVRAS_POR_MINUTO)
        plano.append([minutos, trechos(antigo[dia - 1]) + trechos(trilha[dia])])
    assert sorted(vistos) == sorted(c[:2] for c in capitulos) and len(set(vistos)) == len(vistos)

    nomes = {x["livro"]: x["nome"] for x in livros}
    (site / "plano.json").write_text(
        json.dumps({"livros": nomes, "plano": plano}, ensure_ascii=False, separators=(",", ":")), "utf-8")

    with saida_csv.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["Leitura", "Trechos (numeração da Vulgata)", "Minutos"])
        for dia, (minutos, ts) in enumerate(plano, 1):
            w.writerow([dia, "; ".join(f"{nomes[l]} {a}" if a == b else f"{nomes[l]} {a}–{b}" for l, a, b in ts), minutos])

    for meia in range(10, 48):
        h, m = divmod(meia * 30, 60)
        linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Biblia em 365 dias//PT-BR", "BEGIN:VEVENT",
                  f"UID:leitura-{h:02}{m:02}@biblia365", "DTSTAMP:20261226T000000Z",
                  f"DTSTART:20261226T{h:02}{m:02}00", "DURATION:PT15M", "RRULE:FREQ=DAILY",
                  "SUMMARY:Leitura da Bíblia", "DESCRIPTION:Abra o app e leia a leitura de hoje.",
                  "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Leitura da Bíblia", "TRIGGER:PT0M",
                  "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""]
        (site / "lembrete" / f"{h:02}{m:02}.ics").write_bytes("\r\n".join(linhas).encode())

    mins = sorted(p[0] for p in plano)
    print("capítulos", len(vistos), "palavras/dia", round(alvo), "minutos: mín", mins[0], "mediana", mins[182], "máx", mins[-1])
    print("AT sem Salmos", len(at), "NT", len(nt), "Salmos", len(salmos))
    print("bíblia compactada", sum(p.stat().st_size for p in (site / "biblia").glob("*.bin")), "bytes")
    for d in (*range(1, 9), 48, 365):
        print(d, plano[d - 1])


main()
