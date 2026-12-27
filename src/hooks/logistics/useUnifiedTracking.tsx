/* eslint-disable max-lines */
import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRealtime } from "@/hooks/data/useRealtime";
import { useAuth } from "@/hooks/auth/useAuth";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { FASE_LABELS } from "../../../supabase/functions/_shared/carrierStatusCanonico.ts";

// ==========================================
// NORMALIZED TRACKING INTERFACES
// ==========================================

export interface TrackingEvent {
  id: string;
  timestamp: string;
  status: string;
  statusLabel: string;
  description: string;
  source: "lalamove" | "rodonaves" | "braspress" | "interno" | "manual";
  location?: { lat: number; lng: number; city?: string; uf?: string };
  severity: "info" | "success" | "warning" | "error";
}

export interface UnifiedShipment {
  id: string;
  numero: string;
  tipo: "entrega" | "coleta";
  status: string;
  statusLabel: string;
  statusColor: string;
  origem: string;
  destino: string;
  transportadora: string;
  transportadoraId: string | null;
  /**
   * Envio vigente em `envios_transportadora`, quando o sync da transportadora
   * ja criou um (etapa 087). `null` em entrega sem despacho registrado e em
   * coleta — e o que o botao "atualizar agora" (etapa 090) usa como alvo.
   */
  envioId?: string | null;
  previsao: string | null;
  dataEfetiva: string | null;
  codigoRastreamento: string | null;
  nfRemessa: string | null;
  valorFrete: number | null;
  cliente: string | null;
  atrasado: boolean;
  diasAtraso: number;
  events: TrackingEvent[];
  coordinates?: { lat: number; lng: number };
}

export type TrackingFilter =
  "all" | "atrasados" | "em_transito" | "entregue" | "pendentes";

const STATUS_LABELS: Record<string, string> = {
  aguardando_producao: "Aguardando Produção",
  pronto_despacho: "Pronto p/ Despacho",
  despachado: "Despachado",
  em_transito: "Em Trânsito",
  saiu_entrega: "Saiu p/ Entrega",
  entregue: "Entregue",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
  devolvido: "Devolvido",
  aguardando_liberacao: "Aguardando Liberação",
  solicitada: "Solicitada",
  em_rota: "Em Rota",
  coletado: "Coletado",
  recebido: "Recebido",
  recebido_divergencia: "Recebido c/ Divergência",
  // Fases canônicas da etapa 028 (carrierStatusCanonico.ts) ainda sem rótulo
  // próprio aqui — hoje só o braspress-sync grava `status_normalizado`.
  cotado: FASE_LABELS.cotado,
  coleta_agendada: FASE_LABELS.coleta_agendada,
  transferencia: FASE_LABELS.transferencia,
  distribuicao: FASE_LABELS.distribuicao,
  no_destino: FASE_LABELS.no_destino,
  ocorrencia: FASE_LABELS.ocorrencia,
  extraviado: FASE_LABELS.extraviado,
};

const STATUS_COLORS: Record<string, string> = {
  aguardando_producao: "hsl(var(--muted-foreground))",
  pronto_despacho: "hsl(var(--warning))",
  despachado: "hsl(var(--info))",
  em_transito: "hsl(var(--primary))",
  saiu_entrega: "hsl(var(--accent-foreground))",
  entregue: "hsl(var(--success))",
  finalizado: "hsl(var(--success))",
  cancelado: "hsl(var(--destructive))",
  devolvido: "hsl(var(--destructive))",
  aguardando_liberacao: "hsl(var(--muted-foreground))",
  solicitada: "hsl(var(--warning))",
  em_rota: "hsl(var(--primary))",
  coletado: "hsl(var(--success))",
  recebido: "hsl(var(--success))",
  recebido_divergencia: "hsl(var(--destructive))",
  cotado: "hsl(var(--muted-foreground))",
  coleta_agendada: "hsl(var(--warning))",
  transferencia: "hsl(var(--primary))",
  distribuicao: "hsl(var(--primary))",
  no_destino: "hsl(var(--accent-foreground))",
  ocorrencia: "hsl(var(--warning))",
  extraviado: "hsl(var(--destructive))",
};

