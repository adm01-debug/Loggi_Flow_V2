# 4.5 — Botões sem handler

- **Origem**: seção 4 (blocos) da auditoria 2026-11-20.
- **Estado real**: CONCLUÍDO via PR #256 (`daa5f481`, 2026-11-21).
- **O que foi feito**: todos os botões inventariados ganharam handler real —
  `ExpeditionDetailsDialog` "Log Detalhado" → aba histórico; `AuditTrailViewer` restaurar em massa → `upsert` do `old_data` de logs DELETE (com contagem de sucesso/falhas); `IntegracaoBitrix` "Abrir CRM" → webhook configurado; `RastreamentoPublico` "CENTRAL" → WhatsApp de suporte; `FreightTableManager` "Importar CSV" → parse/validação por linha via `onAdd`; `RotaResultsList` "Contato"/"Email" → dados reais de `transportadoras` (tipo `useTransportadoraRotas` ampliado com `email_comercial`/`contato_comercial`/`whatsapp_operacional`); `NotificationCenter`/`UserNotificationCenter` → navegação para configurações; `AlertsPanel` → `/admin/telemetria`; `PerformanceChart` refresh (spinner) e maximizar (Fullscreen API); `TelemetryViewer` chevron expande/recolhe detalhe; `LogisticaReversa` Nova Solicitação (hook `create`), filtros por status, exportar CSV e diálogo de detalhes; `MobileQuickActions` AIAssistant → Sheet real do assistente; `Configuracoes` tab ativa via `?tab=`.
- **Verificação**: `tsc --noEmit` 0 erros, warning budget 103/105, vitest 306/306, build de produção OK, CI 100% verde, merge + deploy de produção `success`.
- **Status**: CONCLUÍDO (2026-11-21)

## Execução (2026-12-10) — achado 04-05 da auditoria 2026-12-05, RESOLVIDO

A reauditoria de 2026-12-05 encontrou 4 botões/divs sem ação, não cobertos pela rodada de 2026-11-21:

- `NegotiationAssistant.tsx:66,69` ("Argumentos" e "Aceitar Oferta") — **já corrigido por outro agente**
  em sessão anterior a esta, sem registro nesta ficha: `handleArgumentos` monta o texto de negociação e
  chama `onNegotiate` (ou copia para a área de transferência); `handleAceitar` chama `onAccept` (ou mostra
  toast confirmando a escolha). Existe `NegotiationAssistant.test.tsx` cobrindo os 3 cenários — roda limpo
  (`npx vitest run src/components/freight/NegotiationAssistant.test.tsx` → 3/3). Nenhuma mudança de código
  necessária aqui; só o registro.
- `InteligenciaFrete.tsx:721` ("PDF Detalhado") — **já corrigido por outro agente**: `onClick={handleExportarPDF}`
  (linha 775) já existe e gera o PDF de análise regional via `jsPDF`. Nenhuma mudança necessária.
- `RastreamentoRealTime.tsx:711,729` ("Gestor Logístico" e "Transportador Homologado Nexus") — **confirmado
  morto**: `cursor-pointer`, hover-scale e `ChevronRight` com `translate-x` simulavam navegação, mas não
  havia `onClick` em lugar nenhum da árvore. `UnifiedShipment` (`useUnifiedTracking.tsx`) não tem telefone,
  e-mail ou qualquer contato para "Gestor Logístico" nem para a transportadora — só o nome. Como não existe
  dado real para uma ação honesta (ligar, abrir CRM, etc.), o fix mínimo foi remover a affordance falsa:
  tirou-se `group cursor-pointer`, os `group-hover:*` ligados a ela e o ícone `ChevronRight` (e seu import,
  agora sem uso) dos dois blocos. Os cards continuam exibindo a informação, só sem prometer um clique que
  não faz nada.
- **Verificado**: `npx eslint src/pages/RastreamentoRealTime.tsx` limpo; `npx tsc --noEmit` 0 erros; sem
  teste existente para este arquivo (nada quebrou, nada a rodar).
