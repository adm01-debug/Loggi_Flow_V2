# 5.14 — VITE_BITRIX24_WEBHOOK parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — verificar na execução o que existe e o que falta.
- **Status**: PARCIAL — docs corrigidos (2026-12-02); apagar a env no Vercel e rotacionar o webhook seguem com o dono
- **Evidência (2026-11-29)**: Confirmado por leitura direta: `.env.example:37` só tem `VITE_ENABLE_BITRIX24_SYNC=true` (flag, não o webhook); `grep -rn BITRIX24_WEBHOOK src/ vite.config.ts index.html` não acha nada. `git show f7f08af` (PR #283, 22/11) confirma a remoção da linha com a mensagem 'Variavel nao e mais usada em src/ (a edge bitrix24-integration usa BITRIX24_WEBHOOK via env/config)'. Mas `docs/agentes/deploy.md:62` ainda lista `VITE_BITRIX24_WEBHOOK` em 'Usadas pelo build' e `docs/agentes/integracoes.md:52` ainda diz 'o front usa VITE_BITRIX24_WEBHOOK' — linhas exatas confirmadas por grep. Também sobra em `docs/MIGRATION-GUIDE.md:32,85` e `docs/MELHORIAS.md:149`. Estado da variável na Vercel: NÃO VERIFICADO (sem acesso ao painel/API nesta sessão, somente leitura).
- **Falta (2026-11-29)**: 1) Apagar VITE_BITRIX24_WEBHOOK das envs da Vercel (production+preview) e confirmar pela API — decisão/ação do dono. 2) Rotacionar o webhook no painel do Bitrix24 e manter a URL só no secret de edge BITRIX24_WEBHOOK_URL (a antiga ficou exposta no bundle) — ação do dono. 3) Corrigir docs/agentes/deploy.md:62 e docs/agentes/integracoes.md:52 (e idealmente docs/MIGRATION-GUIDE.md:32,85 e docs/MELHORIAS.md:149), que ainda afirmam que o front/build usa a variável.

## Execução (2026-12-02) — item 3 RESOLVIDO

Medido: `VITE_BITRIX24_WEBHOOK` **não está** mais em `.env.example` e **nenhum código** a lê
(`grep -rn VITE_BITRIX24_WEBHOOK src` vazio). Os documentos que ainda a pediam foram corrigidos:

- `docs/MIGRATION-GUIDE.md`: saiu da tabela de variáveis obrigatórias (agora tachada, com o motivo: a URL
  carrega o token e `VITE_` vai para o bundle público) e do exemplo de `.env`;
- `docs/MELHORIAS.md`: reescrito, com a armadilha do prefixo `VITE_` explicada.

**Falta (do dono)**: itens 1 e 2 — apagar `VITE_BITRIX24_WEBHOOK` das envs do Vercel (production +
preview) e **rotacionar** o webhook no painel do Bitrix24, deixando a URL só no secret de edge
`BITRIX24_WEBHOOK_URL`. A URL antiga circulou no bundle público: enquanto não for rotacionada, quem
baixou o bundle tem o token. Nesta sessão a API do Vercel respondeu `invalidToken` ao conector, então
não dá para conferir nem apagar a variável daqui.
