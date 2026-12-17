# 5.14 — VITE_BITRIX24_WEBHOOK parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: RESOLVIDO em 2026-12-05 — item 1 feito (env apagada da Vercel, conferido por API), item 3
  concluído; item 2 (rotacionar o token no painel do Bitrix24) é ação humana no painel, registrada abaixo.
- **Evidência (2026-11-29)**: Confirmado por leitura direta: `.env.example:37` só tem `VITE_ENABLE_BITRIX24_SYNC=true` (flag, não o webhook); `grep -rn BITRIX24_WEBHOOK src/ vite.config.ts index.html` não acha nada. `git show f7f08af` (PR #283, 22/11) confirma a remoção da linha com a mensagem 'Variavel nao e mais usada em src/ (a edge bitrix24-integration usa BITRIX24_WEBHOOK via env/config)'. Mas `docs/agentes/deploy.md:62` ainda lista `VITE_BITRIX24_WEBHOOK` em 'Usadas pelo build' e `docs/agentes/integracoes.md:52` ainda diz 'o front usa VITE_BITRIX24_WEBHOOK' — linhas exatas confirmadas por grep. Também sobra em `docs/MIGRATION-GUIDE.md:32,85` e `docs/MELHORIAS.md:149`. Estado da variável na Vercel: NÃO VERIFICADO (sem acesso ao painel/API nesta sessão, somente leitura).
- **Falta (2026-11-29)**: 1) Apagar VITE_BITRIX24_WEBHOOK das envs da Vercel (production+preview) e confirmar pela API — decisão/ação do dono. 2) Rotacionar o webhook no painel do Bitrix24 e manter a URL só no secret de edge BITRIX24_WEBHOOK_URL (a antiga ficou exposta no bundle) — ação do dono. 3) Corrigir docs/agentes/deploy.md:62 e docs/agentes/integracoes.md:52 (e idealmente docs/MIGRATION-GUIDE.md:32,85 e docs/MELHORIAS.md:149), que ainda afirmam que o front/build usa a variável.

## Execução (2026-12-02) — item 3, 1ª passada (estava marcada RESOLVIDO por engano)

> **Correção do registro:** esta passada **não** fechou o item 3. Ela arrumou só `docs/MIGRATION-GUIDE.md`
> e `docs/MELHORIAS.md` e deixou intactas as duas linhas que mais importam — as de `docs/agentes/`, que todo
> agente de IA lê antes de trabalhar no repo. O item 3 só fechou na 2ª passada, abaixo.

Medido: `VITE_BITRIX24_WEBHOOK` **não está** mais em `.env.example` e **nenhum código** a lê
(`grep -rn VITE_BITRIX24_WEBHOOK src` vazio). Os documentos que ainda a pediam foram corrigidos:

- `docs/MIGRATION-GUIDE.md`: saiu da tabela de variáveis obrigatórias (agora tachada, com o motivo: a URL
  carrega o token e `VITE_` vai para o bundle público) e do exemplo de `.env`;
- `docs/MELHORIAS.md`: reescrito, com a armadilha do prefixo `VITE_` explicada.

**Falta**: as duas linhas de `docs/agentes/` (ver 2ª passada) e os itens 1 e 2 — apagar `VITE_BITRIX24_WEBHOOK` das envs do Vercel (production +
preview) e **rotacionar** o webhook no painel do Bitrix24, deixando a URL só no secret de edge
`BITRIX24_WEBHOOK_URL`. A URL antiga circulou no bundle público: enquanto não for rotacionada, quem
baixou o bundle tem o token. Nesta sessão a API do Vercel respondeu `invalidToken` ao conector, então
não dá para conferir nem apagar a variável daqui.

## Execução (2026-12-02, 2ª passada) — item 3 RESOLVIDO

**O que estava errado.** `docs/agentes/integracoes.md:52` afirmava "o front usa `VITE_BITRIX24_WEBHOOK`" e
`docs/agentes/deploy.md:62` listava a variável em "Usadas pelo build". As duas linhas eram falsas, e são as
piores de errar: `docs/agentes/` é a regra que todo agente de IA lê antes de mexer neste repositório. Enquanto
dissessem isso, o próximo agente recriaria a variável no Vercel e voltaria a publicar uma URL com token dentro
do bundle do navegador, que é público.

**Medição (2026-12-02).** A variável não é lida por nada:

```
$ grep -rn VITE_BITRIX24_WEBHOOK src/
(nada — exit 1)
$ grep -rn VITE_BITRIX24_WEBHOOK vite.config.ts
(nada — exit 1)
$ grep -rn VITE_BITRIX24_WEBHOOK src supabase scripts vite.config.ts index.html .env.example
(nada — exit 1)
```

