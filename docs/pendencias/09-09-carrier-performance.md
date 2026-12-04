# 9.9 — get_carrier_performance_stats

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO — funcao aplicada e exercitada em producao (2026-12-03)
- **Evidência (2026-11-29)**: origin/contexto:docs/contexto/supabase/functions/public/get_carrier_performance_stats__12ae32cb1ec02d01.sql, lido na íntegra: assinatura na linha 2 declara tempo_medio_coleta_horas numeric, e o SELECT final (linha correspondente a 'NULL::numeric' no corpo) ainda retorna NULL fixo para essa coluna — nenhum cálculo real. src/integrations/supabase/types.ts:5772 confirma o tipo gerado `tempo_medio_coleta_horas: number`. grep por 'tempo_medio_coleta_horas' em src/ só encontra essa linha de tipo (nenhum consumo). grep em supabase/functions/ não encontrou nenhuma ocorrência do campo. Os dois consumidores da RPC existem e batem com a ficha: src/pages/Transportadoras.tsx:211 e supabase/functions/ai-logistics-assistant/index.ts:116, ambos chamando supabase.rpc('get_carrier_performance_stats') sem ler o campo morto.
- **Falta (2026-11-29)**: Igual à ficha: decidir entre calcular o valor real (ex.: média do intervalo agendamento→coleta em `coletas` por transportadora) ou remover a coluna do RETURNS TABLE; qualquer opção é DDL em produção (migration + rollback + PR + decisão do dono).
- **Achado novo (2026-12-02), que mudou a decisão**: a ficha dizia "2 consumidores". São **zero
  leitores do campo** — e pior: `supabase/functions/ai-logistics-assistant/index.ts:116` chamava a RPC e
  **descartava o resultado**, lendo só `.error`. O prompt do modelo dizia
  "Top Transportadoras (Performance)" e mandava **apenas os nomes**: o assistente opinava sobre
  performance sem receber número nenhum.
- **Resolução (2026-12-02)**: calcular, não remover — porque agora existe quem leia.
  1. `supabase/migrations/20261202130000_tempo_medio_coleta_real.sql` (+ rollback): o
     `NULL::numeric` fixo virou o **atraso médio de coleta em horas** por transportadora, de
     `coletas.data_efetiva_coleta - coletas.data_prevista_coleta`, só em coleta com as duas datas e
     `deleted_at IS NULL`. Transportadora sem coleta medível continua **NULL**, não 0 — zero diria
     "coletou na hora exata", que é afirmação diferente de "não sei". Assinatura idêntica, então nenhum
     consumidor quebra na ida nem na volta.
  2. `ai-logistics-assistant` passou a **usar** as linhas que já buscava: o prompt agora traz, por
     transportadora, OTIF com o total de entregas e o atraso médio de coleta (ou "sem coleta medida").
     Novo tipo `CarrierStat` documenta que `null` significa ausência de medição.
- **Verificado**: `deno check` sem erro novo; suíte Deno 103 passed · 0 failed; contratos de
  `ai-logistics-assistant` 13 passed.
- **Falta (do dono)**: aplicar a migration — `aplicar-migration.yml` com
  `arquivo=supabase/migrations/20261202130000_tempo_medio_coleta_real.sql` e `confirmacao=APLICAR`.
  Até lá o campo continua `null` e o prompt mostra "sem coleta medida", que é verdade.

## Aplicação (2026-12-03) — RESOLVIDO

`20261202130000_tempo_medio_coleta_real.sql` aplicada em produção e registrada em `schema_migrations`.
`public.get_carrier_performance_stats()` existe **sem argumento** (o card chama assim) e responde sem
erro — antes da migration o PostgREST devolvia `function ... does not exist`.

```sql
begin;
set local request.jwt.claims = '{"sub":"d4de4b33-…","role":"authenticated"}';
set local role authenticated;
select * from public.get_carrier_performance_stats();
rollback;
```

Hoje devolve **nenhuma linha** porque o banco não tem entregas por transportadora; a chamada funciona e
passa a trazer dados no primeiro período com entrega. Também responde sem sessão (não é dado de usuário).
