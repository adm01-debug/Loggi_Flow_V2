-- E107 (correcao) — devolve a leitura das colunas SEM segredo a quem precisa editar.
--
-- O QUE ACONTECEU
--   A 20261229200000 tirou, com razao, a credencial do alcance do usuario comum:
--   `REVOKE SELECT ON public.transportadoras FROM anon, authenticated` e uma view
--   `transportadoras_publicas` sem as colunas `credentials` e `credentials_cifradas`.
--   So que o REVOKE levou o SELECT da tabela INTEIRA, e com ele:
--     * o ADMINISTRADOR deixou de editar, homologar e excluir transportadora: o
--       UPDATE com filtro (`.eq(...)`) exige ler a coluna do filtro, e sem SELECT
--       na tabela o Postgres recusa antes de aplicar a policy;
--     * o calendario (useLogisticsCalendar.tsx) e a tela de transportadoras leem a
--       tabela direto e passaram a receber erro.
--   Medido no clone do coordenador: reabrir coluna a coluna resolve tudo, e a
--   credencial continua recusada (a coluna nao esta no GRANT).
--
-- O QUE MUDA
--   GRANT SELECT (todas as colunas menos credentials e credentials_cifradas) em
--   public.transportadoras para authenticated e service_role. Nada de policy nova,
--   nada de view nova: quem ja podia ler continua podendo, so que agora so o que
--   nao e segredo. `anon` continua sem nada.
--
--   A coluna de credencial segue inalcancavel pela API: o valor em claro so sai
--   para as edges por `transportadora_credencial_para_servidor` (service_role), e a
--   lista de chaves por `transportadora_credenciais_chaves`, que nunca devolve
--   valor.
--
-- Por que nao basta GRANT SELECT (lista) sem service_role: as edges usam
-- service_role, que ja tem SELECT de tabela inteira pela 20261229200000; o GRANT
-- aqui e so o de coluna, para o app. Nao mexe no que a edge le.
--
-- Idempotente. Desfazer: supabase/rollbacks/20261231230000_rollback_e107_colunas_sem_segredo.sql
-- =============================================================================

BEGIN;

-- Garante o que a 20261229200000 ja tinha feito (repetir nao custa nada).
REVOKE SELECT ON public.transportadoras FROM anon;

GRANT SELECT (
  id, razao_social, cnpj, nome_fantasia, contato_comercial, email_comercial,
  whatsapp_operacional, regioes_atendidas, prazo_medio_dias, api_disponivel,
  url_rastreamento, homologada, data_homologacao, score_performance,
  observacoes, created_at, updated_at, deleted_at, version,
  coverage_details, non_api_config, codigo_integracao, filial, rank,
  homologacao_origem, homologacao_singu_id, homologacao_validade,
  modal_padrao, tipo_frete_padrao, fator_cubagem, limite_peso_modal
) ON public.transportadoras TO authenticated;

-- leitura restrita intencional: transportadoras.cnpj contato comercial da empresa
-- leitura restrita intencional: transportadoras.email_comercial contato comercial da empresa
-- leitura restrita intencional: transportadoras.whatsapp_operacional contato comercial da empresa

-- Escrever continua como estava, MENOS o DELETE, que o laudo do coordenador
-- pediu fora: ninguem apaga transportadora, arquiva (a tela ja faz update
-- deleted_at). Nenhuma coluna de credencial entra em insert/update do app.
GRANT INSERT, UPDATE ON public.transportadoras TO authenticated;

COMMENT ON TABLE public.transportadoras IS
  'E107: authenticated le todas as colunas MENOS credentials e credentials_cifradas. O valor da credencial so sai para as edges por transportadora_credencial_para_servidor (service_role).';

NOTIFY pgrst, 'reload schema';

COMMIT;