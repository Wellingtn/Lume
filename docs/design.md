# Plano de design — Lume

Direção: próximo dos apps da Apple (como o Livros do Mac), sem efeito de vidro. A interface some; o livro aparece.

## Cores

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | `#FFFFFF` | `#1E1E1E` |
| Barra lateral | `#F5F5F7` | `#262628` |
| Preenchimento (busca, botões) | `#F0F0F2` | `#323234` |
| Texto | `#1D1D1F` | `#F5F5F7` |
| Texto secundário | `#6E6E73` | `#A1A1A6` |
| Azul (só no que é clicável ou ativo) | `#0071E3` | `#0A84FF` |
| Vermelho (excluir, limpar) | `#D70015` | `#FF453A` |

Os tokens ficam em `src/styles/base.css`; o modo escuro usa `prefers-color-scheme`, controlado pelo sistema ou pela escolha em **Aparência** (via `nativeTheme.themeSource`).

## Tipo

Fonte do sistema: SF no Mac, Inter (empacotada, offline) no Linux e no Windows. 13 px no corpo, 20 px nos títulos de tela, pesos 400/500/600/700. Sem serifa na interface.

## Layout

```
Biblioteca
┌──────────┬──────────────────────────────────────────────┐
│ Lume     │ Tudo                  [Buscar]  Recentes ▾ + │
│          ├──────────────────────────────────────────────┤
│ Lendo    │ Continuar lendo                              │
│ Tudo   6 │ [capa] Título / autor / ▬▬▬▬ 18%             │
│ Não ini. │                                              │
│ Concl.   │ Todos os livros                              │
│ PDF      │ [capa] [capa] [capa] [capa] [capa]           │
│ EPUB     │ título  título  …                            │
│ Aparência│                                              │
└──────────┴──────────────────────────────────────────────┘

Leitor
┌ ‹ Biblioteca        Título do livro      ▢▢  − 100% +  ⟲ ☼ ⤢ ┐
│                                                               │
│                  [página]   [página]                          │
│                                                               │
│           [ ↖ ✎ ▮ S ⌫ ▭ │ ● ● ● │ · • ● │ ↶ ↷ ⟲ 🗑 ]           │
└ ───────────────●──────────────────────────────  Página 6–7 ──┘
```

## Princípios

1. **A página é a tela.** Sem moldura de livro nem mesa escura: pouca cor fora da página.
2. **Azul só para o que é clicável ou ativo.** Todo o resto fica em tons de cinza.
3. **Ferramentas flutuam** numa barra só, como a Marcação do Pré-Visualização; cores e espessura aparecem ao lado da ferramenta que as usa.
4. **Menus aparecem quando precisa.** O menu de cada capa só aparece ao passar o mouse ou com o botão direito.

## Logo

- `src/assets/logo.svg` — ícone do app: livro aberto em linha branca sobre azul, cantos arredondados.
- `src/assets/logo-mark.svg` — só o livro em linha (barra lateral).
- `src/assets/icons/*.png` — exportados do `logo.svg` (16 a 512 px).
