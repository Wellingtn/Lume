# Histórico de versões

## 1.3.0 — 2026-12-20

- **Atualização automática**: ao abrir, o Lume procura versão nova e mostra um aviso. No instalador do Windows, AppImage e .deb baixa e instala sozinho (com reinício); no portátil abre a página de download.

## 1.2.0 — 2026-12-20

- **Leitura**: página nova com tempo total de leitura e tempo médio por página em destaque, metas (minutos por dia, livros no ano), sequência de dias, últimos 14 dias, gráfico de ritmo (minutos × páginas, comparado a um leitor típico) e números por livro.
- **Meta por livro**: terminar até uma data; o card mostra se está no ritmo e quanto ler por dia.
- No leitor, a meta de hoje aparece como uma barrinha discreta no rodapé.
- Autoteste usa um perfil separado, para as preferências do usuário (como o abajur ligado) não atrapalharem.

## 1.1.0 — 2026-12-20

- **Novo nome: Lume**, com um ícone novo, minimalista (livro aberto em linha).
- **Visual novo**, mais próximo dos apps da Apple: fundo claro, fonte do sistema, azul só no que é clicável.
  - Biblioteca com barra lateral (Lendo agora, Tudo, Não iniciados, Concluídos, PDF, EPUB), busca, ordem e "Continuar lendo".
  - Leitor sem moldura: barra leve em cima e ferramentas numa barra flutuante embaixo.
- **Modo escuro**: segue o sistema, ou escolha em Aparência. No EPUB a página também fica escura.
- Quem já usava o app continua com os mesmos livros e anotações.

- Botão **Luz** no leitor, para ler à noite com pouca luz:
  - **Leitura focada**: a tela toda escurece e um círculo de luz quente, como um abajur, segue o mouse. Tamanho e intensidade do escuro ficam na lateral (atalhos `A`, `[` e `]`).
  - **Foco no livro**: desfoca e apaga o resto da tela; só o livro fica iluminado (atalho `F`). A barra e as ferramentas voltam ao passar o mouse.
- A página virando com o abajur ligado não fica escurecida duas vezes.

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
