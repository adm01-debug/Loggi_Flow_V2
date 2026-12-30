import { z } from "zod";

/**
 * Schemas compartilhados das edge functions.
 *
 * Revisado em 2026-12-02 (fichas `09-11-zod-compartilhado` e `11-01-testes-espelho`):
 * os valores abaixo passaram a espelhar o banco oficial e os validadores do front,
 * e `tests/contracts/nexus-contracts.spec.ts` é o gate que reprova se divergirem.
 */

/**
 * `public.entrega_status` do banco oficial, na ordem do enum
 * (`origin/contexto:docs/contexto/supabase/types-enums.md`, medido 2026-12-02).
 *
 * O enum antigo deste arquivo tinha `pendente`, `coletado`, `atrasado` e
 * `cancelado`, que **não existem** no banco, e não tinha `aguardando_producao`,
 * `pronto_despacho`, `cotacao_frete`, `nf_emitida`, `ocorrencia` nem `finalizado`,
 * que existem — só 4 dos 8 valores batiam.
 */
export const ENTREGA_STATUS = [
  "aguardando_producao",
  "pronto_despacho",
  "cotacao_frete",
  "nf_emitida",
  "despachado",
  "em_transito",
  "saiu_entrega",
  "entregue",
  "ocorrencia",
  "finalizado",
  "cancelada",
] as const;

/** `public.coleta_status` do banco oficial, na ordem do enum. */
export const COLETA_STATUS = [
  "aguardando_liberacao",
  "solicitada",
  "em_transito",
  "chegou_expedicao",
  "conferencia_ok",
  "divergencia",
  "finalizada",
  "cancelada",
] as const;

/** CEP com ou sem hífen — mesmo formato aceito por `src/lib/validations.ts`. */
const CEP_PATTERN = /^\d{5}-?\d{3}$/;

/** CNPJ em 14 dígitos ou formatado — mesmo formato de `src/lib/validations.ts`. */
const CNPJ_PATTERN = /^\d{14}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/;

export const addressSchema = z.object({
  cep: z.string().regex(CEP_PATTERN, "CEP inválido"),
  logradouro: z.string().min(3),
  numero: z.string(),
  bairro: z.string(),
  cidade: z.string(),
  estado: z.string().length(2),
});

export const carrierSchema = z.object({
  id: z.string().uuid().optional(),
  nome_fantasia: z.string().min(2),
  cnpj: z.string().regex(CNPJ_PATTERN, "CNPJ inválido"),
  homologada: z.boolean().default(false),
});

export const deliverySchema = z.object({
  id: z.string().uuid().optional(),
  status: z.enum(ENTREGA_STATUS),
  valor_frete: z.number().nonnegative(),
  previsao_entrega: z.string().datetime().optional(),
});

export const coletaSchema = z.object({
  id: z.string().uuid().optional(),
  status: z.enum(COLETA_STATUS),
});
