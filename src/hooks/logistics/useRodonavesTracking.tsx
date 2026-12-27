/* eslint-disable max-lines */
import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  extractFallbackNotice,
  fallbackNoticeMessage,
  isBlockedResponse,
} from "@/lib/rodonaves";
import type { MalhaAtendida } from "../../../supabase/functions/_shared/rodonaves-coverage.ts";
import {
  lembrarIdentificadorUsado,
  type IdentificadorRastreioUsado,
} from "@/lib/rodonaves/identificadorRastreio";
import { toast } from "sonner";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { textoDeFalha } from "@/lib/mensagensErro";
import { assertGravou } from "@/lib/conflitoVersao";
import { canDispatch, dispatchBlockReason } from "@/lib/rodonaves";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { invokeEdge } from "@/lib/edgeClient";

// ==========================================
// TYPES
// ==========================================

interface TrackingEvent {
  CodigoOcorrencia: number;
  DescricaoOcorrencia: string;
  DataOcorrencia: string;
  HoraOcorrencia: string;
  Filial: string;
  Cidade: string;
  UF: string;
}

interface TrackingResult {
  success: boolean;
  data?: {
    Tracking: TrackingEvent[];
    NfNumero: string;
    NfSerie: string;
  };
  /** Etapa 053 — qual identificador trouxe os eventos quando o grupo falhou. */
  IdentificadorRastreio?: IdentificadorRastreioUsado;
  error?: string;
}

interface QuotationParams {
  cepOrigem: string;
  cepDestino: string;
  peso: number;
  volumes: number;
  valorMercadoria: number;
  cnpjRemetente?: string;
  /** Documento do destinatário: CPF cota prazo PF, CNPJ cota prazo PJ. */
  documentoDestinatario?: string;
}

interface QuotationResult {
  success: boolean;
  data?: {
    Valor: number;
    PrazoEntrega: number;
    ValorFrete: number;
    ValorPedagio: number;
    ValorSeguro: number;
    ValorTaxas: number;
    /** Etapa 045: prazos e validade devolvidos pela RTE. */
    PrazoPF?: number;
    PrazoPJ?: number;
    PrazoDestinatario?: "PF" | "PJ";
    AcrescimoPrazoDias?: number;
    ValidadeEm?: string;
    /** Dias corridos até a validade; negativo quando já venceu. */
    DiasAteVencer?: number;
    /** Distância rodoviária da rota em km (etapa 047). */
    DistanciaKm?: number;
    /** Etapa 038: HIT quando a simulação veio do cache (máx. 10 min). */
    cache?: "HIT" | "MISS";
    /** Etapa 039: a RTE cobrou pela cubagem — revisar a embalagem. */
    Cubado?: boolean;
  };
  error?: string;
}

interface DeadlineResult {
  success: boolean;
  data?: {
    Prazo: number;
    DataPrevistaEntrega: string;
    PrazoBase?: number | null;
    PrazoPF?: number | null;
    PrazoPJ?: number | null;
    PrazoDestinatario?: "PF" | "PJ" | null;
    AcrescimoPrazoDias?: number;
    ValidadeEm?: string | null;
    DiasAteVencer?: number | null;
    DistanciaKm?: number | null;
  };
  error?: string;
}

/**
 * Rodonaves tracking status code descriptions.
 */
export const RODONAVES_STATUS_MAP: Record<
  number,
  { label: string; severity: "info" | "success" | "warning" | "error" }
