# Política de Soft Delete — LogiFlow

## 📝 Visão Geral

O LogiFlow utiliza a estratégia de **Soft Delete** (Exclusão Lógica) para garantir a integridade referencial e possibilitar a recuperação de dados em caso de exclusão acidental.

## 🛠️ Implementação Técnica

Todas as tabelas que exigem histórico ou possuem relacionamentos complexos utilizam a coluna `deleted_at` (TIMESTAMP WITH TIME ZONE).

### Como excluir no front (regra real, revisada em 2026-12-02)

A regra é **gravar `deleted_at`**, nunca `.delete()`. Há dois caminhos válidos, e os dois são auditados
do mesmo jeito:

```typescript
// 1) Um registro, quando a tela não precisa de UX própria:
const { softDelete, restore } = useSoftDelete("minha_tabela", [
  ["minha-query-key"],
]);

// 2) Direto, quando a tela tem diálogo, seleção em lote ou mensagem própria
//    (é o que Clientes, Coletas, Envios, Fornecedores, FretesInternos e Transportadoras fazem):
await supabase
  .from("minha_tabela")
  .update({ deleted_at: new Date().toISOString() })
  .in("id", ids);
```

**Auditoria não depende do caminho escolhido**: as 6 tabelas desta política têm o trigger
`public.audit_log_trigger` (AFTER INSERT/UPDATE/DELETE, por linha), que grava `old_data`/`new_data` em
`public.audit_logs`. Por isso o `useSoftDelete` **não** insere mais em `audit_logs` à mão: era uma segunda
linha, mais pobre, para a mesma exclusão.

**Exclusão em lote**: `update` de `deleted_at` com a tabela escrita por extenso e `assertGravou` (ex.:
`src/pages/Clientes.tsx`, `bulkDeleteMut`); o `useBulkActions` foi apagado em 2026-12-23 sem consumidor. O `bulkDelete` físico foi
removido em 2026-12-02: ele fazia `.from(table).delete()` com a tabela em variável, que o gate não
enxergava, e apagaria dado de verdade em qualquer tabela desta lista. Exclusão física legítima é feita em
edge function, com `service_role`.

## 📋 Tabelas com Soft Delete

| Tabela            | Motivo                                                               |
| ----------------- | -------------------------------------------------------------------- |
| `entregas`        | Necessário manter histórico de fretes para auditoria financeira.     |
| `coletas`         | Histórico de coleta e vínculo com a entrega gerada.                  |
| `clientes`        | Cadastro referenciado por entregas e coletas.                        |
| `fornecedores`    | Cadastro referenciado por pagamentos e lançamentos.                  |
| `transportadoras` | Não podem ser excluídas fisicamente se houverem entregas vinculadas. |
| `fretes_internos` | Histórico de custo interno por período.                              |
| `metas_empresa`   | Meta removida volta ao padrão; a linha é reativada ao gravar.        |

A lista acima é derivada de `src/integrations/supabase/types.ts` (tabela com `deleted_at` na `Row`) e é
verificada por `npm run validate:soft-delete` (`scripts/ci/check-soft-delete.mjs`), que roda na CI em
`.github/workflows/ci-nexus.yml`: `.delete()` em qualquer uma dessas tabelas dentro de `src/` reprova a PR
— e, desde 2026-12-02, também reprova `.from(<variável>).delete()`, porque a tabela só se conhece em
tempo de execução e pode ser qualquer uma desta lista. Cadeia citada em comentário não reprova.

## 🔍 Regras de Consulta

Regra real, medida no banco oficial em 2026-12-02
(`origin/contexto:docs/contexto/supabase/`, pendência `docs/pendencias/01-18-views-ativas-purge.md`):

1.  **Filtro no front, não em view.** Não existe nenhuma view `v_active_<tabela>` para as 6 tabelas
    (a única view com `deleted_at` é `v_entregas_ativas`). Toda leitura que não quer registro na
    lixeira filtra explicitamente: `.is("deleted_at", null)`.
2.  **RLS não filtra `deleted_at`.** As policies de SELECT devolvem o registro excluído logicamente —
    **de propósito**: é o que permite a tela de lixeira e o `restore`. Mudar isso quebraria a
    restauração, então o filtro continua sendo responsabilidade da consulta.

## ♻️ Purge Policy

**Não há purge automático hoje**: nenhuma função de purge nem job de pg_cron apaga registro antigo
(verificado em `docs/contexto/supabase/cron.md`). O dado soft-deleted fica indefinidamente.

Criar o purge é **decisão do dono**, porque apaga dado de verdade e sem volta: envolve prazo de
retenção (a proposta antiga era 365 dias), impedimento legal/financeiro e ordem de exclusão entre
tabelas com FK. Enquanto não houver essa decisão, esta seção descreve a ausência, não uma promessa.
