# Vercel e deploy — referência para agentes

Ler quando for confirmar um deploy, mexer em env vars do Vercel, domínio ou deploy de edge functions.

| O que                      | Valor                                                                                                                                                                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projeto Vercel             | `loggi-flow-v2-pro` (`prj_bmLuMYfMFAvodCrfUdD4LXs5iEi0`) — medido na API em 2026-12-13; o antigo `loggi-flow-v2` nao existe mais                                                                                                                                                                                                                                    |
| Team                       | `promo-brindes-2027` (`team_MhzzrRgj5WOTw9VgJ1lmV9HD`) — o antigo `tipromos-projects` responde 404                                                                                                                                                                                                                                               |
| URL de produção            | `https://loggi.gift.app.br` — domínio próprio verificado (HTTP 200, medido em 2026-12-16); os aliases `.vercel.app` (`loggi-flow-v2-pro.vercel.app`) exigem login do time (`ssoProtection`), confirme deploy pela API                                                                                                                                                                                                            |
| Aliases                    | `loggi-flow-v2-pro-promo-brindes-2027.vercel.app`, `loggi-flow-v2-pro-git-main-promo-brindes-2027.vercel.app`                                                                                                                                                                                                             |
| Framework / build / output | Vite + React · `npm run build` (roda `prebuild` = `validate-csp`) · `dist/` · Node **24.x** no Vercel (a CI do GitHub usa Node 20)                                                                                                                                                      |
| Proteção                   | `ssoProtection` ligada para tudo que não é domínio próprio — preview só abre logado no time; `passwordProtection` desligada                                                                                                                                                             |
| MCP Vercel                 | `mcp__Vercel__*` — leitura é livre; **escrita é ação de produção**                                                                                                                                                                                                                      |
| Lovable                    | o projeto nasceu no Lovable (`lovable-tagger` no `vite.config.ts`, `.lovable/`, `@lovable.dev/cloud-auth-js`); app `logiflow-nexus.lovable.app` e projeto `uwbpzfcysppwikfpnzok.lovableproject.com` ainda aparecem em código. O que você muda aqui **não** volta para o Lovable sozinho |

## Deploy

### Front (Vercel)

**Merge em `main` = deploy de produção**, automático, via integração Git. Cada PR ganha um deploy de preview
(checks `Vercel`, `Vercel Preview Comments`). Depois de mergear, confirme o deploy — não diga "pronto" sem
isso:

```sh
# último deploy de produção, com o SHA que foi publicado
mcp__Vercel__list_deployments(projectId="prj_bmLuMYfMFAvodCrfUdD4LXs5iEi0", target="production", limit=1)
```

Verificado em 2026-11-08: `dpl_HWTLWGB7yTen4FgNKNG24KHscykv` · `state: READY` · `githubCommitRef: main` ·
`githubCommitSha: b43d84b` — a trilha `main → produção` está viva.

Rollback: `mcp__Vercel__request_rollback` para um deploy anterior marcado `isRollbackCandidate` (é ação de
produção — avise o dono).

### Produção congelada desde 2026-12-07 — cota diária de deploys estourada

**Medido em 2026-12-18**: o último deploy de produção que concluiu foi em **2026-12-07T12:17:27Z**
(commit `92af2541`). Desde **2026-12-14T18:37:55Z**, todo deploy — produção e preview — volta como
`failure` com a descrição `Deployment was blocked`, e o commit status da Vercel diz o motivo em texto:

```
Vercel – loggi-flow-v2: failure — Deployment rate limited — retry in 24 hours.
```

Não é o build: `npm run build` na `main` de 2026-12-18 fecha com exit 0 aqui. É a **cota diária de deploys
da conta**, consumida pelo volume de PRs dos agentes — a API do GitHub registra **73 deployments nas
últimas 24h** e **169 em 72h** (`gh api repos/adm01-debug/Loggi_Flow_V2/deployments`).

O site **continua no ar** servindo a versão de 07/12: `https://loggi.gift.app.br` responde com
`server: Vercel` e `x-vercel-mitigated: challenge` (proteção anti-bot contra IP de datacenter, não queda).
Consequência de negócio: **tudo que entrou na `main` depois de 07/12 está no repositório e não está em
produção.**

Mitigação já no repo: `vercel.json` aponta `ignoreCommand` para `scripts/ci/vercel-ignore.sh`, que pula o
build de tudo que não é `VERCEL_ENV=production`. Isso corta o **build** do preview, mas a Vercel ainda
**cria** o deploy de cada push, e é a criação que conta na cota — por isso o bloqueio continua.

**Decisão do dono (custo):** subir o plano da conta Vercel, ou desligar a criação de deploy para branches
de agente (`git.deploymentEnabled` no `vercel.json` / Settings → Git do projeto). Até uma das duas, cada
merge na `main` sai bloqueado e produção não anda.

