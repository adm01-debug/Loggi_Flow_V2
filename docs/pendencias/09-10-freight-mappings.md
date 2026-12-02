# 9.10 — freight_integration_mappings

- **Origem**: seção 9 (BANCO) da auditoria 2026-11-20.
- **Estado real**: PARCIAL — a UI passou a gravar na tabela pelo PR #262 (`e6c1374`):
  `src/pages/ConfiguracoesFrete.tsx:201-207` (`toggleMapping`, update de `is_active`) e `:220-237`
  (`addMapping`, insert com `source_type`/`mapping_config`/`is_active`); a leitura está em `:154-164`
  (`useQuery` com `queryKey: ["freight-integration-mappings"]`). No backend, nenhuma edge function lê a
  tabela: `grep -r freight_integration_mappings supabase/functions/` não retorna nenhum arquivo, e
  `supabase/functions/carrier-webhook-receiver/index.ts` e `supabase/functions/nexus-webhook-receiver/index.ts`
  (destino padrão gravado em `:230`) não a consultam. No banco (`origin/contexto
docs/contexto/supabase/tables/public/freight_integration_mappings.md`) a tabela existe com RLS e 2
  policies (admin ALL, SELECT).
  **Falta**: nenhuma edge function consome `mapping_config`/`is_active`; ligar/desligar um "gateway" na
  tela não muda o processamento dos webhooks. Falta o `carrier-webhook-receiver`/`nexus-webhook-receiver`
  consultarem o mapeamento ativo da transportadora antes de processar, ou documentar explicitamente que a
  tela é apenas cadastro sem efeito no fluxo.
- **Status**: RESOLVIDO (2026-12-02) — o interruptor da tela passou a valer no processamento
- **Evidência (2026-11-29)**: Confirmado por leitura direta: src/pages/ConfiguracoesFrete.tsx:154-164 (leitura), :201-207 (toggleMapping/update is_active), :220-237 (addMapping/insert com mapping_config.endpoint_url default '/functions/v1/nexus-webhook-receiver'), vindas do PR #262 (e6c1374 — confirmado em git log). grep -r 'freight_integration_mappings' em supabase/functions/ não retorna nenhum arquivo; carrier-webhook-receiver/index.ts e nexus-webhook-receiver/index.ts (os dois únicos arquivos que citam 'webhook-receiver' no grep) não consultam a tabela.
- **Falta (2026-11-29)**: Nenhuma edge function lê mapping_config/is_active; ligar/desligar o 'gateway' na tela não afeta o processamento real dos webhooks. Falta o carrier-webhook-receiver/nexus-webhook-receiver consultarem o mapeamento ativo, ou documentar que a tela é só cadastro.

## Execução (2026-12-02) — RESOLVIDO

A tela `/configuracoes-frete` ligava e desligava o "gateway" por transportadora
(`freight_integration_mappings.is_active`) e **nenhuma** edge function lia essa coluna: o
interruptor não afetava nada. Agora `supabase/functions/carrier-webhook-receiver/index.ts`
consulta o mapeamento depois da validação de contrato e **recusa o evento com 403
`gateway_inativo`** quando existe mapeamento desligado para aquela transportadora.

Duas decisões, com motivo:

- **Sem mapeamento, nada muda.** Quem nunca cadastrou gateway continua sendo aceito como antes —
  do contrário o fix viraria uma quebra para todos os webhooks em produção.
- **Só compara quando o identificador é um uuid.** `carrier_id` chega de fora como string
  livre (`minLength: 2`); comparar "RTE" com uma coluna `uuid` faz o PostgREST devolver 22P02 e
  a função cairia num 500 sem relação com o evento. O guarda está em
  `supabase/functions/_shared/uuid.ts` (novo), com o motivo escrito.

De quebra, três erros de tipo que estavam parados nas edge functions foram corrigidos
(`carrier-webhook-receiver` chamava `log.*` com string onde o logger espera objeto;
`_shared/weather.ts` passava `string | undefined` para `encodeURIComponent`;
`rodonaves-api/index_test.ts` importava `config` do dotenv do std 0.208, que exporta `load` — a
chamada lançava e caía no catch, ou seja o `.env` **nunca** era lido nesse teste). Com isso
`deno test` passou a rodar **com** checagem de tipos na CI (`--no-check` removido de
`ci-nexus.yml`): 107 passed | 0 failed, 0 erro de tipo, medido com deno 1.46.3.
