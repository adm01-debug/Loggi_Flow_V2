/* eslint-disable max-lines */
import { useState, useCallback } from "react";
import type { DateRange } from "react-day-picker";
import { m, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Package,
  Truck,
  Clock,
  RefreshCw,
  ArrowRight,
  LucideIcon,
  AlertTriangle,
  FileText,
  LayoutGrid,
  Activity,
  History,
  MapPin,
  Tag,
  Send,
  XCircle,
} from "lucide-react";
import { useRealtime } from "@/hooks/data/useRealtime";
import { FilterBar } from "@/components/common/FilterBar";
import { ErrorState } from "@/components/common/ErrorState";
import {
  useFilters,
  limitesDoPeriodo,
  FilterConfig,
} from "@/hooks/common/useFilters";
import { cn } from "@/lib/utils";
import { estadoDaTela } from "@/lib/estadosDeTela";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type EntregaStatus = Database["public"]["Enums"]["entrega_status"];
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyStateGuide } from "@/components/common/EmptyStateGuide";
import { DataExporter } from "@/components/common/DataExporter";
import { ExpeditionDetailsDialog } from "@/components/shipping/ExpeditionDetailsDialog";
import { situacaoPrazo } from "@/lib/prazoDespacho";
import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";
import { useAuth } from "@/hooks/auth/useAuth";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import {
  TRANSICOES_ENTREGA,
  mensagemRecusaTransicao,
} from "@/lib/statusTransitions";
import { assertAtualizou } from "@/lib/conflitoVersao";
import { log } from "@/utils/logSeguro";

interface Despacho {
  id: string;
  numero: string;
  numero_entrega: string;
  cliente: string;
  destino: string;
  status: string;
  transportadora?: string;
  nf_remessa?: string | null;
  box_alocado?: string | null;
  tags?: string[] | null;
  link_rastreamento?: string | null;
  version: number;
  created_at: string;
  valor_frete?: number | null;
  peso_kg?: number | null;
  transportadora_id?: string | null;
  despacho_limite?: string | null;
  despacho_limite_sugerido?: string | null;
  despacho_limite_confirmado_em?: string | null;
  despacho_limite_motivo?: string | null;
  entrega_prometida_ate?: string | null;
  prazo_iniciado_em?: string | null;
  prioridade_prazo?: string | null;
  dias_uteis_prometidos?: number | null;
}

const filterConfig: FilterConfig<Despacho> = {
  search: {
    fields: ["numero", "numero_entrega", "cliente", "destino"],
    placeholder: "Buscar protocolo...",
  },
  status: {
    field: "status",
    options: [
      { value: "pronto_despacho", label: "BOX" },
      { value: "cotacao_frete", label: "Cotação" },
      { value: "nf_emitida", label: "NF" },
      { value: "despachado", label: "Despacho" },
    ],
  },
};

const statusConfig: Record<
  string,
  { label: string; color: string; icon: LucideIcon; acao?: string }
> = {
  pronto_despacho: {
    label: "BOX",
    color: "bg-blue-500/10 text-blue-700 border-blue-500/20",
    icon: Package,
    acao: "Iniciar cotação",
  },
  cotacao_frete: {
    label: "Cotação",
    color: "bg-amber-500/10 text-amber-800 border-amber-500/20",
    icon: Clock,
    acao: "Registrar NF",
  },
  nf_emitida: {
    label: "NF",
    color: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
    icon: FileText,
    acao: "Autorizar despacho",
  },
  despachado: {
    label: "Despacho",
    color: "bg-primary/10 text-primary border-primary/20",
    icon: Truck,
  },
  cancelada: {
    label: "Cancelada",
    color: "bg-destructive/10 text-destructive border-destructive/20",
    icon: XCircle,
  },
};

/** Cor do selo de despacho-limite no card (verde confirmado, ambar a confirmar, vermelho vencido). */
const CORES_PRAZO: Record<string, string> = {
  vencido: "bg-red-500/15 text-red-400 border-red-500/30",
  pendente: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  confirmado: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
};

/**
 * Proximo destino de avanco automatico. Retorna so quando existe exatamente um
 * destino valido: em bifurcacao (ex.: saiu_entrega -> entregue|ocorrencia) quem
 * decide e o operador, nao o botao.
 */
function proximoDestinoUnico(status: string): EntregaStatus | undefined {
  const destinos = (
    TRANSICOES_ENTREGA as Partial<Record<EntregaStatus, EntregaStatus[]>>
  )[status as EntregaStatus];
  if (!destinos || destinos.length !== 1) return undefined;
  return destinos[0];
}

