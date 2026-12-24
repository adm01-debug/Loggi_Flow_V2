-- Primeiro destino do barramento do Loggi: `coleta.realizada` -> Estoki V2.
--
-- POR QUE O ESTOKI, E SO ELE (decisao de 2026-12-23, com evidencia):
--   * `ECOSSISTEMA/capitulos/B-MATRIZ-DE-INTEGRACOES.md:604` (evento 20):
--     "coleta.realizada | Loggi Flow V2 | Estoki V2 (cria o recebimento)".
--   * O contrato do kit diz o mesmo em `contratos/eventos/coleta.realizada/v1.json`:
--     "Coleta no fornecedor realizada; abre o recebimento no Estoki. Dono: Loggi_Flow_V2."
--   * Os outros quatro fatos do Loggi (`despacho.data_confirmada`, `frete_final.apurado`,
--     `pedido.despachado`, `pedido.entregue`) NAO entram ainda: na matriz o consumidor
--     deles e o Champions, marcado [A CONSTRUIR]/[PARCIAL] — mandar agora so encheria
--     `outbox_entregas` de falha. Entram quando o Champions publicar a entrada.
--
-- ESTADO MEDIDO NO BANCO OFICIAL `jvfhclubfpxrtrrazrgr` EM 2026-12-23:
--   `evento_destinos` 0 linhas, `outbox` 0, os 7 gatilhos publicadores vivos e o job
--   `eventos-despachante-1m` ativo (migration 20261218034500, aplicada hoje). Faltava
--   so o destino — e por isso `eventos_publicar` registrava `sem_destino`.
--
-- DEPENDE DE UM SEGREDO COMPARTILHADO: a entrega so e aceita quando o valor de
-- `PROMO_EVENTOS_ESTOKI` (chave `ativa`) deste projeto estiver na lista
-- `PROMO_EVENTOS_WEBHOOK_SECRETS` do Estoki. Enquanto nao estiver, a entrega falha e
-- e retentada ate `max_tentativas` — nada se perde. O valor NUNCA entra aqui (regra §8).
--
-- IDEMPOTENTE: nao duplica se ja existir destino com o mesmo nome.
-- Rollback: supabase/rollbacks/20261223180000_rollback_destino_estoki.sql

INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, nome_chave, ativo, max_tentativas)
SELECT 'estoki.inbox',
       'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
       ARRAY['coleta.realizada'],
       'PROMO_EVENTOS_ESTOKI',
       'ativa',
       true,
       8
WHERE NOT EXISTS (SELECT 1 FROM public.evento_destinos d WHERE d.nome = 'estoki.inbox');
