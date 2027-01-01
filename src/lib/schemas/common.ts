import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';

type EntregaStatus = Database['public']['Enums']['entrega_status'];

/**
 * Lista de status de entrega da validacao do cliente.
 *
 * O `Record<EntregaStatus, true>` obriga esta lista a acompanhar o enum do
 * banco: status novo no enum quebra o typecheck aqui, em vez de o schema
 * aceitar valor que o banco recusa (ou recusar dado real, como acontecia com
 * `atrasado`/`cancelado`, que nunca existiram em `entrega_status`).
 */
const STATUS_ENTREGA: Record<Exclude<EntregaStatus, 'cancelada'>, true> = {
  aguardando_producao: true,
  pronto_despacho: true,
  cotacao_frete: true,
  nf_emitida: true,
  despachado: true,
  em_transito: true,
  saiu_entrega: true,
  entregue: true,
  ocorrencia: true,
  finalizado: true,
};

export const statusEntregaSchema = z.enum(
  Object.keys(STATUS_ENTREGA) as [EntregaStatus, ...EntregaStatus[]],
);

export const addressSchema = z.object({
  cep: z.string().regex(/^\d{5}-\d{3}$/, 'CEP inválido'),
  logradouro: z.string().min(3),
  numero: z.string(),
  bairro: z.string(),
  cidade: z.string(),
  estado: z.string().length(2),
});

export const carrierSchema = z.object({
  id: z.string().uuid().optional(),
  nome_fantasia: z.string().min(2),
  cnpj: z.string().regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'CNPJ inválido'),
  homologada: z.boolean().default(false),
});

export const deliverySchema = z.object({
  id: z.string().uuid().optional(),
  status: statusEntregaSchema,
  valor_frete: z.number().nonnegative(),
  previsao_entrega: z.string().datetime().optional(),
});
