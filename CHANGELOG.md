# Histórico de versões

## 1.0.1 — 2026-12-14

- A animação de página virando agora também funciona com zoom (se estiver ativada).
- A virada nunca trava: se a janela estiver coberta ou minimizada, a página vira sem animação.
- Desenhar logo depois de virar a página não perde mais o primeiro traço.
- Instaladores: `.deb` (Ubuntu/Debian) e AppImage, gerados com `npm run dist`.
- Versão para Windows (instalador e portátil), gerada pelo GitHub Actions.

## 1.0.0 — 2026-12-14

Primeira versão.

**Estante**
- Botão + e arrastar-e-soltar para adicionar PDF e EPUB.
- Capas geradas do próprio livro (ou desenhadas, quando o livro não tem capa).
- Menu de 3 pontos: mudar capa, usar capa original, renomear, excluir.
- Progresso de leitura em cada livro.

**Leitor**
- Uma ou duas páginas (capa sozinha à direita).
- Animação de página virando (opcional, respeita "reduzir movimento"): clique na lateral, Espaço, setas ou rolagem.
- Zoom de 50% a 400% com minimapa clicável.
- Caneta, marca-texto, riscar, borracha, post-it; desfazer, refazer, restaurar e limpar página.
- Posição, modo de páginas e anotações salvos automaticamente.

**Outros**
- Logo de livro aberto; atalho para o menu de aplicativos do Linux.
- Autoteste (`npm run selftest`) que abre o app de verdade e tira prints.