export default function Despachos() {
  const { user } = useAuth();
  const { onStatusChange } = useRuleTriggers();
  const [confirmItem, setConfirmItem] = useState<Despacho | null>(null);
  const [selectedItem, setSelectedItem] = useState<Despacho | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { playSuccess, playWhoosh, playNotification } = useAudioFeedback();
  const [periodo, setPeriodo] = useState<DateRange>();
  // O periodo vai na consulta: filtrar so os 200 mais recentes esconderia os antigos.
  const { inicio, fim } = limitesDoPeriodo(periodo);
  const de = inicio?.toISOString();
  const ate = fim?.toISOString();

  const {
    data: despachos = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["despachos", { de, ate }],
    queryFn: async () => {
      let consulta = supabase
        .from("entregas")
        .select(
          "id, numero_entrega, status, nf_remessa, box_alocado, tags, version, link_rastreamento, endereco_entrega, created_at, valor_frete, peso_kg, transportadora_id, despacho_limite, despacho_limite_sugerido, despacho_limite_confirmado_em, despacho_limite_motivo, entrega_prometida_ate, prazo_iniciado_em, prioridade_prazo, dias_uteis_prometidos, cliente:clientes(razao_social, nome_fantasia), transportadora:transportadoras(nome_fantasia)",
        )
        .in("status", [
          "pronto_despacho",
          "cotacao_frete",
          "nf_emitida",
          "despachado",
        ])
        .is("deleted_at", null);
      if (de) consulta = consulta.gte("created_at", de);
      if (ate) consulta = consulta.lte("created_at", ate);
      const { data, error } = await consulta
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data || []).map((d: Record<string, unknown>) => ({
        id: d.id as string,
        numero:
          (d.numero_entrega as string)?.slice(-8) ||
          (d.id as string).slice(0, 8),
        numero_entrega: (d.numero_entrega as string) || "",
        cliente:
          (d.cliente as Record<string, string>)?.nome_fantasia ||
          (d.cliente as Record<string, string>)?.razao_social ||
          "Cliente",
        destino: (d.endereco_entrega as string) || "Endereço",
        status: (d.status as string) || "pronto_despacho",
        transportadora: (d.transportadora as Record<string, string>)
          ?.nome_fantasia,
        nf_remessa: d.nf_remessa as string | undefined,
        box_alocado: d.box_alocado as string | undefined,
        tags: d.tags as string[] | undefined,
        link_rastreamento: d.link_rastreamento as string | null,
        version: d.version as number,
        created_at: d.created_at as string,
        valor_frete: (d.valor_frete as number | null) ?? null,
        peso_kg: (d.peso_kg as number | null) ?? null,
        transportadora_id: (d.transportadora_id as string | null) ?? null,
        despacho_limite: (d.despacho_limite as string | null) ?? null,
        despacho_limite_sugerido:
          (d.despacho_limite_sugerido as string | null) ?? null,
        despacho_limite_confirmado_em:
          (d.despacho_limite_confirmado_em as string | null) ?? null,
        despacho_limite_motivo:
          (d.despacho_limite_motivo as string | null) ?? null,
        entrega_prometida_ate:
          (d.entrega_prometida_ate as string | null) ?? null,
        prazo_iniciado_em: (d.prazo_iniciado_em as string | null) ?? null,
        prioridade_prazo: (d.prioridade_prazo as string | null) ?? null,
        dias_uteis_prometidos:
          (d.dias_uteis_prometidos as number | null) ?? null,
      })) as Despacho[];
    },
  });

  // Cada periodo e um cache proprio: depois de uma mudanca, todos ficam velhos, senao
  // voltar a outro periodo mostra o card na etapa (e na version) antiga.
  const queryClient = useQueryClient();
  const recarregarFila = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["despachos"] });
  }, [queryClient]);

  // Referencias estaveis: som dentro de callback instavel pode tocar duas vezes se o
  // canal reabrir no meio do evento (contrato em src/hooks/data/useRealtime.tsx).
  const onEntregaNova = useCallback(() => {
    playNotification();
    recarregarFila();
  }, [playNotification, recarregarFila]);
  const onEntregaAtualizada = useCallback(() => {
    recarregarFila();
  }, [recarregarFila]);

  useRealtime({
    table: "entregas",
    onInsert: onEntregaNova,
    onUpdate: onEntregaAtualizada,
  });

  const {
    filteredData,
    filters,
    setSearch,
    setStatus,
    clearFilters,
    hasActiveFilters,
    totalFiltered,
    totalOriginal,
  } = useFilters(despachos, filterConfig);

  const columns = [
    "pronto_despacho",
    "cotacao_frete",
    "nf_emitida",
    "despachado",
  ];
  const getColumnItems = (status: string) =>
    filteredData.filter((d) => d.status === status);
  const stats = {
    total: despachos.length,
    prontos: despachos.filter((d) => d.status === "pronto_despacho").length,
    cotacao: despachos.filter((d) => d.status === "cotacao_frete").length,
    nfEmitida: despachos.filter((d) => d.status === "nf_emitida").length,
    despachados: despachos.filter((d) => d.status === "despachado").length,
  };

  const handleOpenDetails = (item: Despacho) => {
    playWhoosh();
    setSelectedItem(item);
    setDetailsOpen(true);
  };

  const moveToNextMutation = useMutation({
    mutationFn: async (item: Despacho) => {
      const nextStatus = proximoDestinoUnico(item.status);
      if (!nextStatus) return;

      const { error, count } = await supabase
        .from("entregas")
        .update({ status: nextStatus as EntregaStatus }, { count: "exact" })
        .eq("id", item.id)
        .eq("version", item.version);
      if (error) throw error;
      assertAtualizou(count);

      await onStatusChange("entrega", item.id, { status: nextStatus });

      const { error: histError } = await supabase
        .from("kanban_history")
        .insert({
          delivery_id: item.id,
          from_status: item.status,
          to_status: nextStatus,
          action_by: user?.id,
          notes: `Transição automática no Kanban: ${item.status} -> ${nextStatus}`,
        });
      if (histError) log.warn("kanban_history insert:", histError.message);

      return nextStatus;
    },
    onSuccess: (nextStatus) => {
      if (!nextStatus) return;
      playSuccess();
      toast.success(
        `Movido para ${statusConfig[nextStatus]?.label || nextStatus}`,
      );
      recarregarFila();
    },
    onError: (error: Error) =>
      toast.error(mensagemRecusaTransicao(error, "entrega") ?? error.message),
  });

  const moveToNext = (item: Despacho) => {
    const nextStatus = proximoDestinoUnico(item.status);
    if (!nextStatus) return;

    if (nextStatus === "despachado" && !item.nf_remessa) {
      toast.error(
        "NF de Simples Remessa obrigatória antes do despacho. Emita a NF primeiro.",
      );
      return;
    }

    if (nextStatus === "despachado") {
      setConfirmItem(item);
      return;
    }

    moveToNextMutation.mutate(item);
  };

  const confirmDispatchMutation = useMutation({
    mutationFn: async (item: Despacho) => {
      const { error, count } = await supabase
        .from("entregas")
        .update(
          {
            status: "despachado" as EntregaStatus,
            data_despacho: new Date().toISOString(),
          },
          { count: "exact" },
        )
        .eq("id", item.id)
        .eq("version", item.version);
      if (error) throw error;
      assertAtualizou(count);

      await onStatusChange("entrega", item.id, { status: "despachado" });

      const { error: histError } = await supabase
        .from("kanban_history")
        .insert({
          delivery_id: item.id,
          from_status: item.status,
          to_status: "despachado",
          action_by: user?.id,
          notes: "Despacho final autorizado",
        });
      if (histError) log.warn("kanban_history insert:", histError.message);
    },
    onSuccess: () => {
      playSuccess();
      toast.success("Entrega despachada com sucesso!");
      setConfirmItem(null);
      recarregarFila();
    },
    onError: (error: Error) =>
      toast.error(mensagemRecusaTransicao(error, "entrega") ?? error.message),
  });

  const confirmDispatch = () => {
    if (!confirmItem) return;
    confirmDispatchMutation.mutate(confirmItem);
  };

  // Etapa 130: a regra central decide o estado — espera vence erro, para uma
  // recarga em andamento nao trocar a fila ja carregada por tela de erro.
  if (
    estadoDaTela({ isLoading, isError, temItens: despachos.length > 0 }) ===
    "erro"
  ) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar despachos"
          detail={
            error?.message ||
            "Nao foi possivel carregar a fila de despacho. Tente novamente."
          }
          onRetry={() => refetch()}
          error={error}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto pb-12">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-foreground flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-border/50 shadow-2xl transition-transform hover:scale-110">
                <Package className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl">Expedição</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                    Live_Nexus
                  </span>
                </div>
                <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                  BOX → NF → DESPACHO
                </span>
              </div>
            </div>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Exporta o quadro como esta na tela (filtro aplicado). */}
          {filteredData.length > 0 && (
            <DataExporter
              data={filteredData.map((d) => ({
                numero_entrega: d.numero_entrega,
                cliente: d.cliente,
                destino: d.destino,
                status: d.status,
                transportadora: d.transportadora ?? "",
                box_alocado: d.box_alocado ?? "",
                despacho_limite:
                  d.despacho_limite ?? d.despacho_limite_sugerido ?? "",
                nf_remessa: d.nf_remessa ?? "",
                valor_frete: d.valor_frete ?? "",
                peso_kg: d.peso_kg ?? "",
              }))}
              filename="despachos"
            />
          )}
          <Button
            variant="outline"
            size="lg"
            onClick={() => refetch()}
            className="h-14 px-8 rounded-2xl border-border/50 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs gap-3 hover:bg-muted/50 transition-all group"
          >
            <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-700 text-primary" />
            Sincronizar
          </Button>
        </div>
      </div>

      {/* Tactical Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 px-2">
        {columns.map((col) => {
          const config = statusConfig[col];
          const statsKeyMap: Record<string, keyof typeof stats> = {
            pronto_despacho: "prontos",
            cotacao_frete: "cotacao",
            nf_emitida: "nfEmitida",
            despachado: "despachados",
          };
          const count = stats[statsKeyMap[col] ?? "despachados"];
          return (
            <div
              key={col}
              className={cn(
                "group relative overflow-hidden p-6 rounded-[2rem] border-2 backdrop-blur-3xl transition-all hover:scale-[1.02]",
                config.color,
              )}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-current opacity-5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:opacity-10 transition-opacity" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 rounded-2xl bg-black/20 backdrop-blur-xl">
                    <config.icon className="w-6 h-6" />
                  </div>
                  <span className="text-4xl font-black tracking-tighter tabular-nums italic">
                    {count}
                  </span>
                </div>
                <p className="text-xs font-black uppercase tracking-[0.4em]">
                  {config.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-2">
        <FilterBar
          search={filters.search}
          onSearchChange={setSearch}
          searchPlaceholder="Filtro de protocolo..."
          status={filters.status}
          onStatusChange={setStatus}
          statusOptions={filterConfig.status?.options}
          dateRange={periodo}
          onDateRangeChange={setPeriodo}
          hasActiveFilters={hasActiveFilters || periodo !== undefined}
          onClearFilters={() => {
            clearFilters();
            setPeriodo(undefined);
          }}
          totalFiltered={totalFiltered}
          totalOriginal={totalOriginal}
        />
      </div>

      <div className="flex items-center gap-3 px-6 py-4 rounded-[2rem] bg-amber-500/5 border border-amber-500/10 mx-2 backdrop-blur-sm">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 animate-pulse" />
        <p className="text-xs font-black uppercase tracking-widest text-amber-700">
          Protocolo de Segurança:{" "}
          <span className="text-foreground underline decoration-amber-500/30 underline-offset-4">
            NF de Remessa obrigatória
          </span>{" "}
          para transição final de despacho.
        </p>
      </div>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
          <p className="text-xs font-black text-primary uppercase tracking-[0.5em]">
            Carregando Malha Logística...
          </p>
        </div>
      )}
      {!isLoading && !periodo && despachos.length === 0 && (
        // Etapa 130: tela sem nenhum despacho explica o caminho em vez de mostrar 4 colunas vazias.
        <div className="px-2">
          <EmptyStateGuide
            icon={Send}
            title="Nenhum despacho aguardando"
            description="Toda entrega pronta para sair aparece aqui, separada por etapa. Comece registrando uma coleta para ter o que despachar."
            link={{ label: "Ir para as coletas", to: "/coletas" }}
          />
        </div>
      )}
      {!isLoading && (periodo || despachos.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 px-2">
          {columns.map((col) => {
            const config = statusConfig[col];
            const items = getColumnItems(col);
            return (
              <div key={col} className="flex flex-col gap-5 min-h-[600px]">
                <div
                  className={cn(
                    "p-5 rounded-[2rem] flex items-center justify-between shadow-2xl border-2 backdrop-blur-xl",
                    config.color,
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-black/20">
                      <config.icon className="w-5 h-5" />
                    </div>
                    <span className="font-black uppercase tracking-[0.3em] text-xs italic">
                      {config.label}
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className="bg-black/40 text-foreground border-border/50 font-black px-3 py-1 rounded-full text-xs"
                  >
                    {items.length}
                  </Badge>
                </div>

                <div className="flex-1 space-y-4">
                  <AnimatePresence mode="popLayout">
                    {items.map((item) => (
                      <m.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        whileHover={{ y: -5 }}
                        className="group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-card/40 to-card/20 border border-border/50 backdrop-blur-xl shadow-xl hover:shadow-primary/5 hover:border-primary/20 transition-all cursor-pointer p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        onClick={() => handleOpenDetails(item)}
                      >
                        <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="p-2 rounded-full bg-primary/10 text-primary">
                            <Activity className="w-4 h-4" />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 mb-4">
                          <span className="px-3 py-1 rounded-lg bg-black/40 border border-border/50 text-xs font-black text-primary tracking-widest uppercase">
                            #{item.numero_entrega.slice(-6)}
                          </span>
                          {item.box_alocado && (
                            <span className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                              <LayoutGrid className="w-3 h-3" /> BOX_
                              {item.box_alocado}
                            </span>
                          )}
                          {situacaoPrazo(item, item.status) !== "sem_prazo" && (
                            <span
                              className={cn(
                                "ml-auto flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-black uppercase tracking-tight",
                                CORES_PRAZO[situacaoPrazo(item, item.status)] ??
                                  "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
                              )}
                              title={`Despacho-limite: ${item.despacho_limite ?? item.despacho_limite_sugerido}`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                              {new Date(
                                `${item.despacho_limite ?? item.despacho_limite_sugerido}T12:00:00`,
                              ).toLocaleDateString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                              })}
                            </span>
                          )}
                        </div>

                        {/* O gatilho acessivel e o titulo, nao o card inteiro:
                            o card contem o botao de avancar, e `role=button`
                            no card o axe reprovava como `nested-interactive`. */}
                        <button
                          type="button"
                          aria-label={`Abrir detalhes do despacho ${item.cliente}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetails(item);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              handleOpenDetails(item);
                            }
                          }}
                          className="font-black text-lg tracking-tighter uppercase italic text-foreground group-hover:text-primary transition-colors truncate mb-1 max-w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                        >
                          {item.cliente}
                        </button>

                        {item.tags && item.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {item.tags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/20 text-xs font-black text-primary uppercase tracking-tighter border border-primary/30"
                              >
                                <Tag className="w-2 h-2" /> {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-xs font-medium text-muted-foreground truncate flex items-center gap-2 mb-4">
                          <MapPin className="w-3 h-3 text-primary/50" />{" "}
                          {item.destino}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-border/50">
                          <div className="flex gap-2">
                            {item.nf_remessa ? (
                              <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-xs font-black uppercase tracking-widest">
                                NF_LINKED
                              </Badge>
                            ) : (
                              <Badge className="bg-muted/50 text-muted-foreground border-border/50 text-xs font-black uppercase tracking-widest">
                                NF_PENDING
                              </Badge>
                            )}
                          </div>

                          {col !== "despachado" && proximoDestinoUnico(col) && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={moveToNextMutation.isPending}
                              className="h-auto max-w-full whitespace-normal px-3 py-1.5 rounded-xl font-black gap-2 group/btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveToNext(item);
                              }}
                            >
                              {config.acao}
                              <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-1 transition-transform" />
                            </Button>
                          )}
                        </div>
                      </m.div>
                    ))}
                  </AnimatePresence>

                  {items.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 bg-muted/50 rounded-[2.5rem] border-2 border-dashed border-border/50">
                      <History className="w-10 h-10 text-foreground/10 mb-3" />
                      <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.3em]">
                        Fila Limpa
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExpeditionDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        delivery={selectedItem}
        statusConfig={
          statusConfig as unknown as Record<
            string,
            { color: string; label: string; icon: LucideIcon }
          >
        }
        onStatusUpdate={recarregarFila}
      />

      <ConfirmDialog
        open={!!confirmItem}
        onOpenChange={(open) => !open && setConfirmItem(null)}
        title="AUTORIZAR DESPACHO FINAL"
        description={`Confirmar saída do material ${confirmItem?.numero_entrega}? Esta ação é irreversível e registrará o timestamp de saída na malha logistica.`}
        onConfirm={confirmDispatch}
        isLoading={confirmDispatchMutation.isPending}
      />
    </div>
  );
}
