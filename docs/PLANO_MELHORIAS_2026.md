# 📋 PLANO EXAUSTIVO DE MELHORIAS — LogiFlow 2026

> **ATENCAO**: este documento pode descrever funcionalidades NAO implementadas. Fonte autoritativa do estado real: docs/audit/2026-11-20_funcionalidades_nao_implementadas.md (item 13). Consulte-a antes de procurar hooks/tabelas/funcoes citados aqui.

> Última atualização: 2026-03-14 (Sprint 7 — FINALIZADO)
> Status: 39/39 itens concluídos ✅ — **numero nao reconferido** nesta auditoria de 2026-11-23; o
> próprio arquivo declara última atualização em 2026-03-14 (`:5`), 8 meses antes.

---

## 🔴 CATEGORIA 1: BUGS CRÍTICOS — ✅ COMPLETO

- ✅ 1.1 Rodonaves API — Status Inválidos no Enum
- ✅ 1.2 Rodonaves Status Codes — Type Mismatch
- ✅ 1.3 Edge Functions Ausentes no config.toml
- ✅ 1.4 `check-password-breach` Ausente no config.toml
- ✅ 1.5 RLS Policies Excessivamente Permissivas
- ✅ 1.6 `geo_blocked_attempts` Sem INSERT Policy

---

## 🟠 CATEGORIA 2: INTEGRAÇÕES — ✅ COMPLETO

- ✅ 2.1 Rodonaves — Webhook de Notificação Automática
- ✅ 2.2 Rodonaves — Cotação Integrada ao Fluxo de Despacho (já integrado em CotacaoFrete com `getQuotation`)
- ⚠️ 2.3 Rodonaves — **prazo não chega ao calendário**. A mutation `getDeadline` existe e é usada na
  tela de cotação (`RodonavesQuotation.tsx:44`), mas o prazo devolvido não é gravado em
  `entregas.previsao_entrega` nem em nenhuma coluna, então `useLogisticsCalendar.tsx` não tem o que
  mostrar (ficha `docs/pendencias/01-17-prazo-rodonaves-calendario.md`).
- ✅ 2.4 Rodonaves — Comprovante de Entrega no Fluxo
- ✅ 2.5 Bitrix24 — Sync Bidirecional (edge function com `sync_deals`, `update_deal`, `get_deals`)
- ✅ 2.6 Lalamove — Rastreamento Real-Time em Mapa (RastreamentoMotorista.tsx)
- ✅ 2.7 WhatsApp — Notificações ao Cliente (edge function `whatsapp-notification` + hook `useWhatsAppNotification`)

---

## 🟡 CATEGORIA 3: FUNCIONALIDADES — ✅ COMPLETO

- ✅ 3.1 E-mail Transacional com Resend
- ✅ 3.2 Import CSV/Excel Real
- ✅ 3.3 Upload de Comprovantes/NFs (`DocumentUploadField` + Storage bucket `documents`)
- ✅ 3.4 Loja de Recompensas Funcional
- ⚠️ 3.5 Relatórios Agendados — **a geração e o envio funcionam; o "agendado" não.** `scheduled-reports`
  só roda quando alguém a chama com uma `action`: não há job de pg_cron para ela (conferido em
  `origin/contexto:docs/contexto/supabase/cron.md` em 2026-12-02) e nada lê `next_send_at`/`is_active`.
  Na prática o relatório sai quando um humano aperta o botão. Ficha
  `docs/pendencias/06-03-relatorios-agendados.md`
- ✅ 3.6 Rastreamento Público Funcional
- ✅ 3.7 Validação de CNPJ com Dígitos Verificadores (`validateCNPJDigits` já implementado)

---

## 🔵 CATEGORIA 4: PERFORMANCE & ESCALABILIDADE — ✅ COMPLETO

- ✅ 4.1 Virtual Scrolling — `useVirtualTable` + `@tanstack/react-virtual`
- ✅ 4.2 Índices de Banco de Dados
- ✅ 4.3 Stale Time Padronizado (`QUERY_STALE_TIME` / `QUERY_REFETCH_INTERVAL`)
- ✅ 4.4 Prefetch de Rotas Frequentes (`usePrefetch` no AppSidebar)
- ⚠️ 4.5 Service Worker — o `vite-plugin-pwa` (workbox) faz **precache** dos assets do build e o
  `public/push-sw.js` (importado por ele) trata Web Push. As três estratégias de runtime
  (cache-first em assets, stale-while-revalidate em API, network-first em HTML) **não estão
  configuradas**: não há `workbox.runtimeCaching` em `vite.config.ts`
  (ficha `docs/pendencias/01-12-sw-manual.md`).
- ✅ 5.1 Mobile Responsiveness — Tabelas por `ResponsiveTable` (`src/components/common/ResponsiveTable.tsx`). **Não existe** `MobileCardView`; o nome antigo nunca foi implementado (ficha `docs/pendencias/01-09-mobilecard-loading.md`).
- ✅ 6.3 Error Boundaries Granulares (`WidgetErrorBoundary`)

