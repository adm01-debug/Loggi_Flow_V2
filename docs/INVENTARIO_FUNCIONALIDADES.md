# 🛡️ INVENTÁRIO DE FUNCIONALIDADES LOGIFLOW — 10/10

> **ATENCAO**: este documento pode descrever funcionalidades NAO implementadas. Fonte autoritativa do estado real: docs/audit/2026-11-20_funcionalidades_nao_implementadas.md (item 13). Consulte-a antes de procurar hooks/tabelas/funcoes citados aqui.

Este é o inventário oficial e consolidado de todas as funcionalidades, módulos e infraestrutura do ecossistema LogiFlow, unificando auditorias, planos de melhoria e manuais técnicos.

---

## 📊 1. VISÃO GERAL DO SISTEMA (Stack & Arquitetura)

O LogiFlow é uma plataforma de gestão logística de alta performance, construída com foco em escalabilidade, segurança e experiência do usuário (UX).

- **Frontend**: React 18+, Vite, TypeScript 5 (Strict Mode).
- **Backend/DB**: Supabase (PostgreSQL), Edge Functions (Deno).
- **UI/UX**: Tailwind CSS, Shadcn/UI, Lucide Icons, Framer Motion.
- **Estado/Dados**: TanStack Query v5 (React Query). As chaves de query são literais por hook; `src/lib/queryKeys.ts` (`QUERY_KEYS`) é utilitário opcional para invalidação cruzada entre módulos, não o padrão obrigatório (decisão registrada em `docs/pendencias/09-12-query-keys.md`, 2026-12-02).
- **Segurança**: RLS (Row Level Security), MFA, Geo-Blocking, Audit Trail.
- **PWA**: Suporte Offline, Service Workers, Manifesto Mobile.

---

## 📦 2. MÓDULOS FUNCIONAIS (Domínios de Negócio)

### 2.1 Gestão de Coletas (Pickups)

- **Fluxo Completo**: Criação, agendamento, coleta efetiva e conferência de volumes.
- **Divergências**: Detecção automática de discrepâncias entre peso declarado e aferido.
- **Modos Operacionais**: Suporte para Lalamove (on-demand) e Transportadoras Tradicionais.
- **Status Real-time**: Sincronização automática via Supabase Realtime.

### 2.2 Gestão de Entregas (Shipping & Kanban)

- **Kanban Logístico**: Board visual (Pendente -> Despachado -> Entregue).
- **Gestão de Boxes**: Controle físico de 16 boxes de expedição com Drag-and-Drop.
- **Rastreamento Público**: Portal externo para consulta de status via link (sem necessidade de login).
- **Comprovantes**: Sistema de upload e visualização de fotos/PDFs de entregas.

### 2.3 Gestão Financeira e Inteligência de Frete

- **Cotação Multicanal**: Comparativo em tempo real (Rodonaves, Melhor Envio, Lalamove).
- **Auditoria de Faturas**: Cruzamento automático de Valor Cotado vs. Valor Faturado via Importação (CSV/Excel).
- **Simulador de Cenários**: Ferramenta preditiva baseada em volumes históricos para otimização de custos.

### 2.4 Gamificação (Task Gifts)

- **Sistema de Progressão**: Níveis, XP e Medalhas baseados em performance operacional.
- **Loja de Recompensas**: Resgate de benefícios utilizando moedas virtuais acumuladas.
- **Ranking (Leaderboard)**: Comparativo de eficiência entre operadores e equipes.

---

## 🤖 3. INTELIGÊNCIA ARTIFICIAL E AUTOMAÇÃO

### 3.1 Assistente Logístico (IA)

- **Contexto Operacional**: Integração com Gemini 2.0 Flash que analisa o dashboard em tempo real.
- **Sugestões Proativas**: Recomendação de transportadoras com base em SLA e custo-benefício.
- **Previsão de Atrasos**: Análise de riscos baseada em clima, trânsito e histórico.

### 3.2 Motor de Automação

- **Gatilhos (Triggers)**: Automações baseadas em eventos (ex: Alerta via WhatsApp em caso de atraso > 24h).
- **Webhooks**: Integração de entrada e saída para sistemas ERP/CRM de terceiros.

---

## 🔌 4. CATÁLOGO DE INTEGRAÇÕES

| Parceiro                 | Funcionalidades Integradas                                                                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rodonaves RTE**        | Cotação, Coleta, Rastreamento e Webhooks.                                                                                                                                                                                                                                                               |
| **Lalamove**             | Rastreamento real-time no mapa, criação de pedidos on-demand.                                                                                                                                                                                                                                           |
| **Melhor Envio**         | Cotação em massa e geração de etiquetas de postagem.                                                                                                                                                                                                                                                    |
| **Bitrix24**             | Sincronização bidirecional de Deals (Negócios) e Contatos.                                                                                                                                                                                                                                              |
| **WhatsApp (Evolution)** | Notificações automáticas de status para o cliente final.                                                                                                                                                                                                                                                |
| **Resend**               | Envio de e-mails transacionais (Auditoria, Login, Alertas).                                                                                                                                                                                                                                             |
| **MapLibre GL**          | Visualização de frotas e entregas em mapa, com estilos **gratuitos e sem token** (CARTO/OpenStreetMap e ESRI — `src/lib/mapStyles.ts`), depois da revogação do token herdado do Lovable. **Não há roteirização**: nenhum cálculo de rota é feito hoje (`docs/pendencias/01-16-roteirizacao-mapbox.md`). |