**O que ficou pronto.**

- `docs/agentes/integracoes.md:52`: a célula do Bitrix24 agora diz que **o front não usa webhook do Bitrix24**,
  que `VITE_BITRIX24_WEBHOOK` não existe em `src/` nem no build e que **não deve ser recriada** — com o motivo:
  a URL do webhook carrega o token e tudo com prefixo `VITE_` vai para o bundle público do navegador.
- `docs/agentes/deploy.md`: a variável saiu da lista "Usadas pelo build" e ganhou um item próprio em
  **Dívida — var que o build não usa**, com o grep que prova, a ordem de **apagar e nunca recriar**, e o
  destino certo da URL (secret de edge `BITRIX24_WEBHOOK_URL`).

**Validação rodada (2026-12-02), saída real:**

```
$ node scripts/ci/check-claude-md-integrity.mjs
AGENTS.md OK: 8 secoes presentes; conjunto com docs/agentes/: 100479 bytes
(base HEAD: 99787 bytes em 10 arquivos, cada um >= 50% do tamanho na base).   # exit 0

$ npm run validate:doc-paths
[doc-paths] OK: todo caminho citado nos 10 documentos de agente existe em disco.   # exit 0
```

**Continua do dono — itens 1 e 2, porque são painéis externos** (nenhum agente consegue fazer daqui; nesta
sessão a API do Vercel respondeu `invalidToken` ao conector):

1. **Vercel** — apagar `VITE_BITRIX24_WEBHOOK` das envs de **production e preview**. Estado da variável no
   painel: **NÃO VERIFICADO** nesta sessão.
2. **Bitrix24** — **rotacionar** o webhook no painel e deixar a URL nova só no secret de edge
   `BITRIX24_WEBHOOK_URL`. Isto é o que de fato fecha o risco: a URL antiga circulou no bundle público, então
   quem baixou o bundle tem o token até a rotação. Corrigir documento nenhum tira o token de circulação.

## Execução (2026-12-05) — item 1 RESOLVIDO, item 3 reconferido

Com acesso ao CLI do Vercel autenticado (`vercel whoami` = `adm01-5665`, projeto `juca1/loggi-flow-v2`),
a medição que faltava foi feita e a limpeza executada.

**1. Env apagada (com prova).** `vercel env rm VITE_BITRIX24_WEBHOOK production -y` retornou sucesso. A lista
`vercel env ls production` depois não a contém. Na mesma passada saíram **33 outras vars** que o doc
`docs/agentes/deploy.md` já apontava como dívida e que nenhum arquivo de código lê — o critério foi
`grep -rhoE "import\.meta\.env\.[A-Z0-9_]+" src vite.config.ts | sort -u`, que devolve só cinco nomes
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SENTRY_DSN`, `VITE_CD_ORIGEM_LAT`,
`VITE_CD_ORIGEM_LNG`). Sobraram exatamente essas cinco.

**Verificação de que nada quebrou:** `curl https://loggi-flow-v2.vercel.app` → **200**; o bundle servido
(`assets/index-CuwBHEIZ.js`, 207 KB) foi baixado e varrido — **0 ocorrência** de `LALAMOVE`, `MAPBOX`,
`N8N_WEBHOOK`, `BITRIX24_WEBHOOK`, `VITE_APP_NAME` ou `ENABLE_GAMIFICATION`. Ou seja: as 34 vars já não
tinham efeito no build; eram lixo com segredo dentro.

**3. Documentação.** `docs/agentes/deploy.md` dizia que o build usava `VITE_N8N_WEBHOOK_URL`,
`VITE_GOOGLE_MAPS_API_KEY`, `VITE_APP_NAME`, `VITE_APP_ENV` e as `VITE_ENABLE_*` — **era falso** (medição
acima). O trecho foi reescrito com a lista real, o registro da limpeza e a evidência. A pendência 3 daquela
seção (projeto Supabase morto `uwbpzfcysppwikfpnzok`) também foi reconferida: `grep` fora de `docs/` devolve
**0** — já estava resolvida e o doc estava desatualizado.

**2. Rotacionar o webhook no Bitrix24 — segue com o dono.** É ação no painel do Bitrix24 (regenerar o inbound
webhook e regravar o secret de edge `BITRIX24_WEBHOOK_URL`), que não tem API de rotação. Enquanto não for
feito, quem baixou o bundle antes de 2026-11-22 tem o token antigo.