// Fases canonicas da etapa 028 somam-se aos status legados nos mesmos baldes
// de filtro/contagem (etapa 087): em transito ganha transferencia/distribuicao/
// no_destino, pendente ganha cotado/coleta_agendada.
const EM_TRANSITO_STATUSES = [
  "em_transito",
  "despachado",
  "saiu_entrega",
  "em_rota",
  "transferencia",
  "distribuicao",
  "no_destino",
];
const PENDENTE_STATUSES = [
  "aguardando_producao",
  "pronto_despacho",
  "aguardando_liberacao",
  "solicitada",
  "cotado",
  "coleta_agendada",
];

function getStatusLabel(status: string): string {
  return STATUS_LABELS[status] || status;
}

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "hsl(var(--muted-foreground))";
}

function isAtrasado(
  previsao: string | null,
  status: string,
  dataEfetiva: string | null,
): boolean {
  if (!previsao) return false;
  if (
    [
      "entregue",
      "finalizado",
      "cancelado",
      "devolvido",
      "recebido",
      "extraviado",
    ].includes(status)
  ) {
    if (dataEfetiva) return new Date(dataEfetiva) > new Date(previsao);
    return false;
  }
  return new Date() > new Date(previsao);
}

function calcDiasAtraso(previsao: string | null, status: string): number {
  if (
    !previsao ||
    ["entregue", "finalizado", "cancelado", "extraviado"].includes(status)
  )
    return 0;
  const diff = Math.ceil(
    (Date.now() - new Date(previsao).getTime()) / (1000 * 60 * 60 * 24),
  );
  return Math.max(0, diff);
}

// ==========================================
// HOOK
// ==========================================

export interface UseUnifiedTrackingOptions {
  /** Etapa 173 do plano de UX: estado inicial vindo do endereco (link colado). */
  inicial?: { filter?: TrackingFilter; searchTerm?: string };
}