---

## 🔐 5. SEGURANÇA E RESILIÊNCIA

- **Geo-Blocking**: Bloqueio e auditoria de acessos por localização IP.
- **Auditoria (Audit Trail)**: Rastro completo de alterações (Quem, Quando, O que) em todas as tabelas.
- **Soft Delete**: Recuperação de dados deletados acidentalmente via coluna `deleted_at`.
- **Integridade Financeira**: Triggers de banco de dados que impedem valores inconsistentes/negativos.
- **MFA & Passkeys**: Autenticação moderna para proteção de contas administrativas.

---

## 🎨 6. DESIGN SYSTEM E UX

- **Acessibilidade**: Conformidade WCAG AA, SkipLinks e suporte a leitores de tela.
- **Navegação Power User**: busca global (⌘/Ctrl+K), 5 atalhos com Alt (←, →, H, N, P), as sequências
  **G+D** (Dashboard) e **G+C** (Coletas) e o modal de ajuda em Ctrl+/ ou Shift+?. A lista do modal
  sai de `GLOBAL_SHORTCUTS` (`src/hooks/common/useKeyboardShortcuts.ts`), que só traz atalho com
  handler registrado.
- **Modos de Visualização**: Suporte a Dark/Light Mode e densidades Compact/Comfortable.
- **Feedback Sensorial**: Web Audio API para confirmações de sucesso/erro e Global Loading Bar.

---

## 📉 7. STATUS DAS FUNCIONALIDADES (INVENTÁRIO DETALHADO)

Este guia indica a localização e o estado de implementação de cada recurso.

| Módulo          | Funcionalidade        | Status      | Localização/Componente                                                                                                                                                                                                                                                                                                                  |
| --------------- | --------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core**        | Dashboard Real-time   | ✅ Produção | `Dashboard.tsx`, `useDashboardMetrics` (**não existe** `useDashboardMetricsReal`)                                                                                                                                                                                                                                                       |
| **Core**        | Kanban de Entregas    | ✅ Produção | `KanbanEntregas.tsx` (`useQuery` local; **não existe** `useShipping`)                                                                                                                                                                                                                                                                   |
| **Logística**   | Rastreamento Lalamove | ✅ Produção | `RastreamentoMotorista.tsx`                                                                                                                                                                                                                                                                                                             |
| **Logística**   | Cotação Rodonaves     | ✅ Produção | `CotacaoFrete.tsx`, `useQuotationFlow` + `useRodonavesTracking` (**não existe** `useRodonaves`)                                                                                                                                                                                                                                         |
| **Financeiro**  | Auditoria de Fretes   | ✅ Produção | `ConciliacaoFinanceira.tsx`, `useLogisticsCosts` (**não existe** `useLogisticsCostsReal`)                                                                                                                                                                                                                                               |
| **AI**          | Assistente Contextual | ✅ Produção | `AIAssistant.tsx` (chama a edge `ai-logistics-assistant` por `fetch` direto + `useHistoricoChat`; **não existe** `useAIAssistant`)                                                                                                                                                                                                      |
| **Gamificação** | Loja de Prêmios       | ✅ Produção | `LojaRecompensas.tsx`, `useGamification` (**não existe** `useGamificationReal`)                                                                                                                                                                                                                                                         |
| **Segurança**   | Gestão de Sessões     | ✅ Produção | `Seguranca.tsx`, `useDeviceSessions`                                                                                                                                                                                                                                                                                                    |
| **Admin**       | Documentação API      | ✅ Produção | `APIDocumentation.tsx`                                                                                                                                                                                                                                                                                                                  |
| **Mobile**      | PWA / Offline         | ✅ Produção | Service worker gerado pelo `vite-plugin-pwa` (workbox, precache do bundle) + `public/push-sw.js` com os handlers de Web Push, importado por ele (`vite.config.ts`, `workbox.importScripts`). **Não há `runtimeCaching` configurado** — o precache cobre os assets do build, não chamadas de API (`docs/pendencias/01-12-sw-manual.md`). |

---

## 📚 8. REFERÊNCIAS HISTÓRICAS

Os seguintes documentos contêm o histórico detalhado das evoluções:

- `docs/MELHORIAS.md`: Histórico da v4.0.
- `docs/PLANO_MELHORIAS_2026.md`: Sprint de bugs e integrações críticas.
- `docs/audit/historico/RELATORIO_PERFEICAO_FINAL.md`: resumo da sprint da meta 10/10 — **retrato datado**, não certifica o estado presente.
- `docs/audit/historico/PERFEICAO_10_10.md`: detalhamento da mesma sprint, igualmente histórico.
- `docs/ARCHITECTURE.md`: Detalhes técnicos da infraestrutura.

---

**Última atualização consolidada:** 12 de Maio de 2026.
**Status Geral:** documento de maio de 2026, mantido como referência histórica; o estado presente está em `docs/qa/03-ACHADOS.md`.
