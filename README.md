# Bíblia em 365 dias

App instalável pelo navegador (PWA), sem dependências. Bíblia católica, 73 livros.

- `docs/`: o app, publicado pelo GitHub Pages. Não precisa de compilação.
- `ferramentas/gerar.py`: gera o plano, os livros compactados e os lembretes a partir de `json/` do repositório github.com/revinsoftware/biblia-figueiredo (usado no commit 424a641).
- `ferramentas/regras.teste.cjs`: testes das regras (`node --test`).

Ao mudar qualquer arquivo de `docs/`, aumente `VERSAO` em `docs/sw.js`.

Texto: Bíblia Figueiredo, edição Toma e Lê (tomaele.com.br), CC BY 4.0. O crédito em Ajustes é obrigatório.
