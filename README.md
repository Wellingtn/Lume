<p align="center"><img src="src/assets/logo.svg" width="128" alt="Logo do Lume"></p>

# Lume 1.2.0

Leitor de livros **PDF** e **EPUB** para Windows e Linux, com anotações e página virando.

**[⬇ Baixar a última versão (Windows, .deb e AppImage)](https://github.com/Wellingtn/Lume/releases/latest)**

## Instalar no Windows

Na [página de releases](https://github.com/Wellingtn/Lume/releases/latest), baixe:
- `Lume-Setup-<versão>.exe` — instalador (cria atalho no menu Iniciar e na área de trabalho);
- ou `Lume-<versão>-portatil.exe` — abre direto, sem instalar.

O Windows pode mostrar "O Windows protegeu o computador" porque o app não tem assinatura digital paga: clique em **Mais informações → Executar assim mesmo**.

## Instalar no Linux (Ubuntu, Debian, Pop!_OS, Mint)

Baixe o `.deb` na [página de releases](https://github.com/Wellingtn/Lume/releases/latest) (ou gere você mesmo, veja abaixo) e instale:

```bash
sudo apt install ./lume_1.2.0_amd64.deb
```

Depois é só abrir **Lume** no menu de aplicativos. Para remover: `sudo apt remove lume`.

Sem instalar nada (qualquer distro): torne o AppImage executável e abra.

```bash
chmod +x Lume-1.2.0.AppImage
./Lume-1.2.0.AppImage
```

## Gerar os instaladores

```bash
npm run dist       # gera dist/lume_<versão>_amd64.deb e dist/Lume-<versão>.AppImage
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

## Biblioteca
- **+** no topo (ou `Ctrl+O`) adiciona livros; também dá para arrastar os arquivos para a janela.
- A barra lateral filtra: Lendo agora, Tudo, Não iniciados, Concluídos, PDF, EPUB.
- Busca por título ou autor (`Ctrl+F`) e ordem por Recentes, Título ou Autor.
- Passe o mouse numa capa (ou clique com o botão direito) para o menu: mudar capa, usar capa original, renomear, excluir.
- **Aparência**, no pé da barra lateral: Automática (igual ao sistema), Clara ou Escura.

## Leitura e metas
**Leitura**, no topo da barra lateral, mostra quanto você lê:
- Em destaque, o **tempo total de leitura** e o **tempo médio por página**.
- Metas: minutos por dia (com sequência de dias cumpridos) e livros no ano. Mude em **Ajustar metas**.
- Últimos 14 dias em barras, com média diária, páginas por dia e dias de leitura.
- **Seu ritmo**: cada dia é um ponto (minutos × páginas); o ponto grande é a sua média e o losango é um leitor típico (referência de cerca de 250 palavras por minuto, não uma pesquisa).
- Por livro: tempo, média por dia, páginas por dia, tempo por página e meta.

Meta de um livro: menu da capa → **Definir meta…** (terminar até uma data). O card mostra se está no ritmo e quanto ler por dia.

Enquanto você lê, a meta de hoje aparece só como uma barrinha no canto do rodapé. O tempo só conta com a janela em foco e alguma atividade nos últimos 3 minutos; páginas contam ao avançar.

## Leitor
| Ação | Como |
|---|---|
| Avançar / voltar | clique na metade direita / esquerda do livro, `Espaço` / `Shift+Espaço`, setas, rolagem do mouse |
| Uma ou duas páginas | botões no topo ou `D` |
| Zoom | `+` `−` `0`, `Ctrl`+rolagem; com zoom aparece o minimapa (clique/arraste nele para mover) |
| Ferramentas | Navegar `V`, Caneta `P`, Marca-texto `H`, Riscar `L`, Borracha `E`, Nota `N` |
| Histórico | Desfazer `Ctrl+Z`, Refazer `Ctrl+Y`, Restaurar (traz de volta o que foi limpo), Limpar página |
| Leitura focada (abajur) | botão **Luz** ou `A`: a tela escurece e só um círculo de luz segue o mouse; tamanho (`[` `]`) e escuro ajustáveis na lateral |
| Foco no livro | botão **Luz** ou `F`: o resto da tela fica desfocado e apagado, só o livro fica iluminado |
| Tela cheia | `F11` |
| Voltar à biblioteca | `Esc` |

A animação da página liga e desliga pelo ícone de livro virando no topo (e fica desligada se o sistema pedir menos movimento).

## Atualização automática
Sempre que abre, o Lume procura uma versão nova na página de releases do GitHub. Se houver, aparece um aviso com o que mudou:
- **Windows (instalador), AppImage e .deb**: **Atualizar agora** baixa a versão nova; depois, **Reiniciar e atualizar** instala e abre de novo. No `.deb` o sistema pede a sua senha para instalar o pacote.
- **Windows portátil**: o aviso leva à página de download.

Sem internet, nada acontece; tenta de novo na próxima vez. Para testar sem publicar: `ESTANTE_UPDATE_URL=http://…` aponta para uma pasta com `latest-linux.yml` / `latest.yml` e os instaladores.

## Dados
Ficam em `~/.config/Lume/` (quem usava a versão com o nome Estante continua em `~/.config/Estante/`, sem perder nada) (cópia dos livros, capas, anotações e `stats.json` com o tempo de leitura e as metas). Tudo fica no seu computador.

## Teste automático
```bash
python3 scripts/gerar-exemplos.py /tmp/exemplos   # cria um PDF e um EPUB de teste
npm run selftest -- /tmp/exemplos/livro-teste.pdf /tmp/exemplos/conto-teste.epub
```
Abre o app, vira páginas, desenha e salva prints em `scripts/shots/`. Use `ESTANTE_DATA=/outra/pasta` para não mexer na sua biblioteca (o teste também usa um perfil próprio, sem as suas preferências). `ESTANTE_TEST_ONLY=leitura` roda só a parte de leitura e metas, sem simular o mouse.

Logo: [src/assets/logo.svg](src/assets/logo.svg) (ícone) e [src/assets/logo-mark.svg](src/assets/logo-mark.svg) (só o livro); PNGs de 16 a 512 px em `src/assets/icons/`.

Histórico de versões: [CHANGELOG.md](CHANGELOG.md) · Arquitetura e decisões: [docs/ADR-001-arquitetura.md](docs/ADR-001-arquitetura.md) · Design: [docs/design.md](docs/design.md)
