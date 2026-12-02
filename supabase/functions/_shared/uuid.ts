/**
 * Reconhece um uuid (qualquer versao) para decidir se um identificador recebido
 * de fora pode ser comparado com uma coluna `uuid` do Postgres.
 *
 * Sem este guarda, um `carrier_id` que nao e uuid (ex. "RTE") faz o PostgREST
 * devolver 22P02 (invalid input syntax for type uuid) e a funcao cai num 500
 * que nao tem nada a ver com o evento recebido.
 */
export const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
