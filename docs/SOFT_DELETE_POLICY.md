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

**Exclusão em lote**: use `bulkSoftDelete`/`bulkRestore` de `useBulkActions`. O `bulkDelete` físico foi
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

A lista acima é derivada de `src/integrations/supabase/types.ts` (tabela com `deleted_at` na `Row`) e é
verificada por `npm run validate:soft-delete` (`scripts/ci/check-soft-delete.mjs`), que roda na CI em
`.github/workflows/ci-nexus.yml`: `.delete()` em qualquer uma dessas tabelas dentro de `src/` reprova a PR
— e, desde 2026-12-02, também reprova `.from(<variável>).delete()`, porque a tabela só se conhece em
tempo de execução e pode ser qualquer uma desta lista. Cadeia citada em comentário não reprova.

## 🔍 Regras de Consulta

1.  **Views:** Todas as tabelas com soft delete devem ter uma view `v_active_<tabela>` que filtra `deleted_at IS NULL`.
2.  **RLS:** As políticas de RLS devem, por padrão, filtrar registros onde `deleted_at` não é nulo para usuários não-administradores.

## ♻️ Purge Policy

Registros com `deleted_at` superior a **365 dias** são elegíveis para exclusão física via job de manutenção mensal, desde que não haja impedimento legal ou financeiro.
