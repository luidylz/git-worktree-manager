# Worktrees · gerenciador local

Gerenciador local, visual, de projetos e **git worktrees**. Cada projeto (empresa/produto)
é uma aba e agrupa um ou mais repositórios; cada repositório mostra seus worktrees com
status git, e você cria/remove worktrees direto pela interface.

## Rodar

```bash
npm install      # primeira vez
npm run dev      # desenvolvimento: http://localhost:5173 (Vite + API)
# ou
npm start        # build + servidor único em http://localhost:4317 (abre o navegador)
```

## Testes

```bash
npm test         # 23 testes contra repositórios git reais (git, store, system, rotas)
```

## Como funciona

- **Projeto → Repositórios → Worktrees.** O app só guarda os *ponteiros* (projetos, caminhos
  dos repos, contas) em `~/.wt-manager/config.json`. A verdade dos worktrees vem sempre do
  próprio git (`git worktree list`), então nada fica dessincronizado.
- **Criar worktree** tem dois modos:
  - **Nova branch:** cria a branch a partir de uma base (ex.: `preprd`).
  - **Branch existente:** abre uma branch que já existe (local ou remota) num worktree.
  Em ambos, a pasta vai pra `<repo>.worktrees/<branch>` (pasta irmã do repo) e dá pra criar
  **em lote** em vários repos do projeto de uma vez (front + back na mesma feature).
- **Ações por worktree:** abrir no VS Code, abrir terminal na pasta, push, atualizar com a
  base (merge), e remover.

## Conta do Claude por projeto

A extensão do Claude Code no VS Code **não troca de conta por variável de ambiente** — ela
guarda a sessão no `globalStorage` do VS Code. Por isso, cada "conta" aqui abre o VS Code
numa **instância isolada** (`--user-data-dir` próprio), reaproveitando suas extensões já
instaladas (`--extensions-dir`). Você faz **login no Claude uma vez por conta** e ela fica
salva; depois associa a conta ao projeto no seletor do topo.

> Os perfis ficam em `~/.wt-manager/vscode-profiles/<id>` (e `~/.wt-manager/claude-profiles/<id>`
> para o `CLAUDE_CONFIG_DIR` do terminal integrado). Na primeira vez, faça login no Claude
> dentro da janela aberta por aquela conta.

## Estrutura

```
server/        # backend Node + Express
  git.js       # operações de worktree/branch/status/push/sync (testado)
  store.js     # persistência do config.json (testado)
  system.js    # abrir VS Code/terminal + perfis isolados (testado)
  routes.js    # API REST  ·  index.js  # servidor
src/           # frontend React + Vite + Tailwind
```