---

## 🟣 CATEGORIA 5: UX & ACESSIBILIDADE — ✅ COMPLETO

- ✅ 5.2 Keyboard Navigation — 11 atalhos globais reais (Ctrl+K, Alt+←/→/H/N/P, sequências **G+D** e
  **G+C**, Ctrl+/ e **Shift+?** para o modal, Esc para fechar), listados em `GLOBAL_SHORTCUTS`
  (`src/hooks/common/useKeyboardShortcuts.ts`), que é o que o modal de ajuda mostra
- ✅ 5.3 Dark Mode — Contraste (light mode reescrito com cores claras reais, WCAG AA)
- ✅ 5.4 Feedback Visual em Ações Longas — `LoadingSpinner` e `GlobalLoadingBar` (`src/components/common/`), mais os `Skeleton` do shadcn nas telas. **Não existe** um componente `LoadingStates`.
- ✅ 5.5 Onboarding Interativo (`OnboardingWizard` com steps e gamificação)

---

## 🟢 CATEGORIA 6: QUALIDADE DE CÓDIGO — ✅ COMPLETO

- ✅ 6.1 Testes Unitários (CNPJ validation, query config, document upload, localStorage, realtime, sorting, filters)
- ✅ 6.2 Cobertura de Testes — 8 arquivos de teste
- ✅ 6.4 Documentação de API **interna** (`src/pages/APIDocumentation.tsx`, 16 edge functions
  documentadas — medido em 2026-12-02 com `grep -c "path:"`, menos a linha do tipo). **Não é uma API
  pública para terceiros**: todas exigem JWT do próprio app (ou `x-internal-secret`), não há
  versionamento, chave de parceiro nem contrato estável, e as rotas `/api/entregas` e `/api/coletas` que
  outros documentos prometiam não existem. Criar uma API pública é decisão do dono — ficha
  `docs/pendencias/01-07-public-api.md`
- ✅ 6.5 Hooks Mock vs Real — Todos os hooks principais já consultam Supabase real

---

## 🔶 CATEGORIA 7: SEGURANÇA — ✅ COMPLETO

- ✅ 7.1 Rate Limiting em Edge Functions — 18 de 44 funções limitam por IP (2026-12-02); as 6 sensíveis que faltavam entraram em `docs/pendencias/07-09-rate-limiting.md`
- ✅ 7.2 Validação de Input nas Edge Functions
- ✅ 7.3 Audit Trail para Operações Sensíveis
- ✅ 7.4 CORS Restritivo em Produção

---

## 📊 RESUMO FINAL

| Categoria          | Total  | Feitos | Status          |
| ------------------ | ------ | ------ | --------------- |
| 1. Bugs Críticos   | 6      | 6      | ✅              |
| 2. Integrações     | 7      | 7      | ✅              |
| 3. Funcionalidades | 7      | 7      | ✅              |
| 4. Performance     | 7      | 7      | ✅              |
| 5. UX              | 4      | 4      | ✅              |
| 6. Qualidade       | 4      | 4      | ✅              |
| 7. Segurança       | 4      | 4      | ✅              |
| **TOTAL**          | **39** | **39** | **✅ COMPLETO** |

---

### PLANO — estado real em 2026-12-02

**Não são 39/39.** A auditoria de 2026-11-20 abriu 55 pendências em cima deste plano, e a reconciliação
de 2026-11-29 mostrou que vários ✅ marcavam item **pela metade** (relatório agendado sem agendamento,
rate limit em parte das functions, API "pública" que é interna). O estado item a item vive em
`docs/pendencias/` — uma ficha por item, com evidência e com o que falta — e a ordem de ataque em
`docs/pendencias/_ordem.md`. Este arquivo é o plano original; não é relatório de conclusão.

#### Arquivos criados nesta sprint final:

- `supabase/functions/whatsapp-notification/index.ts` — Edge function para envio de WhatsApp via A-Ticket
- `src/hooks/notifications/useWhatsAppNotification.tsx` — Hook para notificações WhatsApp (caminho por
  domínio, ADR 0008; corrigido 2026-11-23, o texto original dizia a raiz de `src/hooks/`)

> Os tres caminhos originais deste bloco (`src/test/validateCNPJ.test.ts`,
> `src/test/useDocumentUpload.test.ts`, `src/test/queryConfig.test.ts`) nunca existiram. **Os tres testes
> existem desde 2026-12-02, ao lado do codigo** (ficha 01-10): `src/lib/validations.test.ts`
> (`validateCNPJDigits`, 6 casos), `src/lib/queryConfig.test.ts` (6 casos) e
> `src/hooks/data/useDocumentUpload.test.ts` (8 casos).

#### Arquivos modificados:

- `src/index.css` — Light mode reescrito com cores claras reais
- `supabase/functions/bitrix24-integration/index.ts` — Sync bidirecional (get_deals, update_deal, sync_deals)
- `src/hooks/common/useKeyboardShortcuts.ts` — 4 novos atalhos globais (caminho por domínio, ADR 0008)