> = {
  0: { label: "Transporte Iniciado", severity: "info" },
  1: { label: "Entrega Realizada", severity: "success" },
  2: { label: "Entrega Fora do Prazo", severity: "warning" },
  3: { label: "Recusa - Falta Pedido", severity: "error" },
  6: { label: "Endereço Não Localizado", severity: "error" },
  14: { label: "Mercadoria Sinistrada", severity: "error" },
  19: { label: "Reentrega Solicitada", severity: "warning" },
  20: { label: "Entrega Prejudicada por Horário", severity: "warning" },
  21: { label: "Estabelecimento Fechado", severity: "warning" },
  23: { label: "Extravio em Trânsito", severity: "error" },
  24: { label: "Mercadoria Reentregue", severity: "success" },
  25: { label: "Devolvida à Origem", severity: "warning" },
  27: { label: "Roubo de Carga", severity: "error" },
  29: { label: "Cliente Retirou na Transportadora", severity: "success" },
  37: { label: "Em Trânsito para Redespacho", severity: "info" },
  39: { label: "Em Trânsito", severity: "info" },
  43: { label: "Saiu para Entrega", severity: "info" },
  44: { label: "Recebida na Filial Destino", severity: "info" },
  45: { label: "Em Transferência", severity: "info" },
  46: { label: "Mercadoria Despachada", severity: "info" },
  47: { label: "Mercadoria Coletada", severity: "info" },
  58: { label: "CT-e Emitido", severity: "info" },
};

async function invokeRodonaves(action: string, params: object) {
  const data = await invokeEdge("rodonaves-api", { action, ...params });

  if (!data?.success) throw new Error(data?.error || "Erro na API Rodonaves");

  // 403 da RTE e trocado por rota alternativa no gateway; o operador precisa
  // saber que o dado veio de outra rota antes de decidir com base nele.
  const notice = extractFallbackNotice(data);
  if (notice) {
    // Bloqueio sem alternativa liberada não tem dado a exibir: sobe como erro
    // para o painel não renderizar o payload de bloqueio como resultado.
    if (isBlockedResponse(data)) throw new Error(fallbackNoticeMessage(notice));
    toast.warning("Dado obtido por rota alternativa", {
      id: `rte-fallback-${notice.route}`,
      description: fallbackNoticeMessage(notice),
    });
  }

  return data;
}

/** Etapa 054 — frete que a transportadora moveu sem pedido cadastrado. */
export interface PendenciaFreteSemPedido {
  id: string;
  chave: string;
  numero_cte: string | null;
  protocolo: string | null;
  nf: string | null;
  destinatario_documento: string | null;
  destinatario_nome: string | null;
  cidade: string | null;
  uf: string | null;
  ocorrido_em: string | null;
  sugestao_entrega_id: string | null;
  sugestao_motivo: string | null;
  ultima_deteccao: string;
  sugestao: { numero_entrega: string; nf_remessa: string | null } | null;
}

/**
 * `rodonaves_enabled` esta no banco (hoje ligada) e nenhum codigo a lia: com a
 * integracao desligada nas configuracoes as telas seguiam cotando, pedindo
 * coleta e rastreando pela API da Rodonaves. Enquanto as flags carregam
 * tambem barra, para nao chamar a API antes de saber se pode.
 */
function useRodonavesAtiva() {
  const { flags, isLoading } = useFeatureFlags();
  const ativa = !isFlagDisabled(flags as FeatureFlagRow[], "rodonaves_enabled");
  const exigirAtiva = () => {
    if (isLoading) {
      throw new Error("Verificando se a integração Rodonaves está ativa");
    }
    if (!ativa) {
      throw new Error("Integração Rodonaves desativada nas configurações");
    }
  };
  return { ativa, exigirAtiva };
}

// Helper to create a standard mutation
function useRodonavesMutation<TParams>(
  action: string,
  successMsg?: string,
  errorPrefix = "Erro",
) {
  const { exigirAtiva } = useRodonavesAtiva();
  return useMutation({
    mutationFn: async (params: TParams) => {
      exigirAtiva();
      // Botao de acao bloqueada nao deve chegar na edge: o motivo vai para o toast.
      if (!canDispatch(action)) {
        throw new Error(
          dispatchBlockReason(action) ?? "Acao indisponivel na transportadora",
        );
      }
      return invokeRodonaves(action, params as object);
    },
    onSuccess: successMsg ? () => toast.success(successMsg) : undefined,
    // Etapa 108: o prefixo descreve a acao; o texto do catalogo diz a causa e o que fazer.
    onError: (err: Error) =>
      toast.error(textoDeFalha(errorPrefix.toLowerCase(), err)),
  });
}

