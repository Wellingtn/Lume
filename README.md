<p align="center"><img src="src/assets/logo.svg" width="128" alt="Logo da Estante"></p>

# Estante 1.0.1

Leitor de livros **PDF** e **EPUB** para Linux, com anotações e página virando.

## Rodar

```bash
npm install
npm start
```

Precisa de Node 18 ou mais novo. Para colocar no menu de aplicativos, com o logo: `./scripts/instalar-atalho.sh`.

## Estante
- **+** adiciona livros (ou arraste os arquivos para a janela).
- A bolinha com 3 pontos em cada capa abre: mudar capa, usar capa original, renomear, excluir.
- Clique na capa para ler.

## Leitor
| Ação | Como |
|---|---|
| Avançar / voltar | clique na metade direita / esquerda do livro, `Espaço` / `Shift+Espaço`, setas, rolagem do mouse |
| Uma ou duas páginas | botões no topo ou `D` |
| Zoom | `+` `−` `0`, `Ctrl`+rolagem; com zoom aparece o minimapa (clique/arraste nele para mover) |
| Ferramentas | Navegar `V`, Caneta `P`, Marca-texto `H`, Riscar `L`, Borracha `E`, Post-it `N` |
| Histórico | Desfazer `Ctrl+Z`, Refazer `Ctrl+Y`, Restaurar (traz de volta o que foi limpo), Limpar página |
| Tela cheia | `F11` |
| Voltar à estante | `Esc` |

A animação da página pode ser desligada no topo (e fica desligada se o sistema pedir menos movimento).

## Dados
Ficam em `~/.config/Estante/` (cópia dos livros, capas, anotações).

## Teste automático
```bash
npm run selftest -- caminho/livro.pdf caminho/livro.epub
```
Abre o app, vira páginas, desenha e salva prints em `scripts/shots/`. Use `ESTANTE_DATA=/outra/pasta` para não mexer na sua estante.

Logo: [src/assets/logo.svg](src/assets/logo.svg) (ícone) e [src/assets/logo-mark.svg](src/assets/logo-mark.svg) (só o livro); PNGs de 16 a 512 px em `src/assets/icons/`.

Histórico de versões: [CHANGELOG.md](CHANGELOG.md) · Arquitetura e decisões: [docs/ADR-001-arquitetura.md](docs/ADR-001-arquitetura.md) · Design: [docs/design.md](docs/design.md)
