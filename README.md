<p align="center"><img src="src/assets/logo.svg" width="128" alt="Logo da Estante"></p>

# Estante 1.0.1

Leitor de livros **PDF** e **EPUB** para Windows e Linux, com anotações e página virando.

**[⬇ Baixar a última versão (Windows, .deb e AppImage)](https://github.com/Wellingtn/estante/releases/latest)**

## Instalar no Windows

Na [página de releases](https://github.com/Wellingtn/estante/releases/latest), baixe:
- `Estante-Setup-<versão>.exe` — instalador (cria atalho no menu Iniciar e na área de trabalho);
- ou `Estante-<versão>-portatil.exe` — abre direto, sem instalar.

O Windows pode mostrar "O Windows protegeu o computador" porque o app não tem assinatura digital paga: clique em **Mais informações → Executar assim mesmo**.

## Instalar no Linux (Ubuntu, Debian, Pop!_OS, Mint)

Baixe o `.deb` na [página de releases](https://github.com/Wellingtn/estante/releases/latest) (ou gere você mesmo, veja abaixo) e instale:

```bash
sudo apt install ./estante_1.0.1_amd64.deb
```

Depois é só abrir **Estante** no menu de aplicativos. Para remover: `sudo apt remove estante`.

Sem instalar nada (qualquer distro): torne o AppImage executável e abra.

```bash
chmod +x Estante-1.0.1.AppImage
./Estante-1.0.1.AppImage
```

## Gerar os instaladores

```bash
npm run dist       # gera dist/estante_<versão>_amd64.deb e dist/Estante-<versão>.AppImage
npm run dist:deb   # só o .deb
```

Para uma versão nova, mude `"version"` no `package.json` antes de gerar.

### Pelo GitHub (recomendado)
O workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) gera tudo em máquinas do GitHub (Windows de verdade para o `.exe`) e anexa na release:

```bash
git tag v1.0.2 && git push origin v1.0.2
```

Ou rode à mão em **Actions → Release → Run workflow**, informando uma tag que já existe.

## Rodar a partir do código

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
| Leitura focada (abajur) | botão **Luz** ou `A`: a tela escurece e só um círculo de luz segue o mouse; tamanho (`[` `]`) e escuro ajustáveis na lateral |
| Foco no livro | botão **Luz** ou `F`: o resto da tela fica desfocado e apagado, só o livro fica iluminado |
| Tela cheia | `F11` |
| Voltar à estante | `Esc` |

A animação da página pode ser desligada no topo (e fica desligada se o sistema pedir menos movimento).

## Dados
Ficam em `~/.config/Estante/` (cópia dos livros, capas, anotações).

## Teste automático
```bash
python3 scripts/gerar-exemplos.py /tmp/exemplos   # cria um PDF e um EPUB de teste
npm run selftest -- /tmp/exemplos/livro-teste.pdf /tmp/exemplos/conto-teste.epub
```
Abre o app, vira páginas, desenha e salva prints em `scripts/shots/`. Use `ESTANTE_DATA=/outra/pasta` para não mexer na sua estante.

Logo: [src/assets/logo.svg](src/assets/logo.svg) (ícone) e [src/assets/logo-mark.svg](src/assets/logo-mark.svg) (só o livro); PNGs de 16 a 512 px em `src/assets/icons/`.

Histórico de versões: [CHANGELOG.md](CHANGELOG.md) · Arquitetura e decisões: [docs/ADR-001-arquitetura.md](docs/ADR-001-arquitetura.md) · Design: [docs/design.md](docs/design.md)
