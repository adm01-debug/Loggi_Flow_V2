# 📈 Service Level Objectives (SLOs) — LogiFlow

Este documento define os objetivos de nível de serviço para garantir a excelência operacional e a satisfação dos usuários enterprise.

## 🎯 Disponibilidade (Availability)

| Métrica                   | Objetivo | Janela  | Monitoramento                                                                                                                                                                |
| ------------------------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App Uptime                | 99.9%    | Mensal  | **SEM MEDIÇÃO HOJE** — não há monitor externo contratado (nem UptimeRobot nem Better Stack). Contratar é decisão de custo do dono: `docs/pendencias/01-21-monitor-uptime.md` |
| Edge Functions Success    | 99.5%    | Semanal | Supabase Analytics (painel; não há alerta automático)                                                                                                                        |
| Real-time Synchronization | 99.0%    | Diária  | **SEM MEDIÇÃO HOJE** — não existe heartbeat de realtime no cliente; o que existe é `public.system_heartbeat`, alimentado pelo cron 55, que só carimba `last_check`           |

## ⚡ Performance (Latency)

| Operação               | SLI (Indicador)                | SLO (Objetivo) |
| ---------------------- | ------------------------------ | -------------- |
| Listagem de Entregas   | Tempo de Resposta              | P95 < 800ms    |
| Cotação de Frete       | Tempo de Resposta              | P95 < 1.5s     |
| Dashboard Initial Load | LCP (Largest Contentful Paint) | < 1.2s         |
| API REST (Internal)    | Latência de Endpoint           | P99 < 500ms    |

## 💾 Integridade & Durabilidade

| Métrica                        | Objetivo     | Frequência    |
| ------------------------------ | ------------ | ------------- |
| Backup Automático              | 100% Sucesso | Diário        |
| RPO (Recovery Point Objective) | < 2 horas    | Contínuo      |
| RTO (Recovery Time Objective)  | < 4 horas    | Por Incidente |

## 🛡️ Segurança

| Métrica             | Objetivo           | Status      |
| ------------------- | ------------------ | ----------- |
| RLS Coverage        | 100% das tabelas   | ✅ Ativo    |
| Pentest Remediation | < 7 dias (Critico) | Padronizado |
| MFA Usage Rate      | > 95% Users        | Recomendado |

## ✅ O que é medido de fato (revisão 2026-12-02)

As tabelas acima são **objetivos**, não medições. Estado real, medido no repositório e no banco oficial
(ficha `docs/pendencias/10-01-slos.md`):

| Item                         | Existe hoje?                                                                                                                                                                                  | Onde                                                                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Uptime do app                | **Não.** Sem monitor externo                                                                                                                                                                  | — (contratar é decisão de custo do dono)                                                                                                                   |
| Error budget / burn rate     | **Não.** Nenhum cálculo, nenhum alerta                                                                                                                                                        | —                                                                                                                                                          |
| Latência P95/P99 de endpoint | **Não** no servidor                                                                                                                                                                           | O front mede Web Vitals por sessão no Sentry, quando o DSN está configurado (`docs/pendencias/10-02-sentry-webvitals.md`)                                  |
| Sucesso de edge function     | Parcial                                                                                                                                                                                       | Painel do Supabase (sem alerta automático)                                                                                                                 |
| Saúde do banco               | Sim                                                                                                                                                                                           | `/admin/db-health`, RPCs `get_wal_health`/`get_transaction_health`, cron 90 (`db-health-snapshot`) e cron 89 (`db-regression-monitor`, que notifica admin) |
| Backup diário                | Sim, pelo Supabase                                                                                                                                                                            | Painel do projeto `jvfhclubfpxrtrrazrgr` → Database → Backups                                                                                              |
| RPO/RTO                      | **Nunca medidos**                                                                                                                                                                             | Nenhum restore drill já rodou (`docs/pendencias/10-06-restore-drill.md`)                                                                                   |
| RLS em 100% das tabelas      | **Sim, medido**: 124 de 124 tabelas de `public` com RLS, 306 policies, nenhuma tabela com RLS sem policy (catálogo do banco, 2026-12-02 — `docs/qa/2026-12-02_validacao_producao.md` seção 5) | `npm run test:rls` na CI (`ci-nexus.yml`)                                                                                                                  |
| Uso de MFA                   | Sim, implementado; **taxa não medida**                                                                                                                                                        | `docs/pendencias/07-01-mfa-2fa.md`                                                                                                                         |

Enquanto um item estiver como **Não**, o número da tabela de objetivos é meta, não compromisso
verificável — e não deve ser citado como se fosse medição.

---

**Assinado:** Claude (SRE LogiFlow) — 13 de Maio de 2026. Seção "O que é medido de fato" revisada em
2026-12-02.
