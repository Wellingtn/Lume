# Plano de design — Estante

**Assunto:** leitor pessoal de livros no Linux. **Público:** uma pessoa lendo por horas. **Trabalho principal:** chegar ao livro em um clique e ler sem distração; marcar o livro como se fosse papel.

## Cores
| Nome | Hex | Uso |
|---|---|---|
| Percalina | `#213A34` | fundo da estante (tecido de encadernação) |
| Percalina funda | `#172925` | sombras, painéis, barra do leitor |
| Linho | `#E7E2D4` | texto sobre a percalina |
| Dourado de lombada | `#C9A653` | foco, botão +, ferramenta ativa, progresso |
| Folha | `#FBF9F4` | papel das páginas, popups |
| Mesa | `#2B2E30` | fundo do leitor (a página é a única coisa clara) |

## Tipografia
- **Literata** (serifada feita para leitura em tela): títulos dos livros, nome do app, número da página.
- **Atkinson Hyperlegible**: toda a interface (botões, menus, dicas). Sentence case, sem caixa-alta.

## Layout
```
Estante
┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
│  +   │ │▌capa │ │▌capa │ │▌capa │ ⋯   ← grade alinhada à esquerda, capas 2:3
└──────┘ └──────┘ └──────┘ └──────┘
          Título   Título   Título
          ▬▬▬▭▭ 40%
```
Leitor:
```
[← Estante   Título do livro              ▢ ▢▢   − 100% +   ⤢ ]
┌─┐                                               ┌minimapa┐
│✋│          ┌────────┬────────┐                  └────────┘
│✎│          │ página │ página │
│▬│          │        │        │
│⌫│          └────────┴────────┘
└─┘   [═══════════●══════════]  Página 12 de 230
```

## Princípios
1. **A capa é o objeto.** Cada capa ganha uma lombada sombreada à esquerda e cantos levemente arredondados de capa dura — o único ornamento da estante.
2. **No leitor, só a página brilha.** Mesa escura e neutra, ferramentas recolhidas numa bandeja vertical à esquerda.
3. **O momento memorável é a virada.** A folha gira em 3D sobre a lombada, com sombra que acompanha o ângulo. Desligável e respeita "reduzir movimento".
4. Dourado só para o que está ativo ou é ação principal.

## Revisão contra o padrão genérico
- Rejeitei o fundo creme com acento terracota (padrão de app de leitura gerado): a estante virou tecido verde de encadernação, coisa do mundo dos livros.
- Rejeitei cards idênticos com a mesma sombra cinza: as capas têm sombra de objeto físico e lombada; o botão + é um "espaço vazio na estante" tracejado, não um card.
- Sem rótulos em caixa-alta e sem fonte monoespaçada para números.

## Logo
Livro aberto em percalina com borda dourada, uma folha levantando à direita (o mesmo gesto da animação de virar página) e uma fita marcadora vermelha. Duas versões:
- `src/assets/logo.svg` — ícone do app, com fundo quadrado arredondado (janela, menu do sistema, favicon).
- `src/assets/logo-mark.svg` — só o livro, sem fundo (cabeçalho da estante e botão de voltar do leitor).
