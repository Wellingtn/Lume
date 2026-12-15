# ADR-001: Arquitetura do leitor de livros "Estante"

**Status:** Aceito
**Data:** 2026-12-14
**Decisores:** Wellington (dono do produto)

## Contexto

Queremos um leitor de livros desktop para **Linux** que:

- mostre uma biblioteca simples (botão **+** para importar, capas em retângulos, menu de 3 pontos com *mudar capa* / *excluir*);
- abra **PDF** e **EPUB**;
- tenha ferramentas de leitura: uma ou duas páginas, zoom com **minimapa** (livro inteiro + retângulo do trecho visível), anotações (caneta, marca-texto, riscar, borracha, post-it), desfazer/restaurar/limpar;
- tenha **animação opcional de página virando** ao clicar nas laterais do livro ou apertar **Espaço**.

Forças em jogo: renderização confiável de PDF e EPUB, funcionar offline, guardar arquivos e anotações localmente, e um time de uma pessoa mantendo o código.

## Decisão

**Electron + pdf.js + epub.js**, com o código da interface em HTML/CSS/JS puro (módulos ES, sem bundler).

- `main.js` (processo principal): janela, protocolo `app://` que serve a interface e os dados do usuário, diálogos de arquivo, cópia dos livros para `~/.config/Estante/`, persistência JSON da biblioteca e das anotações, e captura de tela da janela (`capturePage`) usada na animação de virada.
- `preload.js`: expõe uma API mínima (`window.estante`) via `contextBridge`; o renderer não tem acesso a Node.
- Renderer: `library.js` (estante), `reader/` (leitor, adaptadores PDF e EPUB, camada de anotações, virada de página, minimapa).

## Opções consideradas

### A: Electron + pdf.js + epub.js (escolhida)
| Dimensão | Avaliação |
|---|---|
| Complexidade | Média |
| Custo | Zero (tudo open-source) |
| Tamanho | ~100 MB instalado |
| Familiaridade | Alta (web) |

**Prós:** pdf.js e epub.js são os renderizadores mais maduros da web; Canvas/CSS 3D deixam a animação e o desenho simples; `capturePage` permite fotografar a página atual (inclusive EPUB, que vive num iframe) para a animação.
**Contras:** binário grande; consumo de memória maior que um app nativo.

### B: Tauri + pdf.js + epub.js
| Dimensão | Avaliação |
|---|---|
| Complexidade | Média-alta (Rust + WebKitGTK) |
| Tamanho | ~10 MB |

**Prós:** leve. **Contras:** WebKitGTK no Linux tem diferenças de renderização (3D transforms, workers de módulo); exige toolchain Rust; sem equivalente direto a `capturePage`.

### C: Python + PyQt6 + PyMuPDF
**Prós:** nativo, ótimo para PDF. **Contras:** EPUB exige outro motor (QtWebEngine), animações e camadas de anotação dão bem mais trabalho em QGraphicsView.

## Análise de trade-offs

O coração do produto é a experiência visual (virada de página, desenho por cima da página, minimapa). A plataforma web resolve isso com menos código e o Chromium embutido do Electron garante o mesmo comportamento em qualquer distro. Aceitamos o tamanho do binário em troca de previsibilidade.

## Consequências

- **Fica fácil:** novas ferramentas de anotação (são só traços normalizados 0–1 num canvas), temas, novos atalhos.
- **Fica difícil:** formatos fora de PDF/EPUB (MOBI/AZW precisariam de conversão).
- **Anotações em EPUB** são presas à posição (CFI) + modo de visualização; se o layout refluir (tamanho da janela muito diferente) elas podem não alinhar com o texto. PDF não tem esse problema.
- **Revisitar:** empacotamento (AppImage/.deb via electron-builder).
- **Versões fixadas:** Electron 38 (o instalador do Electron 39+ exige Node 22) e o build *legacy* do pdf.js 6 (o build moderno usa APIs de JS que o Chromium do Electron 38 ainda não tem).
- **Animação em EPUB:** o verso da folha aparece como papel em branco, porque o conteúdo novo vive num iframe que não dá para desenhar antes de aparecer. No PDF a folha mostra a página nova de verdade.

## Modelo de dados

```
~/.config/Estante/
  library.json            [{ id, title, author, format, file, cover, coverCustom, addedAt, lastOpened, progress }]
  books/<id>.pdf|.epub    cópia do arquivo importado
  covers/<id>.jpg         capa gerada ou escolhida
  notes/<id>.json         { position, double, pages: { <chave>: { strokes[], notes[] } } }
```

Traços: `{ tool: pen|highlighter|line, color, width, points: [[x,y]…] }` com coordenadas normalizadas à página — por isso o zoom não distorce nada.

## Itens de ação

1. [x] Esqueleto Electron com protocolo `app://` e API do preload
2. [x] Estante: importar (botão + e arrastar-e-soltar), capas, menu de 3 pontos
3. [x] Leitor PDF/EPUB, uma ou duas páginas, virada animada
4. [x] Zoom com minimapa; ferramentas de anotação com desfazer/refazer/restaurar/limpar
5. [x] Logo (livro aberto com folha virando) na janela, estante, leitor e atalho do menu
6. [ ] Empacotar como AppImage
