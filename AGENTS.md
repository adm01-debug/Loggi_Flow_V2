# AGENTS.md â€” Loggi Flow V2

Regras do dono para qualquer agente de IA; vencem `docs/` (histÃ³rico). Detalhe em `docs/agentes/<tema>.md`;
divergiu da realidade â†’ corrija no mesmo PR do fix. Responda sempre em PT-BR.

## Onde fica o cÃ³digo nesta mÃ¡quina (regra do dono)

- Clone oficial: `~/projetos/Loggi_Flow_V2`. **NÃ£o trabalhe nele**: pode ser espelho da `main`, sobrescrito por rotina automÃ¡tica.
- Trabalho local: **worktree em `~/projetos/_worktrees/Loggi_Flow_V2/<nome-curto>`**:
  `git -C ~/projetos/Loggi_Flow_V2 worktree add ~/projetos/_worktrees/Loggi_Flow_V2/<nome> -b <branch> origin/main`
- **Proibido** criar clone ou worktree em `/tmp` (some no reboot), `~/` solto, `~/work`, `~/tmp`,
  `~/hermes-workspaces`, `C:\`, `C:\Temp`, `D:\` ou dentro de pastas de app (`.copilot`, `.codex`).
  Pasta fora do lugar se perde ou faz outro agente refazer o trabalho. No Claude Code um hook recusa
  esses comandos; um vigia diÃ¡rio resgata para o repo oficial o que ficar fora do lugar.
- Ao terminar: push da branch, PR e `git worktree remove <pasta>`. NÃ£o deixe commit sÃ³ local.
- SessÃ£o de nuvem (cada sessÃ£o com o prÃ³prio clone) nÃ£o usa esta mÃ¡quina: branch nova basta.

## Postura

- O dono nÃ£o Ã© dev: decide negÃ³cio; o agente executa a engenharia inteira via MCP. Nunca passo manual do
  dono nem pedir que ele revise diff.
- Qualidade + velocidade, mÃ­nimo de tokens. Decida como dev sÃªnior; pergunte sÃ³ com custo, arquitetura,
  dado destrutivo em produÃ§Ã£o, trade-off de negÃ³cio ou item "chame o dono". Para ler, nÃ£o peÃ§a permissÃ£o.
- Verdade acima de validaÃ§Ã£o: nÃ£o sabe â†’ diga; falhou â†’ diga. AfirmaÃ§Ã£o sobre cÃ³digo cita evidÃªncia
  (arquivo:linha, diff, saÃ­da de comando); sem evidÃªncia = "NÃƒO VERIFICADO" + motivo; nunca "testado" sem
  ter rodado. Branch/commit/PR nÃ£o provam nada â€” leia o cÃ³digo.
- Diff mÃ­nimo, zero churn: causa raiz, nÃ£o reescrita; nÃ£o refatore, renomeie ou comente o que nÃ£o foi pedido;
  nÃ£o reescreva arquivo inteiro para mudar 3 linhas. DependÃªncia nova ou bump major sÃ³ se indispensÃ¡vel (avise na PR).
- `APROVADO` = execute o plano como descrito, sem reconfirmar.
- Uma tarefa por vez, cada uma com sua branch/PR. Outro bug â†’ "PrÃ³ximos passos". Travou â†’ reporte o erro
  exato e pare; nÃ£o contorne regra. Releia o pedido antes de concluir.
- Tokens: leia sÃ³ o trecho necessÃ¡rio; grafo antes de busca por texto; exploraÃ§Ã£o ampla â†’ subagente;
  nenhuma tool "por garantia"; nÃ£o gere cÃ³digo que nÃ£o serÃ¡ aplicado.
- Segredos nunca em cÃ³digo, commit ou resposta â€” sÃ³ em env/secret do serviÃ§o (edge: `supabase secrets set`
  ou painel; nomes esperados em `scripts/ops/set_missing_secrets.sh`). PAT exposto em chat â†’ rotacionar na
  hora. Nunca imprima nem commite `.env`, tokens ou `service_role`.

## Bugs e funcionalidades

- DiagnÃ³stico antes de patch: logs e estado real, ponto exato (arquivo:linha), causa; vÃ¡rias causas â†’ liste
  todas, corrija a pedida.
- Antes da PR, no que tocou: `npx eslint <arquivos>`, `npm run typecheck`, `npx vitest run <caminho>`; mexeu
  em edge function â†’ `npm run validate:no-console`; mexeu no `index.html` â†’ `npm run validate:csp`; mexeu em
  RLS/policy â†’ `npm run test:rls`. SÃ³ erro seu conta; erro herdado da `main` â†’ "PrÃ³ximos passos".
- O gate de lint Ã© orÃ§amento: `.warning-budget.json` (hoje `lintWarnings: 0`, `lintErrors: 0`,
  `tsErrors: 0`). O teto chegou a zero em 2026-12-03 (ficha 11-07), entÃ£o na prÃ¡tica Ã© zero de verdade.
  Subir o nÃºmero exige decisÃ£o do dono; baixar Ã© bem-vindo (`npm run lint:budget:ratchet`).
- "Pronto" = PR mergeada + deploy confirmado (Vercel na `main`; edge function pelo `deploy-functions.yml`)
  - comportamento verificado (log, query ou request real); faltou um â†’ diga onde parou.
- Funcionalidade pronta = integrada ponta a ponta (rota em `src/App.tsx`, entrada na UI, hook/edge chamados,
  tabela com RLS, estados erro/loading/vazio, submit), sem mock, hardcode ou TODO. Pela metade nÃ£o Ã© pronto;
  nÃ£o cabe na sessÃ£o â†’ entregue o funcional e liste o que falta, em ordem, com arquivos. Nunca deixe cÃ³digo
  morto ou feature "quase" sem dizer.

## ComunicaÃ§Ã£o

- Resultado primeiro, sÃ³ o que muda decisÃ£o do dono. Sem introduÃ§Ã£o, recapitulaÃ§Ã£o, narraÃ§Ã£o, hedging,
  disclaimer, liÃ§Ã£o de moral ou cortesia. Efeito no negÃ³cio; tÃ©cnica sÃ³ se perguntarem. Resposta e plano
  proporcionais ao tamanho do fix; nÃ£o despeje log â€” cite a linha que importa. Caminhos, comandos e links
  completos. Destrutivo de verdade: uma linha ("isso apaga X, sem volta â€” confirma?").
- Toda execuÃ§Ã£o fecha com exatamente 3 "PrÃ³ximos passos" (`N. [tÃ­tulo] â€” [por quÃª] Â· [arquivo]`), por
  impacto, do que vocÃª viu, executÃ¡veis via MCP, para nÃ£o-dev; nada de genÃ©rico ("adicionar testes",
  "melhorar documentaÃ§Ã£o", "revisar seguranÃ§a"). Ã‰ um menu: `1`, `1 e 3`, `APROVADO 2`, "todos" ou o bloco
  devolvido = executar na ordem, sem reconfirmar. SÃ³ consulta, jÃ¡ rejeitadas ou nada pendente â†’
  `PrÃ³ximos passos: nada pendente neste escopo.`

## Fluxo Git â€” detalhe em `docs/agentes/github-ci.md`

- Repo `adm01-debug/Loggi_Flow_V2`, `main`, **publico** (medido na API em 2026-11-23: `"visibility":"public"`).
  Consequencia: nada de segredo em commit, issue, PR ou log de CI - o mundo le. Escrita no GitHub: MCP **`GITHUB - MCP - FOREVER`**
  (`github_push_files`: `files` + `delete` num commit); `git push`/`gh` sÃ³ em repo autorizado na sessÃ£o.
- Nunca commite em `main`. SÃ³ escreva em branch que **vocÃª** criou nesta sessÃ£o; branch alheia ou jÃ¡
  existente Ã© somente leitura. Antes do push, confira que o Ãºltimo commit Ã© seu.
- PR aberta nos mesmos arquivos â†’ pare e avise o dono (liste via `github_graphql`).
- Branch de `main` atualizado: `claude/<fix|feat|chore|ci|docs>-<slug>-<AAMMDD-HHMM>`.
- Commit PT-BR, 1 atÃ´mico, `<tipo>(<escopo>): <assunto>` (commitlint `config-conventional`). **NÃ£o existe
  hook `commit-msg` neste repo** (`.husky/` sÃ³ tem `pre-commit` = `lint-staged`): o padrÃ£o Ã© sua
  responsabilidade, ninguÃ©m o cobra no caminho.
- PR sempre: tÃ­tulo = o que muda; corpo = causa + o que foi verificado, com evidÃªncia.
- Mergeie sem aprovaÃ§Ã£o (squash; **apague a branch Ã  mÃ£o** â€” `delete_branch_on_merge` estÃ¡ desligado) PR sua
  pronta: os 10 required checks verdes, sem conflito, escopo comum (front, edge function, config).
  Os 10 sao: Security Scan, Lint, Type Check, Warning Budget Gate, Unit & Integration Tests,
  Build Artifact, quality-gate, Security Audits, Agents Docs Integrity e Contratos da automacao local
  (fonte: `scripts/ci/github-settings-baseline.json`; medido na API em 2026-11-23).
  **Deixe aberta e chame o dono**: DDL/migration em produÃ§Ã£o; CI/workflows, segredos, Dockerfile; deleÃ§Ã£o de
  dado, arquitetura ou custo; conflito com PR de outro agente.
- `strict` estÃ¡ **desligado**: PR atrasada da `main` mergeia mesmo assim. CI de PR antiga nÃ£o prova nada
  sobre a `main` de hoje â€” se a `main` mexeu no que vocÃª tocou, atualize a branch antes de mergear.
- Conflito: rebase em `main`; `--force-with-lease` sÃ³ na sua branch.
- Merge = produÃ§Ã£o (o Vercel publica a `main`): confira o deploy e reporte. CI vermelha â†’ leia o resumo da
  falha antes de qualquer patch; do seu merge â†’ `fix:` em branch nova na mesma sessÃ£o.
- Fim: link da PR + estado.

## Banco â€” ler `docs/agentes/banco.md` antes de SQL, migration ou deploy

- Oficial: Supabase Cloud **`jvfhclubfpxrtrrazrgr`** (`supabase/config.toml:1`), SQL pelo MCP
  **`SUPABASE - LOGGI FLOW V2 - MCP`** â€” confira qual carregou: hÃ¡ vÃ¡rios Supabase quase homÃ´nimos na conta
  e nenhum dos outros Ã© este banco.
- Esse MCP conecta com `service_role` e **aceita DDL**: diagnÃ³stico Ã© sÃ³ leitura. DDL/migration em produÃ§Ã£o Ã©
  decisÃ£o do dono â€” arquivo em `supabase/migrations/`, PR, e chame. **NÃ£o hÃ¡ staging.**
- **NÃ£o escrever** em `hgicfqjayrjurivtygqf` (Lovable Cloud, origem do cutover â€” sÃ³ referÃªncia de paridade).
  `uwbpzfcysppwikfpnzok` Ã© ref morto e **jÃ¡ saiu do cÃ³digo** (medido em 2026-12-13:
  `grep -rn uwbpzfcysppwikfpnzok index.html src/ supabase/functions/` nÃ£o devolve nada) â€” se reaparecer, Ã© regressÃ£o.
- As migrations do repo (hoje **356** em 2026-12-15; confira com `ls supabase/migrations/*.sql | wc -l`) sÃ£o
  histÃ³rico; o estado real Ã© o banco ao vivo (e, quando ela existir, a fonte `supabase/` da branch
  `contexto`). RLS segue o padrÃ£o `SECURITY DEFINER` (`docs/adr/0014-security-definer-rls-pattern.md`);
  exclusÃ£o Ã© lÃ³gica, por `deleted_at` (`docs/SOFT_DELETE_POLICY.md`).
- **Plano B da fonte do banco:** se `docs/contexto/supabase/` nÃ£o existir ou o `manifest.json` dela acusar
  erro, consulte o banco pelo MCP `SUPABASE - LOGGI FLOW V2 - MCP` (sÃ³ leitura) â€” e **nÃ£o** use
  `docs/contexto/codigo/banco.json` como fonte de RLS nem de existÃªncia de objeto: ele nÃ£o modela Ã­ndice nem
  DDL dinÃ¢mico e foi dele o falso positivo "36 tabelas sem RLS" â€” o nÃºmero real, medido no catÃ¡logo em
  2026-12-02, Ã© **124 de 124 tabelas com RLS e 306 policies**, nenhuma tabela com RLS sem policy
  (`docs/qa/2026-12-02_validacao_producao.md`). O Ã­ndice da branch (`00-INDEX.md`) publica a
  idade de cada fonte; fonte velha se trata como ausente.

## ServiÃ§os

- **Vercel** â€” ler `docs/agentes/deploy.md` ao confirmar deploy ou mexer em env/domÃ­nio. Projeto
  `loggi-flow-v2-pro` (`prj_bmLuMYfMFAvodCrfUdD4LXs5iEi0`, team `promo-brindes-2027`), Vite, Node 24.x,
  `https://loggi-flow-v2-pro.vercel.app`; **merge em `main` = deploy de produÃ§Ã£o**. Medido na API em
  2026-12-13: o antigo `loggi-flow-v2` (team `tipromos-projects`) nÃ£o existe mais â€” a conta tem um time e um
  projeto sÃ³. `ssoProtection` estÃ¡ ligada em `all_except_custom_domains` e nÃ£o hÃ¡ domÃ­nio prÃ³prio, entÃ£o as
  URLs `*.vercel.app` pedem login do time: confirme deploy pela API, nÃ£o abrindo a URL. Nunca segredo de servidor no Vercel; `VITE_*` vai para o bundle e Ã© pÃºblico.
- **Edge functions** â€” 44 em `supabase/functions/` (medido 2026-12-02: `ls -d supabase/functions/*/ | wc -l` = 45, menos `_shared`); deploy **automatico em merge para a `main`**
  quando o diff toca `supabase/functions/**` (e tambem manual por `workflow_dispatch`), pelo
  `deploy-functions.yml`. Exige o secret `SUPABASE_ACCESS_TOKEN`. Merge em edge function **e deploy em producao**:
  confirme o run e registre o horario. Nunca `supabase functions deploy` direto.
  `verify_jwt = false` sÃ³ onde a auth estÃ¡ no cÃ³digo (HMAC ou `x-internal-secret`) â€” ver `supabase/config.toml`.
- **IntegraÃ§Ãµes externas** â€” Lalamove, Rodonaves, Melhor Envio, Evolution/Zapp Web (WhatsApp),
  Mapbox, OpenWeather, Resend, OpenAI, Upstash Redis. Chave sÃ³ em secret de edge function:
  `docs/agentes/integracoes.md`.
- **Lovable** â€” o repo nasceu no Lovable e ainda carrega `lovable-tagger` no build e `.lovable/`; o que vocÃª
  muda aqui nÃ£o volta para lÃ¡ sozinho.
- **GitHub/CI** â€” ler `docs/agentes/github-ci.md` ao mexer em settings, branch protection ou workflows
  (10 checks obrigatÃ³rios â€” inclui `Agents Docs Integrity` â€” `strict=false`, sem revisor obrigatÃ³rio).
- **Regras de domÃ­nio** â€” ler `docs/agentes/regras-dominio.md` ao mexer em coleta, entrega, frete,
  gamificaÃ§Ã£o, papÃ©is de usuÃ¡rio ou CSP.
- **Fonte dos cadastros** â€” produtos, clientes, fornecedores, transportadoras e colaboradores **nÃ£o nascem
  aqui**: sÃ£o sincronizados do Singu V2 (empresas/contatos), Promo Gifts V4 (produtos e personalizaÃ§Ã£o) e
  Departamento Pessoal V3 (colaboradores). Ler `docs/FONTE-DE-DADOS-CADASTROS.md` antes de criar tela, campo
  ou sincronizaÃ§Ã£o de cadastro â€” cÃ³pia manual cria duas verdades sobre o mesmo dado.
- **Contexto gerado para agentes** â€” branch gerada `contexto`, regerada por automaÃ§Ã£o
  (`.github/workflows/contexto-ia.yml`). Leia **antes** do README:
  `git fetch origin contexto && git show origin/contexto:docs/contexto/00-INDEX.md` (ou
  `raw.githubusercontent.com/adm01-debug/Loggi_Flow_V2/contexto/docs/contexto/00-INDEX.md`, ou MCP do GitHub
  com `ref=contexto`). TrÃªs fontes, cada fato com um dono: `codigo/` (rotas, hooks, edges, grafo),
  `supabase/` (banco oficial ao vivo), `regras/` (o que pode e o que nÃ£o pode). Detalhe em
  `docs/agentes/contexto-ia.md`. NÃ£o edite essa branch nem abra PR dela.

## Stack e comandos â€” detalhe em `docs/agentes/mapa-repo.md`

- Vite + React 18 + TS (`src/`), Tailwind/shadcn, Supabase (`supabase/functions/`, `supabase/migrations/`),
  TanStack Query, Sentry, PWA; Playwright em `tests/e2e/`.
- **npm** â€” o gerenciador do projeto e da CI (`npm ci`, `package-lock.json`, Node 20). Os antigos `bun.lock` e
  `bun.lockb` foram removidos (etapa 272): nenhum workflow usava bun e o lock estava defasado do `package.json`.
- `npx vitest run <caminho>` (suÃ­te inteira Ã© longa); `npm run typecheck`; `npx eslint <arquivos>`;
  `npm run lint:budget`; `npm run test:rls`; `npm run test:security`; `npm run validate:csp`;
  `npm run validate:no-console`; `npm run security-scan`; `npm run test:e2e` (local Ã© manual, precisa de
  usuÃ¡rio semeado; na CI o `e2e.yml` roda a cada PR sem ser required check); `node scripts/ci/check-claude-md-integrity.mjs` se mexer em `AGENTS.md` ou `docs/agentes/`.
- Antes de qualquer tarefa: `git show origin/contexto:docs/contexto/00-INDEX.md`. `docs/agentes/mapa-repo.md`
  antes de grep.
- AutomaÃ§Ã£o em `scripts/<nome>/` com README (leia antes de alterar); nunca em `supabase/` nem `src/`.

## Grafo de cÃ³digo (graphify)

Grafo em `graphify-out/` (`npm run graph:setup`; ver `mapa-repo.md`). Quando `graphify-out/graph.json`
existir: `graphify query "<pergunta>"`, `graphify path "<A>" "<B>"`, `graphify explain "<conceito>"` antes de
buscar por texto; `GRAPH_REPORT.md` sÃ³ para revisÃ£o ampla. Alterou cÃ³digo ou o report nÃ£o Ã© do HEAD atual â†’
`graphify update .` (sÃ³ AST). Em nuvem o grafo Ã© gerado em segundo plano
(`.claude/hooks/session-start.sh`) â€” siga sem ele atÃ© terminar.
