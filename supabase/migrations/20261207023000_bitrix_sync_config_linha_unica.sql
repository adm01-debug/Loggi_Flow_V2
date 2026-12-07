-- bitrix_sync_config e configuracao unica da integracao. Sem restricao, o
-- upsert da tela (sem id) inseria uma linha nova a cada "Salvar" e o
-- .maybeSingle() da tela e da edge function bitrix24-integration passava a
-- falhar com "multiple rows". O indice garante no maximo uma linha.
-- Medido em 2026-12-07 no banco vivo: 0 linhas (nenhuma duplicata a limpar).
-- Se houver duplicatas ao aplicar, o CREATE falha: apague as antigas antes.
CREATE UNIQUE INDEX IF NOT EXISTS bitrix_sync_config_linha_unica
  ON public.bitrix_sync_config ((true));