Como conferir sem abrir a URL (a API `api.vercel.com` cai em desafio anti-bot a partir da nuvem):

```sh
id=$(gh api "repos/adm01-debug/Loggi_Flow_V2/deployments?per_page=40" \
  --jq '[.[]|select(.environment|startswith("Production"))][0].id')
gh api "repos/adm01-debug/Loggi_Flow_V2/deployments/$id/statuses?per_page=1" \
  --jq '.[] | {state, description}'
```

### Edge functions (Supabase)

Deploy **automático em merge para a `main`** quando o diff toca `supabase/functions/**`, e também manual por
`workflow_dispatch` (input `only` para uma função específica): `.github/workflows/deploy-functions.yml:9-13`
contra o projeto `jvfhclubfpxrtrrazrgr`. Exige o secret `SUPABASE_ACCESS_TOKEN` (token pessoal `sbp_…`);
sem ele o job falha no primeiro passo, de propósito. Nunca rode `supabase functions deploy` direto em produção, e
confirme o run (e registre o horário) depois do merge.

Consequência: **merge na `main` publica o front e, se o diff tocar `supabase/functions/**`, também as
edges.** Quando o diff não toca `supabase/functions/**`, as edges ficam como estão e a única saída é o
dispatch manual. Mudança que dependa das duas pontas: confirme os dois runs (front e edges) e registre os
horários.

## Env vars no Vercel

### Regras

- **Nunca** segredo de servidor: este projeto é SPA estática, não tem serverless no Vercel — qualquer chave
  posta aqui não serve ao app e só aumenta superfície. Chave de integração vive em **secret de edge
  function** (`scripts/ops/set_missing_secrets.sh` lista os nomes).
- Vars `VITE_*` entram no bundle e são **públicas** — nunca segredo com esse prefixo.
- Em dev, o `.env` manda (e aponta para **produção**). `.env` está commitado neste repo: só o que é público
  por design pode entrar ali (anon key, token `pk.` do Mapbox) — ver a allowlist do `.gitleaks.toml`.

### O que está lá hoje (lido em 2026-11-08, só nomes)

- **Usadas pelo build:** só cinco, medidas com
  `grep -rhoE "import\.meta\.env\.[A-Z0-9_]+" src vite.config.ts | sort -u` (2026-12-05):
  `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SENTRY_DSN`, `VITE_CD_ORIGEM_LAT`,
  `VITE_CD_ORIGEM_LNG`. Lista anterior ("N8N, GOOGLE_MAPS, APP_NAME, APP_ENV, ENABLE_*") era falsa — nenhum
  arquivo de `src/` ou do `vite.config.ts` as lia.
- **Limpeza feita em 2026-12-05 (Vercel, projeto `tipromos-projects/loggi-flow-v2`):** **34 vars apagadas** (production
  + as poucas que existiam em preview), sobrando exatamente as cinco acima. Saíram: os 13 segredos de servidor
  (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET`, `POSTGRES_*`, `LALAMOVE_*`), as
  6 mortas da integração Supabase↔Vercel (`NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_ANON_KEY`,
  `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL` — o runtime das edge functions injeta sozinho),
  `VITE_BITRIX24_WEBHOOK`, `VITE_N8N_WEBHOOK_URL`, `VITE_GOOGLE_MAPS_API_KEY`, `VITE_MAPBOX_TOKEN`,
  `VITE_APP_NAME`, `VITE_APP_ENV`, `VITE_ENABLE_GAMIFICATION`, `VITE_ENABLE_LALAMOVE`,
  `VITE_ENABLE_BITRIX24_SYNC`. Produção respondeu **200** depois (`https://loggi-flow-v2.vercel.app`) e o
  bundle servido **não** continha nenhuma das chaves removidas (0 ocorrência em 207 KB).
- **O que falta e é só do dono:** **rotacionar** `service_role` do Supabase e a senha do Postgres — foram
  apagadas da Vercel, mas circularam por 90 dias. Enquanto isso não acontece, quem obteve aqueles valores
  continua com acesso.

## Pendências de deploy (dependem de decisão do dono)

1. **Rotacionar** `service_role` do Supabase e a senha do Postgres (as vars já foram apagadas da Vercel em
   2026-12-05; o valor antigo circulou 90 dias).
2. Domínio próprio (hoje só `*.vercel.app`) e, com ele, o `ssoProtection` deixa de proteger o acesso.
3. ~~Projeto Supabase morto `uwbpzfcysppwikfpnzok`~~ — **resolvido**: `grep -rn uwbpzfcysppwikfpnzok
   --include=*.ts --include=*.tsx --include=*.html --include=*.json .` fora de `docs/` devolve 0 em
   2026-12-05; `index.html` já aponta `jvfhclubfpxrtrrazrgr` e `send-password-reset/index.ts:22` usa
   `Deno.env.get('SUPABASE_URL')`. Sobrou só menção em `docs/audit/` (histórico).