export function useUnifiedTracking(opcoes: UseUnifiedTrackingOptions = {}) {
  const { user } = useAuth();
  const [filter, setFilter] = useState<TrackingFilter>(
    opcoes.inicial?.filter ?? "all",
  );
  const [searchTerm, setSearchTerm] = useState(
    opcoes.inicial?.searchTerm ?? "",
  );

  // Fetch entregas with transportadora info
  const {
    data: entregas,
    isLoading: loadingEntregas,
    isError: isErrorEntregas,
    refetch: refetchEntregas,
  } = useQuery({
    queryKey: ["unified-tracking-entregas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `
          id, numero_entrega, status, endereco_entrega, previsao_entrega,
          data_entrega_efetiva, data_despacho, codigo_rastreamento, nf_remessa,
          valor_frete, latitude, longitude, transportadora_id,
          transportadora:transportadoras(nome_fantasia),
          cliente:clientes(razao_social)
        `,
        )
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch coletas with fornecedor info
  const {
    data: coletas,
    isLoading: loadingColetas,
    isError: isErrorColetas,
    refetch: refetchColetas,
  } = useQuery({
    queryKey: ["unified-tracking-coletas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coletas")
        .select(
          `
          id, numero_coleta, status, endereco_coleta, data_prevista_coleta,
          data_efetiva_coleta, codigo_rastreamento, tipo_coleta, transportadora_id,
          transportadora:transportadoras!fk_coletas_transportadora(nome_fantasia),
          fornecedor:fornecedores!fk_coletas_fornecedor(razao_social)
        `,
        )
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Ficha 03-06: a timeline do MissionDetail devolvia `events: []` sempre, porque
  // nada lia o historico de status. O trigger `entregas_audita_status` grava cada
  // transicao em `audit_logs` (`old_data.status` -> `new_data.status`,
  // `changed_fields = ['status']`), entao essa e a fonte real dos eventos.
  const entregaIds = useMemo(
    () => ((entregas as { id: string }[] | undefined) || []).map((e) => e.id),
    [entregas],
  );
  const { data: historicoStatus } = useQuery({
    queryKey: ["unified-tracking-historico-status", entregaIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, record_id, old_data, new_data, created_at")
        .eq("table_name", "entregas")
        .eq("action", "UPDATE")
        .contains("changed_fields", ["status"])
        .in("record_id", entregaIds)
        .order("created_at", { ascending: true })
        .limit(2000);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && entregaIds.length > 0,
  });

  // Etapa 087 do plano Braspress: `envios_transportadora`/`eventos_rastreio`
  // (etapa 014/015 de transportadoras) e onde o braspress-sync grava fase,
  // previsao e timeline — e esta tela nunca lia de la, entao o trabalho da
  // Fase 5 ficava invisivel para quem nao abria o site da Braspress.
  const { data: enviosTransportadora } = useQuery({
    queryKey: ["unified-tracking-envios-transportadora", entregaIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("envios_transportadora")
        .select(
          "id, entrega_id, status_normalizado, ultimo_evento_em, ultimo_evento_descricao, prazo_previsto, created_at",
        )
        .in("entrega_id", entregaIds)
        .is("deleted_at", null)
        .is("cancelado_em", null)
        .order("created_at", { ascending: false })
        // Teto proporcional ao da consulta de entregas (200): uma entrega pode
        // ter mais de um envio (reentrega, redespacho), e o vigente de cada uma
        // e o primeiro que aparece nesta ordem.
        .limit(600);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && entregaIds.length > 0,
  });

  // O vigente por entrega e o envio nao cancelado mais recente (regra da
  // propria tabela); a query ja veio ordenada do mais novo pro mais velho.
  const envioVigentePorEntrega = useMemo(() => {
    interface EnvioRow {
      id: string;
      entrega_id: string;
      status_normalizado: string | null;
      ultimo_evento_em: string | null;
      ultimo_evento_descricao: string | null;
      prazo_previsto: string | null;
    }
    const mapa = new Map<string, EnvioRow>();
    ((enviosTransportadora as EnvioRow[] | undefined) || []).forEach(
      (envio) => {
        if (!mapa.has(envio.entrega_id)) mapa.set(envio.entrega_id, envio);
      },
    );
    return mapa;
  }, [enviosTransportadora]);

  const envioIds = useMemo(
    () => Array.from(envioVigentePorEntrega.values()).map((e) => e.id),
    [envioVigentePorEntrega],
  );

  const { data: eventosRastreio } = useQuery({
    queryKey: ["unified-tracking-eventos-rastreio", envioIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("eventos_rastreio")
        .select("id, envio_id, ocorrido_em, descricao, fase, fonte")
        .in("envio_id", envioIds)
        .order("ocorrido_em", { ascending: true })
        .limit(2000);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && envioIds.length > 0,
  });

  // Hoje so o braspress-sync grava `eventos_rastreio` (`fonte: "braspress-sync"`);
  // o sufixo `-sync`/`-tracking`/`-webhook` da fonte vira o slug da transportadora.
  function fonteParaSource(fonte: string): TrackingEvent["source"] {
    const slug = fonte.replace(/-(sync|tracking|webhook)$/, "");
    return slug === "braspress" || slug === "rodonaves" || slug === "lalamove"
      ? slug
      : "interno";
  }

  const eventosPorEnvio = useMemo(() => {
    interface EventoRow {
      id: string;
      envio_id: string;
      ocorrido_em: string;
      descricao: string | null;
      fase: string | null;
      fonte: string;
    }
    const mapa = new Map<string, TrackingEvent[]>();
    ((eventosRastreio as EventoRow[] | undefined) || []).forEach((evento) => {
      const lista = mapa.get(evento.envio_id) || [];
      const fase = evento.fase ?? undefined;
      lista.push({
        id: evento.id,
        timestamp: evento.ocorrido_em,
        status: fase ?? "",
        statusLabel: fase ? getStatusLabel(fase) : (evento.descricao ?? ""),
        description: evento.descricao ?? (fase ? getStatusLabel(fase) : ""),
        source: fonteParaSource(evento.fonte),
        severity:
          fase === "ocorrencia" || fase === "extraviado" ? "warning" : "info",
      });
      mapa.set(evento.envio_id, lista);
    });
    return mapa;
  }, [eventosRastreio]);

  // id da entrega -> eventos, ja ordenados do mais antigo para o mais novo.
  const eventosPorEntrega = useMemo(() => {
    interface HistoricoRow {
      id: string;
      record_id: string;
      old_data: { status?: string } | null;
      new_data: { status?: string; origem?: string } | null;
      created_at: string;
    }
    const mapa = new Map<string, TrackingEvent[]>();
    ((historicoStatus as HistoricoRow[] | undefined) || []).forEach((h) => {
      const de = h.old_data?.status;
      const para = h.new_data?.status;
      if (!para) return;
      const lista = mapa.get(h.record_id) || [];
      lista.push({
        id: h.id,
        timestamp: h.created_at,
        status: para,
        statusLabel: getStatusLabel(para),
        description: de
          ? `Status alterado de ${getStatusLabel(de)} para ${getStatusLabel(para)}`
          : `Status definido como ${getStatusLabel(para)}`,
        source: h.new_data?.origem === "usuario" ? "manual" : "interno",
        severity: para === "ocorrencia" ? "warning" : "info",
      });
      mapa.set(h.record_id, lista);
    });
    return mapa;
  }, [historicoStatus]);

  // Stable realtime callbacks — inline arrows would cause infinite re-subscription
  const onEntregaChange = useCallback(() => {
    refetchEntregas();
  }, [refetchEntregas]);
  const onColetaChange = useCallback(() => {
    refetchColetas();
  }, [refetchColetas]);

  // `realtime_tracking_enabled` esta no banco e nenhum codigo a lia: o
  // interruptor do rastreamento ao vivo nao tinha efeito e cada tela aberta
  // mantinha duas assinaturas (ou, nas tabelas fora da publication, polling).
  // Desligada, o dado continua aparecendo — so para de se atualizar sozinho, e
  // o botao de atualizar segue funcionando. `useRealtime` respeita `enabled`
  // tanto na assinatura (useRealtime.tsx:231) quanto no polling (:295).
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const rastreamentoAoVivoAtivo =
    !isFlagDisabled(flags as FeatureFlagRow[], "realtime_tracking_enabled") &&
    !carregandoFlags;

  // Realtime subscriptions
  useRealtime({
    table: "entregas",
    onInsert: onEntregaChange,
    onUpdate: onEntregaChange,
    enabled: rastreamentoAoVivoAtivo,
  });
  useRealtime({
    table: "coletas",
    onInsert: onColetaChange,
    onUpdate: onColetaChange,
    enabled: rastreamentoAoVivoAtivo,
  });

  // Normalize all data into UnifiedShipment[]
  const shipments: UnifiedShipment[] = useMemo(() => {
    const result: UnifiedShipment[] = [];

    // Normalize entregas
    interface EntregaRow {
      id: string;
      numero_entrega: string;
      status: string;
      endereco_entrega: string;
      transportadora_id: string | null;
      previsao_entrega: string | null;
      data_entrega_efetiva: string | null;
      codigo_rastreamento: string | null;
      nf_remessa: string | null;
      valor_frete: number | null;
      latitude: number | null;
      longitude: number | null;
      transportadora?: { nome_fantasia: string } | null;
      cliente?: { razao_social: string } | null;
    }
    ((entregas as EntregaRow[] | undefined) || []).forEach((e) => {
      const t = e.transportadora as { nome_fantasia: string } | null;
      const c = e.cliente as { razao_social: string } | null;

      // Etapa 087: quando ha envio vigente com fase gravada pelo sync de
      // transportadora (braspress-sync e, no futuro, outras), ele e a fonte
      // de verdade para status/previsao/timeline — `entregas.status` so
      // muda em transicoes manuais e fica para tras.
      const envioVigente = envioVigentePorEntrega.get(e.id);
      const statusEfetivo = envioVigente?.status_normalizado ?? e.status;
      const previsaoEfetiva =
        envioVigente?.prazo_previsto ?? e.previsao_entrega;
      const atrasado = isAtrasado(
        previsaoEfetiva,
        statusEfetivo,
        e.data_entrega_efetiva,
      );
      const eventosDoSync = envioVigente
        ? eventosPorEnvio.get(envioVigente.id) || []
        : [];
      const eventos = [
        ...(eventosPorEntrega.get(e.id) || []),
        ...eventosDoSync,
      ].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

      result.push({
        id: e.id,
        numero: e.numero_entrega,
        tipo: "entrega",
        status: statusEfetivo,
        statusLabel: getStatusLabel(statusEfetivo),
        statusColor: getStatusColor(statusEfetivo),
        origem: "Promobrindes SP",
        destino: e.endereco_entrega,
        transportadora: t?.nome_fantasia || "N/A",
        transportadoraId: e.transportadora_id,
        envioId: envioVigente?.id ?? null,
        previsao: previsaoEfetiva,
        dataEfetiva: e.data_entrega_efetiva,
        codigoRastreamento: e.codigo_rastreamento,
        nfRemessa: e.nf_remessa,
        valorFrete: e.valor_frete,
        cliente: c?.razao_social || null,
        atrasado,
        diasAtraso: calcDiasAtraso(previsaoEfetiva, statusEfetivo),
        events: eventos,
        coordinates:
          e.latitude && e.longitude
            ? { lat: e.latitude, lng: e.longitude }
            : undefined,
      });
    });

    // Normalize coletas
    interface ColetaRow {
      id: string;
      numero_coleta: string;
      status: string;
      endereco_coleta: string;
      transportadora_id: string | null;
      data_prevista_coleta: string | null;
      data_efetiva_coleta: string | null;
      codigo_rastreamento: string | null;
      tipo_coleta?: string;
      transportadora?: { nome_fantasia: string } | null;
      fornecedor?: { razao_social: string } | null;
    }
    ((coletas as ColetaRow[] | undefined) || []).forEach((c) => {
      const t = c.transportadora as { nome_fantasia: string } | null;
      const f = c.fornecedor as { razao_social: string } | null;
      const atrasado = isAtrasado(
        c.data_prevista_coleta,
        c.status,
        c.data_efetiva_coleta,
      );

      result.push({
        id: c.id,
        numero: c.numero_coleta,
        tipo: "coleta",
        status: c.status,
        statusLabel: getStatusLabel(c.status),
        statusColor: getStatusColor(c.status),
        origem: c.endereco_coleta,
        destino: "Promobrindes SP",
        transportadora:
          t?.nome_fantasia ||
          (c.tipo_coleta === "lalamove" ? "Lalamove" : "N/A"),
        transportadoraId: c.transportadora_id,
        envioId: null,
        previsao: c.data_prevista_coleta,
        dataEfetiva: c.data_efetiva_coleta,
        codigoRastreamento: c.codigo_rastreamento,
        nfRemessa: null,
        valorFrete: null,
        cliente: f?.razao_social || null,
        atrasado,
        diasAtraso: calcDiasAtraso(c.data_prevista_coleta, c.status),
        events: [],
        coordinates: undefined,
      });
    });

    return result;
  }, [
    entregas,
    coletas,
    eventosPorEntrega,
    envioVigentePorEntrega,
    eventosPorEnvio,
  ]);

  // Apply filters
  const filteredShipments = useMemo(() => {
    let filtered = shipments;

    // Status filter
    switch (filter) {
      case "atrasados":
        filtered = filtered.filter((s) => s.atrasado);
        break;
      case "em_transito":
        filtered = filtered.filter((s) =>
          EM_TRANSITO_STATUSES.includes(s.status),
        );
        break;
      case "entregue":
        filtered = filtered.filter((s) =>
          ["entregue", "finalizado", "recebido", "coletado"].includes(s.status),
        );
        break;
      case "pendentes":
        filtered = filtered.filter((s) => PENDENTE_STATUSES.includes(s.status));
        break;
    }

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.numero.toLowerCase().includes(term) ||
          s.destino.toLowerCase().includes(term) ||
          s.transportadora.toLowerCase().includes(term) ||
          s.cliente?.toLowerCase().includes(term) ||
          s.codigoRastreamento?.toLowerCase().includes(term) ||
          s.nfRemessa?.toLowerCase().includes(term),
      );
    }

    return filtered;
  }, [shipments, filter, searchTerm]);

  // Summary stats
  const summary = useMemo(
    () => ({
      total: shipments.length,
      emTransito: shipments.filter((s) =>
        EM_TRANSITO_STATUSES.includes(s.status),
      ).length,
      atrasados: shipments.filter((s) => s.atrasado).length,
      entregues: shipments.filter((s) =>
        ["entregue", "finalizado", "recebido", "coletado"].includes(s.status),
      ).length,
      pendentes: shipments.filter((s) => PENDENTE_STATUSES.includes(s.status))
        .length,
      custoTotal: shipments.reduce((sum, s) => sum + (s.valorFrete || 0), 0),
    }),
    [shipments],
  );

  const refetch = useCallback(() => {
    refetchEntregas();
    refetchColetas();
  }, [refetchEntregas, refetchColetas]);

  return {
    shipments: filteredShipments,
    allShipments: shipments,
    summary,
    isLoading: loadingEntregas || loadingColetas,
    isError: isErrorEntregas || isErrorColetas,
    /** Uma das consultas falhou sem nunca ter trazido dados: a lista estaria incompleta. */
    semDados: (isErrorEntregas && !entregas) || (isErrorColetas && !coletas),
    filter,
    setFilter,
    searchTerm,
    setSearchTerm,
    refetch,
    getStatusLabel,
    getStatusColor,
    /** `false` quando `realtime_tracking_enabled` esta desligada no banco. */
    rastreamentoAoVivoAtivo,
  };
}
