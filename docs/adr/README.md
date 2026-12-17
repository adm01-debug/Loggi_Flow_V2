# Architecture Decision Records (ADRs)

Este diretório contém as decisões arquiteturais tomadas durante a evolução do sistema LogiFlow.

Um número pode ter mais de um arquivo quando duas frentes de trabalho decidiram o mesmo tema em
paralelo; os dois ficam, porque cada um tem consequências próprias registradas.

## Índice

### Fundação

- [ADR 0001: Stack Choice](./0001-stack-choice.md)
- [ADR 0001: Strict TypeScript and Data Integrity](./0001-strict-ts-financial-integrity.md)
- [ADR 0002: Row Level Security (RLS) Strategy](./0002-rls-strategy.md)
- [ADR 0002: Observabilidade e Segurança de Edge Functions](./0002-edge-functions-observability-cors.md)
- [ADR 0003: Multi-Carrier Integration Pattern](./0003-multi-carrier.md)
- [ADR 0003: Validação Runtime e Schemas Compartilhados](./0003-shared-zod-schemas.md)
- [ADR 0004: Gestão de Estado e Validação](./0004-validation-strategy.md)
- [ADR 0004: Escolha de Armazenamento de Sessão (Auth)](./0004-auth-storage-choice.md)
- [ADR 0005: Observabilidade e Resiliência](./0005-observability-resilience.md)
- [ADR 0005: Estratégia de Resiliência e Circuit Breakers](./0005-resilience-strategy.md)
- [ADR 0006: Governança de Código e Limites de Complexidade](./0006-governance-limits.md)
- [ADR 0007: Onboarding Automatizado e Massa de Dados](./0007-onboarding-seeding.md)

### Operação e banco

- [ADR 0008: Arquitetura Baseada em Features](./0008-feature-driven-architecture.md)
- [ADR 0009: Database Performance Perfection](./0009-database-performance-perfection.md)
- [ADR 0010: Post-Perfection Maintenance Loop](./0010-post-perfection-maintenance.md)
- [ADR 0011: Query Baseline & Defensive Timeouts](./0011-query-baseline-and-timeouts.md)
- [ADR 0012: In-App Database Observability](./0012-in-app-db-observability.md)
- [ADR 0013: Real Metrics, Anomaly Detection & SLO](./0013-real-metrics-anomaly-slo.md)
- [ADR 0014: SECURITY DEFINER como bloco de RLS](./0014-security-definer-rls-pattern.md)

### Navegação e integrações

- [ADR 0016: um só Voltar por viewport](./0016-navegacao-voltar.md)
- [ADR 0017: Braspress — só cotação e rastreio pela API](./0017-braspress-cotacao-e-rastreio.md)
- [ADR 0017: Rodonaves por consulta ativa e webhook fora do fluxo](./0017-rodonaves-webhook-fora-do-fluxo.md)
- [ADR 0018: quando a tela é modal e quando é rota](./0018-modal-ou-rota.md)
