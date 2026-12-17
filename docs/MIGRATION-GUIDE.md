# 🚀 Guia de Migração Mock → Produção

> **DOCUMENTO HISTÓRICO — A MIGRAÇÃO QUE ELE DESCREVE NUNCA ACONTECEU ASSIM (revisado em 2026-12-02).**
> Não existe nenhum hook com sufixo `Real` (`find src -name "*Real*"` → vazio), e as migrations
> `saved_filters.sql`, `entity_versions.sql` e `activity_logs.sql` não existem no repo nem as tabelas no
> banco oficial. Os hooks reais usam o nome **sem** sufixo, por domínio (ADR 0008). Para o estado real:
> `origin/contexto:docs/contexto/00-INDEX.md` (banco e código) e as fichas
> `docs/pendencias/01-01-hooks-real-ausentes.md` e `01-04-tabelas-ausentes.md`.
> As tabelas abaixo foram corrigidas para dizer o que existe; o resto do texto é registro histórico.

## 📋 Visão Geral

Este guia documenta o processo de migração dos hooks com dados mockados para hooks com dados reais do Supabase, Bitrix24 e Lalamove.

## 🔄 Mapeamento Mock → Real

Conferido com `find src -name "<Nome>*"` em 2026-12-02. **Não há par mock/real: há um hook só, já ligado
ao Supabase.**

| Nome citado no guia       | Hook que existe de fato                       | Fonte de dados                                           |
| ------------------------- | --------------------------------------------- | -------------------------------------------------------- |
| `useAnalyticsReal`        | `src/hooks/analytics/useAnalytics.tsx`        | Supabase (entregas)                                      |
| `useDashboardMetricsReal` | `src/hooks/analytics/useDashboardMetrics.tsx` | RPC `get_dashboard_metrics()`                            |
| `useSLAMetricsReal`       | `src/hooks/logistics/useSLAMetrics.tsx`       | Supabase (entregas + transportadoras)                    |
| `useLogisticsCostsReal`   | `src/hooks/logistics/useLogisticsCosts.tsx`   | Supabase (entregas + custos)                             |
| `useGamificationReal`     | `src/hooks/gamification/useGamification.ts`   | Supabase (`achievements`, `reward_items`, `user_levels`) |
| `useLalamoveTrackingReal` | `src/hooks/logistics/useLalamoveTracking.tsx` | edge `lalamove-tracking`                                 |
| `useBitrix24Real`         | ❌ nunca existiu                              | o Bitrix24 é falado só pela edge `bitrix24-integration`  |

## 🛠️ Como Migrar

### Passo 1: Configurar Variáveis de Ambiente

```bash
# Copiar template
cp .env.example .env

# Preencher com valores reais
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=xxx
# NAO defina VITE_BITRIX24_WEBHOOK: a URL carrega o token e `VITE_` vai para o
# bundle publico. O webhook do Bitrix24 e secret de edge (BITRIX24_WEBHOOK_URL).
```

### Passo 2: Executar Migrations

```bash
# Instalar Supabase CLI
npm install -g supabase

# Login
supabase login

# Linkar projeto
supabase link --project-ref your-project-id

# Aplicar migrations
supabase db push
```

### Passo 3: Substituir Imports

```tsx
// Não há "antes e depois": o import correto é, e sempre foi, o hook sem sufixo.
import { useAnalytics } from "@/hooks";
```

### Passo 4: Testar em Ambiente de Dev

```bash
npm run dev
# Verificar console para erros
# Testar cada funcionalidade
```

## 📊 Migrations Necessárias

Conferido em 2026-12-02 com `ls supabase/migrations/` e com
`origin/contexto:docs/contexto/supabase/tables/`. **Nenhum destes arquivos existe no repo**; os nomes eram
aspiracionais. O histórico real são as 276 migrations datadas em `supabase/migrations/`.

| Migration citada        | Existe? | O que existe no banco                                                                                                                                   |
| ----------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gamification_real.sql` | ❌      | as tabelas `achievements`, `user_achievements`, `reward_items`, `reward_purchases`, `user_levels`, `user_ranks` existem, criadas por migrations datadas |
| `lalamove_orders.sql`   | ❌      | o rastreio grava em `rastreamento_historico` / `rastreamento_alertas`; pedido/cotação da Lalamove **não** tem tabela (ficha 05-02)                      |
| `saved_filters.sql`     | ❌      | nada (ficha 01-04)                                                                                                                                      |
| `entity_versions.sql`   | ❌      | coluna `version` + trigger `increment_version_column()`                                                                                                 |
| `activity_logs.sql`     | ❌      | `audit_logs`                                                                                                                                            |

## 🔐 Variáveis de Ambiente

Nomes conferidos em `.env.example` e `src/integrations/supabase/client.ts` em 2026-12-02.
**Tudo que começa com `VITE_` vai para o bundle e é público** — por isso chave de servidor nunca é `VITE_`.

| Variável                                   | Onde vive                   | Observação                                                                                                                                                                                                                            |
| ------------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`                        | Vercel (build)              | pública                                                                                                                                                                                                                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY`            | Vercel (build)              | pública; é o nome atual — `VITE_SUPABASE_ANON_KEY` é o nome antigo                                                                                                                                                                    |
| `LALAMOVE_API_KEY` / `LALAMOVE_API_SECRET` | **secret de edge function** | nunca no Vercel, nunca `VITE_`                                                                                                                                                                                                        |
| ~~`VITE_BITRIX24_WEBHOOK`~~                | **não usar**                | a URL do webhook contém o token; como `VITE_` ela foi publicada no bundle. O destino certo é o secret de edge `BITRIX24_WEBHOOK_URL`, e a URL antiga precisa ser rotacionada (ficha `docs/pendencias/05-14-vite-bitrix24-webhook.md`) |

## 🧪 Checklist de Validação

- [ ] Supabase conectado e autenticação funcionando
- [ ] Dashboard carregando dados reais
- [ ] Métricas de SLA calculando corretamente
- [ ] Custos logísticos com valores reais
- [ ] Gamificação persistindo XP e conquistas
- [ ] Lalamove criando e rastreando pedidos
- [ ] Bitrix24 sincronizando SPAs

## ⚠️ Troubleshooting

### Erro: "Supabase connection failed"

```bash
# Verificar URL e chave
echo $VITE_SUPABASE_URL
# Testar conexão
curl -H "apikey: $VITE_SUPABASE_PUBLISHABLE_KEY" "$VITE_SUPABASE_URL/rest/v1/"
```

### Erro: "Bitrix24 401 Unauthorized"

```bash
# Verificar se webhook está ativo
# Gerar novo token em Bitrix24 > Configurações > REST API
```

### Erro: "Lalamove signature invalid"

```bash
# Verificar timezone do servidor
# API key e secret devem ser do ambiente correto (sandbox vs prod)
```

## 📈 Performance

Para grandes volumes de dados:

1. **Paginação**: Use `usePagination` hook
2. **Cache**: TanStack Query já faz cache automático
3. **Índices**: Verificar índices no Supabase
4. **Edge Functions**: Para operações pesadas

## 🔗 Links Úteis

- [Supabase Docs](https://supabase.com/docs)
- [Bitrix24 REST API](https://training.bitrix24.com/rest_help/)
- [Lalamove API](https://developers.lalamove.com/)
- [TanStack Query](https://tanstack.com/query/latest)
