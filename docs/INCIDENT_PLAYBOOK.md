# 🛠️ LogiFlow Incident Playbook

Protocolos de resposta rápida para manutenção da excelência 10/10.

## 🚨 Nível 1 — Indisponibilidade Total do Sistema

1. **Verificar Status Cloud:** painel do Supabase (projeto `jvfhclubfpxrtrrazrgr`) e dashboard do Vercel (projeto `loggi-flow-v2`, team `juca1`). **Não há Cloudflare** na frente da aplicação.
2. **PWA Offline:** O sistema deve exibir o `OfflineBanner` automaticamente.
3. **Rollback de Migration:** **não há script de contingência automático.** Existem 68 arquivos em
   `supabase/rollbacks/` (confira com `ls supabase/rollbacks/*.sql | wc -l` — este número desatualiza
   a cada rollback novo), um por migration que ganhou rollback — aplicar é manual, pelo workflow
   `aplicar-migration.yml` (`workflow_dispatch`, digitando `APLICAR`) apontando o arquivo de rollback,
   ou direto no SQL editor do Supabase. Migration sem arquivo de rollback correspondente **não tem
   volta automática** (ficha `docs/pendencias/09-07-migrations-sem-rollback.md`).
4. **Comunicação:** Disparar alerta via Slack/WhatsApp para administradores.

## 🔌 Nível 2 — Falha em Integração Externa (Lalamove/Rodonaves)

1. **Circuit Breaker:** O sistema deve abrir o circuito automaticamente após 3 falhas seguidas.
2. **Fallback Manual:** Notificar operador para realizar a cotação/despacho manualmente via portal da transportadora.
3. **Log Check:** `public.error_events` **não recebe falha de integração** — nenhuma edge function grava ali (medido em 2026-12-02, ficha `docs/pendencias/10-03-error-events.md`; a coluna `user_id` é NOT NULL com FK, e a falha de integração não tem usuário). Onde olhar de verdade: **logs da edge function** no painel do Supabase (Functions → a função → Logs), `public.nexus_tactical_logs` para o que o monitor de regressão grava, e o **Sentry** para erro de front.
4. **Resilience:** Aguardar o reset timeout (30s) para tentativa de HALF-OPEN.

## 🔑 Nível 3 — Possível Incidente de Segurança (Leaks)

1. **Regenerar Secrets:** **não há tela para isso** (`AdminSettings` não existe). As chaves vivem como
   secrets de edge function: trocar é `supabase secrets set <NOME>=<valor>` ou o painel do Supabase
   (Edge Functions → Secrets). Os nomes esperados estão em `scripts/ops/set_missing_secrets.sh`.
2. **Password Force Reset:** **a RPC `force_logout_all` não existe** (`grep` em `src/` e `supabase/` não
   acha nada). Para encerrar sessões hoje: painel do Supabase → Authentication → Users (revogar
   sessão por usuário) ou rotacionar o JWT secret do projeto, que invalida **todas** as sessões de uma
   vez. Criar a RPC é trabalho em aberto (ficha `docs/pendencias/01-19-force-logout-admin.md`).
3. **Audit Trail Review:** Exportar logs da última hora para análise forense.

## 📉 Nível 4 — Performance Degradada

1. **Index Optimization:** Executar `EXPLAIN ANALYZE` nas queries lentas identificadas no Analytics.
2. **Partitioning Check:** Verificar se o volume de logs exige criação de novas partições mensais.
3. **Bundle Size:** Auditar se novos componentes estão impactando o LCP.

---

**Contato de Emergência:** squad-sre@logiflow.app