export function useRodonavesTracking() {
  const [trackingResult, setTrackingResult] = useState<TrackingResult | null>(
    null,
  );
  // Etapa 087: CNPJ que originou a consulta de cliente em andamento.
  const [lastTaxIdConsultado, setLastTaxIdConsultado] = useState<string | null>(
    null,
  );
  const { ativa: integracaoAtiva, exigirAtiva } = useRodonavesAtiva();

  // ===== TRACKING =====
  const trackMutation = useMutation({
    mutationFn: async (params: {
      nfNumero?: string;
      cnpjRemetente?: string;
      invoiceKey?: string;
      protocolNumber?: string;
    }) => {
      exigirAtiva();
      return invokeRodonaves("track", params);
    },
    onSuccess: (data, params) => {
      setTrackingResult(data);
      lembrarIdentificadorUsado(params, data?.IdentificadorRastreio);
      toast.success("Rastreamento atualizado!");
    },
    onError: (err: Error) =>
      toast.error(textoDeFalha("consultar o rastreamento", err)),
  });

  const trackBatchMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    startDate: string;
    endDate: string;
    page?: number;
    amountByPage?: number;
  }>("track-batch", "Rastreamento em lote recebido!", "Erro no lote");

  const trackBatchPaginatedMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    startDate: string;
    endDate: string;
    page?: number;
    amountByPage?: number;
    operationType?: number;
  }>("track-batch-paginated", "Rastreamento paginado recebido!");

  const trackBatchByParamsMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    cTeNumber?: string;
    nfNumero?: string;
    protocolNumber?: string;
    page?: number;
  }>("track-batch-by-params");

  const trackingStepsMutation = useRodonavesMutation<{
    nfNumero?: string;
    cnpjRemetente?: string;
    invoiceKey?: string;
    protocolNumber?: string;
  }>("tracking-steps");

  const trackBatchByOccurrenceMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    startDate: string;
    endDate: string;
    page?: number;
    amountByPage?: number;
  }>("track-batch-by-occurrence");

  // ===== DELIVERY RECEIPTS =====
  // Etapa 052: varredura por janelas com paginação segura.
  const scanTrackingMutation = useRodonavesMutation<{
    cnpjRemetente?: string;
    startDate: string;
    endDate: string;
    amountByPage?: number;
  }>("scan-tracking", "Varredura de rastreio concluída!");

  // Etapa 056: carga histórica mês a mês desde out/2022, com limite de chamadas.
  const backfillTrackingMutation = useRodonavesMutation<{
    mes?: string;
    cnpjRemetente?: string;
    limiteJanelas?: number;
  }>("backfill-tracking", "Mês importado!");

  const deliveryProofMutation = useRodonavesMutation<{
    nfNumero?: string;
    cnpjRemetente?: string;
    invoiceKey?: string;
    protocolNumber?: string;
  }>("delivery-proof", "Comprovante obtido!");

  const deliveryProofHQMutation = useRodonavesMutation<{
    nfNumero?: string;
    cnpjRemetente?: string;
    invoiceKey?: string;
    protocolNumber?: string;
  }>("delivery-proof-hq", "Comprovante HD obtido!");

  // Etapa 066: comprovante bloqueado na entrega.
  const comprovantesPendentesMutation = useRodonavesMutation<{
    cnpjRemetente?: string;
  }>("comprovantes-pendentes");

  const validarComprovanteMutation = useRodonavesMutation<{
    entregaId: string;
  }>("validar-comprovante");

  const retryComprovantesMutation = useRodonavesMutation<{
    cnpjRemetente?: string;
    limite?: number;
    entregaIds?: string[];
  }>("retry-comprovantes", "Retentativa de comprovantes concluída!");

  const deliveryInfoMutation = useRodonavesMutation<{
    nfNumero?: string;
    cnpjRemetente?: string;
    protocolNumber?: string;
  }>("delivery-info");

  const deliveryReceiptBatchMutation = useRodonavesMutation<{
    body: {
      taxIdRegistration?: string;
      invoiceNumber?: string[];
      invoiceKey?: string[];
      protocolNumber?: string[];
      cTeNumber?: number[];
    };
    /** E o campo que a edge le para a rota alternativa por protocolo. */
    protocols?: string[];
  }>("delivery-receipt-batch", "Download em lote iniciado!");

  const deliveryReceiptByProtocolsMutation = useRodonavesMutation<{
    protocols: string[];
  }>("delivery-receipt-by-protocols");

  // ===== OCCURRENCE RECEIPTS (NEW) =====
  const occurrenceReceiptMutation = useRodonavesMutation<{
    billOfLadingId: string;
    occurrenceCode: string;
    loadImageContent?: boolean;
  }>("occurrence-receipt", "Comprovante de ocorrência obtido!");

  const occurrenceReceiptListMutation = useRodonavesMutation<{
    billOfLadingId: string;
    occurrenceCode: string;
    loadImageContent?: boolean;
  }>("occurrence-receipt-list");

  const occurrenceReceiptImageMutation = useRodonavesMutation<{
    billOfLadingId: string;
    occurrenceCode: string;
    removeImageUrlExpire?: boolean;
  }>("occurrence-receipt-image");

  // ===== ORDERS =====
  const ordersMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    startDate: string;
    endDate: string;
    customerType?: number;
    page?: number;
    amountByPage?: number;
    invoiceNumber?: string;
  }>("orders");

  // ===== QUOTATION =====
  const quotationMutation = useRodonavesMutation<QuotationParams>(
    "quotation",
    "Cotação Rodonaves recebida!",
    "Erro na cotação",
  );

  /**
   * Etapa 050 — cotacao de uma linha do lote: mesma acao da cotacao avulsa, mas
   * sem toast por linha (50 toasts escondem a tela) e devolvendo o payload.
   */
  const cotarEmLote = useCallback(
    async (params: QuotationParams): Promise<QuotationResult> => {
      exigirAtiva();
      return (await invokeRodonaves("quotation", params)) as QuotationResult;
    },
    [exigirAtiva],
  );

  const generateQuotationMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("generate-quotation", "Cotação gerada no TMS!");
  const generateFirstQuotationMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("generate-first-quotation", "Primeira cotação gerada!");
  const updateQuotationContactMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("update-quotation-contact", "Contato atualizado!");
  const digitalCarrierQuotationMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("digital-carrier-quotation", "Cotação digital gerada!");
  const updateQuotationInvoiceKeyMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("update-quotation-invoice-key", "Chave NF-e atualizada!");

  const cubageMutation = useRodonavesMutation<{
    cnpjRemetente: string;
    companyId?: string;
  }>("cubage-factor");
  const deadlineMutation = useRodonavesMutation<{
    cepOrigem: string;
    cepDestino: string;
  }>("deadline", "Prazo calculado!", "Erro no prazo");
  // Etapa 092: malha de atendimento do CEP do cliente (banco, cache ou API).
  const coverageMutation = useRodonavesMutation<{ cep: string; cnpj?: string }>(
    "check-coverage",
  );

  // ===== CUSTOMER (ALL NEW) =====
  const saveCustomerMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("customer-save", "Cliente cadastrado na RTE!");
  const getCustomerByIdMutation = useRodonavesMutation<{ id: number }>(
    "customer-get-by-id",
  );
  const listCustomersMutation = useRodonavesMutation<{
    lastChangedDate: string;
    page?: number;
    amountByPage?: number;
  }>("customer-list");
  const getCustomerByTaxIdMutation = useRodonavesMutation<{
    taxIdRegistration: string;
    page?: number;
  }>("customer-get-by-taxid");
  const searchCustomerMutation = useRodonavesMutation<{
    key?: string;
    description?: string;
    page?: number;
  }>("customer-search");
  const searchCustomerFullMutation = useRodonavesMutation<{
    key?: string;
    description?: string;
    page?: number;
  }>("customer-search-full");
  const listAddressesMutation = useRodonavesMutation<{
    taxIdRegistration: string;
  }>("address-list");
  const createAddressMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("address-create", "Endereço criado!");
  const updateAddressMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("address-update", "Endereço atualizado!");
  const deleteAddressMutation = useRodonavesMutation<{ id: number }>(
    "address-delete",
    "Endereço removido!",
  );
  const updatePersonMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("person-update", "Pessoa atualizada!");

  // ===== PICKUP (ALL NEW) =====
  const getPickupMutation = useRodonavesMutation<{ id: number }>("pickup-get");
  const createPickupMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
    coletaId?: string;
  }>("pickup-create", "Coleta criada na RTE!");
  const createPickupByQuotationMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
    coletaId?: string;
  }>("pickup-create-by-quotation", "Coleta criada por cotação!");
  const availableDatesMutation = useRodonavesMutation<{ protocol: number }>(
    "pickup-available-dates",
  );
  const availableDatesByParamsMutation = useRodonavesMutation<
    Record<string, unknown>
  >("pickup-available-dates-by-params");
  const getPickupByProtocolMutation = useRodonavesMutation<{
    protocol: number;
    coletaId?: string;
  }>("pickup-get-by-protocol");
  // Etapa 075 item 3: o prefixo identifica o reagendamento no catalogo de
  // mensagens — e la que o 403 da RTE ganha o caminho das datas disponiveis.
  const reschedulePickupMutation = useRodonavesMutation<{
    protocol: number;
    pickupDate: string;
  }>("pickup-reschedule", "Coleta reagendada!", "Erro ao reagendar a coleta");
  const cancelPickupMutation = useRodonavesMutation<{ protocol: number }>(
    "pickup-cancel",
    "Coleta cancelada!",
  );
  const resendExpressMutation = useRodonavesMutation<{ id: number }>(
    "pickup-resend-express",
    "Coleta Express reenviada!",
  );
  const pickupRescheduleOrFinalizeMutation = useRodonavesMutation<
    Record<string, unknown>
  >("pickup-reschedule-or-finalize");
  const automaticPickupMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("pickup-automatic", "Coleta automática gerada!");

  // ===== SELFATTENDANCE (ALL NEW) =====
  const citySearchMutation = useRodonavesMutation<{
    description: string;
    uf?: string;
  }>("city-search");
  const cityByZipCodeMutation = useRodonavesMutation<{ zipCode: string }>(
    "city-by-zipcode",
  );
  const addressByZipCodeMutation = useRodonavesMutation<{ zipCode: string }>(
    "address-by-zipcode",
  );
  const trackingStepsBotMutation =
    useRodonavesMutation<Record<string, unknown>>("tracking-steps-bot");
  const trackingLastStepsBotMutation = useRodonavesMutation<
    Record<string, unknown>
  >("tracking-last-steps-bot");
  const unitDataMutation = useRodonavesMutation<{ unitId?: number }>(
    "unit-data",
  );
  const unitCalendarMutation = useRodonavesMutation<{ protocol: number }>(
    "unit-calendar",
  );
  const selfAttendanceQuotationMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("self-attendance-quotation");
  const selfAttendanceDeliveryTimeMutation = useRodonavesMutation<{
    body: Record<string, unknown>;
  }>("self-attendance-delivery-time");
  const validateCustomerQuotationMutation = useRodonavesMutation<{
    taxId: string;
    origin?: string;
  }>("validate-customer-quotation");

  // ===== SYNC =====
  const queryClient = useQueryClient();

  // Etapa 054: o frete avulso fica pendente até a operação vincular a uma
  // entrega ou marcar como ignorado. Lê direto da tabela (RLS de admin).
  const {
    data: fretesSemPedido = [],
    isLoading: isLoadingFretesSemPedido,
    refetch: refetchFretesSemPedido,
  } = useQuery({
    queryKey: ["rodonaves", "fretes-sem-pedido"],
    queryFn: async () => {
      const { data } = await supabase
        .from("fretes_sem_pedido")
        .select(
          "id, chave, numero_cte, protocolo, nf, destinatario_documento, destinatario_nome, cidade, uf, ocorrido_em, sugestao_entrega_id, sugestao_motivo, ultima_deteccao, sugestao:entregas!sugestao_entrega_id(numero_entrega, nf_remessa)",
        )
        .eq("status", "pendente")
        .order("ultima_deteccao", { ascending: false })
        .limit(200);
      return (data ?? []) as unknown as PendenciaFreteSemPedido[];
    },
    staleTime: QUERY_STALE_TIME.LOGS,
  });

  const resolverFreteSemPedidoMutation = useMutation({
    mutationFn: async (p: {
      id: string;
      entregaId?: string | null;
      ignorar?: boolean;
    }) => {
      const ignorar = p.ignorar === true;
      if (!ignorar && !p.entregaId) {
        throw new Error("Informe a entrega ou marque como ignorado");
      }
      const { data: sessao } = await supabase.auth.getUser();
      const { count } = await supabase
        .from("fretes_sem_pedido")
        .update(
          {
            status: ignorar ? "ignorado" : "vinculado",
            entrega_id: ignorar ? null : (p.entregaId ?? null),
            resolvido_em: new Date().toISOString(),
            resolvido_por: sessao.user?.id ?? null,
          },
          { count: "exact" },
        )
        .eq("id", p.id);
      assertGravou(count, "Atualizar a pendência de frete");
    },
    onSuccess: () => {
      toast.success("Pendência de frete atualizada!");
      queryClient.invalidateQueries({
        queryKey: ["rodonaves", "fretes-sem-pedido"],
      });
    },
    onError: (err: Error) =>
      toast.error(textoDeFalha("atualizar a pendência de frete", err)),
  });

  const syncMutation = useMutation({
    mutationFn: async (cnpjRemetente?: string) => {
      exigirAtiva();
      return invokeRodonaves("sync-tracking", { cnpjRemetente });
    },
    onSuccess: (data) => {
      const synced = data?.data?.synced || 0;
      queryClient.invalidateQueries({ queryKey: ["entregas"] });
      queryClient.invalidateQueries({ queryKey: ["ocorrencias"] });
      toast.success(`${synced} entrega(s) atualizada(s) via Rodonaves`);
    },
    onError: (err: Error) => {
      toast.error(textoDeFalha("sincronizar com a Rodonaves", err));
    },
  });

  const syncAll = async (cnpjRemetente?: string) => {
    const loader = toast.loading("Sincronizando com Rodonaves...");
    try {
      await syncMutation.mutateAsync(cnpjRemetente);
      toast.dismiss(loader);
    } catch {
      toast.dismiss(loader);
    }
  };

  return {
    /** `false` quando `rodonaves_enabled` esta desligada no banco. */
    integracaoAtiva,
    // ===== TRACKING =====
    track: trackMutation.mutate,
    trackAsync: trackMutation.mutateAsync,
    isTracking: trackMutation.isPending,
    trackingResult,

    trackBatch: trackBatchMutation.mutate,
    trackBatchAsync: trackBatchMutation.mutateAsync,
    isTrackingBatch: trackBatchMutation.isPending,
    batchResult: trackBatchMutation.data,

    trackBatchPaginated: trackBatchPaginatedMutation.mutate,
    trackBatchPaginatedResult: trackBatchPaginatedMutation.data,

    trackBatchByParams: trackBatchByParamsMutation.mutate,
    trackBatchByParamsResult: trackBatchByParamsMutation.data,

    getTrackingSteps: trackingStepsMutation.mutate,
    trackingSteps: trackingStepsMutation.data,
    isLoadingSteps: trackingStepsMutation.isPending,

    trackBatchByOccurrence: trackBatchByOccurrenceMutation.mutate,
    batchByOccurrenceResult: trackBatchByOccurrenceMutation.data,

    scanTracking: scanTrackingMutation.mutate,
    scanTrackingResult: scanTrackingMutation.data,
    isScanningTracking: scanTrackingMutation.isPending,

    // Etapa 056: carga histórica.
    backfillTracking: backfillTrackingMutation.mutate,
    backfillTrackingResult: backfillTrackingMutation.data,
    isBackfillingTracking: backfillTrackingMutation.isPending,

    // Etapa 054: fretes avulsos detectados na varredura.
    fretesSemPedido,
    isLoadingFretesSemPedido,
    refetchFretesSemPedido,
    resolverFreteSemPedido: resolverFreteSemPedidoMutation.mutate,
    isResolvingFreteSemPedido: resolverFreteSemPedidoMutation.isPending,

    // ===== DELIVERY RECEIPTS =====
    getDeliveryProof: deliveryProofMutation.mutate,
    deliveryProof: deliveryProofMutation.data,
    isLoadingProof: deliveryProofMutation.isPending,

    getDeliveryProofHQ: deliveryProofHQMutation.mutate,
    deliveryProofHQ: deliveryProofHQMutation.data,

    validarComprovante: validarComprovanteMutation.mutate,
    validacaoComprovante: validarComprovanteMutation.data,
    isLoadingValidarComprovante: validarComprovanteMutation.isPending,
    listarComprovantesPendentes: comprovantesPendentesMutation.mutate,
    comprovantesPendentes: comprovantesPendentesMutation.data,
    isLoadingComprovantesPendentes: comprovantesPendentesMutation.isPending,
    repetirComprovantes: retryComprovantesMutation.mutate,
    comprovantesRepetidos: retryComprovantesMutation.data,
    isLoadingRepetirComprovantes: retryComprovantesMutation.isPending,

    getDeliveryInfo: deliveryInfoMutation.mutate,
    deliveryInfo: deliveryInfoMutation.data,
    isLoadingDeliveryInfo: deliveryInfoMutation.isPending,

    getDeliveryReceiptBatch: deliveryReceiptBatchMutation.mutate,
    deliveryReceiptBatchResult: deliveryReceiptBatchMutation.data,

    getDeliveryReceiptByProtocols: deliveryReceiptByProtocolsMutation.mutate,
    deliveryReceiptByProtocolsResult: deliveryReceiptByProtocolsMutation.data,

    // ===== OCCURRENCE RECEIPTS =====
    getOccurrenceReceipt: occurrenceReceiptMutation.mutate,
    occurrenceReceipt: occurrenceReceiptMutation.data,

    getOccurrenceReceiptList: occurrenceReceiptListMutation.mutate,
    occurrenceReceiptList: occurrenceReceiptListMutation.data,

    getOccurrenceReceiptImage: occurrenceReceiptImageMutation.mutate,
    occurrenceReceiptImage: occurrenceReceiptImageMutation.data,

    // ===== ORDERS =====
    getOrders: ordersMutation.mutate,
    getOrdersAsync: ordersMutation.mutateAsync,
    ordersResult: ordersMutation.data,
    isLoadingOrders: ordersMutation.isPending,
    ordersError: ordersMutation.error,

    // ===== QUOTATION =====
    cotarEmLote,
    getQuotation: quotationMutation.mutate,
    getQuotationAsync: quotationMutation.mutateAsync,
    quotationResult: quotationMutation.data as QuotationResult | undefined,
    isQuoting: quotationMutation.isPending,
    /** Etapa 041: resposta das geracoes com o protocolo gravado no envio. */
    generateQuotationResult: generateQuotationMutation.data as
      { protocolo?: string; data?: Record<string, unknown> } | undefined,
    generateFirstQuotationResult: generateFirstQuotationMutation.data as
      { protocolo?: string; data?: Record<string, unknown> } | undefined,
    digitalCarrierQuotationResult: digitalCarrierQuotationMutation.data as
      { protocolo?: string; data?: Record<string, unknown> } | undefined,

    generateQuotation: generateQuotationMutation.mutate,
    generateFirstQuotation: generateFirstQuotationMutation.mutate,
    updateQuotationContact: updateQuotationContactMutation.mutate,
    digitalCarrierQuotation: digitalCarrierQuotationMutation.mutate,
    updateQuotationInvoiceKey: updateQuotationInvoiceKeyMutation.mutate,

    getCubageFactor: cubageMutation.mutate,
    cubageResult: cubageMutation.data,

    getDeadline: deadlineMutation.mutate,
    // Etapa 092: cobertura do CEP para o cadastro do cliente.
    checkCoverage: coverageMutation.mutate,
    checkCoverageAsync: coverageMutation.mutateAsync,
    coverageResult: coverageMutation.data as MalhaAtendida | undefined,
    isLoadingCoverage: coverageMutation.isPending,
    deadlineResult: deadlineMutation.data as DeadlineResult | undefined,
    isLoadingDeadline: deadlineMutation.isPending,

    // ===== CUSTOMER =====
    saveCustomer: saveCustomerMutation.mutate,
    // Etapa 088: o cadastro automatico precisa do resultado para deixar o log.
    saveCustomerAsync: saveCustomerMutation.mutateAsync,
    getCustomerById: getCustomerByIdMutation.mutate,
    listCustomers: listCustomersMutation.mutate,
    // Etapa 087: registra o documento consultado antes de buscar o cliente.
    getCustomerByTaxId: (
      params: { taxIdRegistration: string; page?: number },
      opts?: Parameters<typeof getCustomerByTaxIdMutation.mutate>[1],
    ) => {
      setLastTaxIdConsultado(params.taxIdRegistration);
      getCustomerByTaxIdMutation.mutate(params, opts);
    },
    searchCustomer: searchCustomerMutation.mutate,
    searchCustomerFull: searchCustomerFullMutation.mutate,
    customerResult: getCustomerByIdMutation.data,
    customerSearchResult: searchCustomerMutation.data,
    // Etapa 087: qual CNPJ gerou a resposta — sem isso um resultado antigo
    // seria lido como se fosse do destinatario digitado agora.
    taxIdConsultado: lastTaxIdConsultado,

    listAddresses: listAddressesMutation.mutate,
    createAddress: createAddressMutation.mutate,
    updateAddress: updateAddressMutation.mutate,
    deleteAddress: deleteAddressMutation.mutate,
    addressesResult: listAddressesMutation.data,

    updatePerson: updatePersonMutation.mutate,

    // ===== PICKUP =====
    getPickup: getPickupMutation.mutate,
    pickupResult: getPickupMutation.data,

    createPickup: createPickupMutation.mutate,
    isCreatingPickup: createPickupMutation.isPending,

    createPickupByQuotation: createPickupByQuotationMutation.mutate,

    getAvailablePickupDates: availableDatesMutation.mutate,
    availableDatesResult: availableDatesMutation.data,

    getAvailableDatesByParams: availableDatesByParamsMutation.mutate,

    getPickupByProtocol: getPickupByProtocolMutation.mutate,

    reschedulePickup: reschedulePickupMutation.mutate,
    isRescheduling: reschedulePickupMutation.isPending,

    cancelPickup: cancelPickupMutation.mutate,
    isCanceling: cancelPickupMutation.isPending,

    resendExpressPickup: resendExpressMutation.mutate,

    pickupRescheduleOrFinalize: pickupRescheduleOrFinalizeMutation.mutate,

    generateAutomaticPickup: automaticPickupMutation.mutate,

    // ===== SELFATTENDANCE =====
    searchCity: citySearchMutation.mutate,
    citySearchResult: citySearchMutation.data,

    getCityByZipCode: cityByZipCodeMutation.mutate,
    cityByZipCodeResult: cityByZipCodeMutation.data,

    getAddressByZipCode: addressByZipCodeMutation.mutate,
    addressByZipCodeResult: addressByZipCodeMutation.data,

    getTrackingStepsBot: trackingStepsBotMutation.mutate,
    trackingStepsBotResult: trackingStepsBotMutation.data,

    getTrackingLastStepsBot: trackingLastStepsBotMutation.mutate,

    getUnitData: unitDataMutation.mutate,
    unitDataResult: unitDataMutation.data,

    getUnitCalendar: unitCalendarMutation.mutate,
    unitCalendarResult: unitCalendarMutation.data,

    selfAttendanceQuotation: selfAttendanceQuotationMutation.mutate,
    selfAttendanceDeliveryTime: selfAttendanceDeliveryTimeMutation.mutate,
    validateCustomerForQuotation: validateCustomerQuotationMutation.mutate,

    // ===== SYNC =====
    syncAll,
    isSyncing: syncMutation.isPending,
    syncResult: syncMutation.data,
  };
}
