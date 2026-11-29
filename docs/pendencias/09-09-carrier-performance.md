# 9.9 — get_carrier_performance_stats

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: ABERTO (reconciliação 2026-11-29)
- **Evidência (2026-11-29)**: origin/contexto:docs/contexto/supabase/functions/public/get_carrier_performance_stats__12ae32cb1ec02d01.sql, lido na íntegra: assinatura na linha 2 declara tempo_medio_coleta_horas numeric, e o SELECT final (linha correspondente a 'NULL::numeric' no corpo) ainda retorna NULL fixo para essa coluna — nenhum cálculo real. src/integrations/supabase/types.ts:5772 confirma o tipo gerado `tempo_medio_coleta_horas: number`. grep por 'tempo_medio_coleta_horas' em src/ só encontra essa linha de tipo (nenhum consumo). grep em supabase/functions/ não encontrou nenhuma ocorrência do campo. Os dois consumidores da RPC existem e batem com a ficha: src/pages/Transportadoras.tsx:211 e supabase/functions/ai-logistics-assistant/index.ts:116, ambos chamando supabase.rpc('get_carrier_performance_stats') sem ler o campo morto.
- **Falta (2026-11-29)**: Igual à ficha: decidir entre calcular o valor real (ex.: média do intervalo agendamento→coleta em `coletas` por transportadora) ou remover a coluna do RETURNS TABLE; qualquer opção é DDL em produção (migration + rollback + PR + decisão do dono).
