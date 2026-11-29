# 1.6 — Integração n8n

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: useN8n/useN8nReal, supabase/functions/n8n-integration, trigger notify_n8n_webhook, VITE_N8N_WEBHOOK_URL.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: PARCIAL (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: Conferido por mim. Não há pasta n8n em supabase/functions/. Em src/ a única menção é o card de src/pages/Configuracoes.tsx:104-107 (status por findStatus("n8n", "unknown")). Ninguém lê VITE_N8N_WEBHOOK_URL. O snapshot do banco não tem tabela, função ou trigger n8n; só a migration 20260102100003 n8n_workflows consta como aplicada, sem a tabela. Docs já corrigidos: DOCUMENTATION.md:446 aponta a pendência ('function nao existe') e docs/MELHORIAS.md:36 diz que useN8n '❌ nunca existiu'. Docs que ainda prometem: docs/MELHORIAS.md:45, :87 (useN8nReal.tsx na árvore), :112, :155-156 e :170 ('- [x] Integração n8n'); docs/INTEGRACAO_CONFIG.md:85-164 (trigger notify_n8n_webhook); .env.example:16-17; docs/agentes/deploy.md:61 lista VITE_N8N_WEBHOOK_URL entre as variáveis 'Usadas pelo build'.
- **Falta (2026-11-29)**: Decisão do dono: implementar o n8n ou abandonar. Se abandonar: remover o card de src/pages/Configuracoes.tsx:103-108; remover VITE_N8N_WEBHOOK_URL de .env.example:16-17 e do Vercel, e tirá-la de docs/agentes/deploy.md:61; corrigir docs/MELHORIAS.md:45, 87, 112, 155-156 e 170 e docs/INTEGRACAO_CONFIG.md:85-164. Se implementar: edge function, trigger e hook ainda não existem.
