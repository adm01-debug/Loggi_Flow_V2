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

---

**Assinado:** Claude (SRE LogiFlow) — 13 de Maio de 2026.
