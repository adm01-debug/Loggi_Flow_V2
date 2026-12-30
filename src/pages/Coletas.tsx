/* eslint-disable max-lines */
import { useState, useMemo, useCallback, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/common/ErrorState";
import {
  coletasNaoRealizadas,
  mensagemDoAlerta,
} from "@/lib/rodonaves/coletasNaoRealizadas";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useWhatsAppNotification } from "@/hooks/notifications/useWhatsAppNotification";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Package,
  Truck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageCircle,
  MapPin,
  Calendar,
  Download,
  LucideIcon,
  Building2,
  Filter,
  TrendingUp,
  Target,
  History,
  BarChart3,
  Pencil,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";

import { useExport } from "@/hooks/common/useExport";
import { useAcoesDeListagem } from "@/hooks/ui/useAcoesDeListagem";
import { cn } from "@/lib/utils";
import { ListItemSkeleton } from "@/components/ui/skeletons";
import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";

import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { ScannerButton } from "@/components/scanner/ScannerButton";
import { VirtualizedList } from "@/components/common/VirtualizedList";
import { RealtimeBadge } from "@/components/common/RealtimeBadge";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { useRealtime } from "@/hooks/data/useRealtime";
import { PickupDialog } from "@/components/coletas/PickupDialog";
import { PickupDetailsDialog } from "@/components/coletas/PickupDetailsDialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { toast } from "sonner";

import { Coleta, ColetaStatus } from "@/components/coletas/types";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { m, AnimatePresence } from "framer-motion";
import { assertGravou } from "@/lib/conflitoVersao";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

const statusConfig: Record<
  ColetaStatus,
  { label: string; color: string; icon: LucideIcon }
> = {
  aguardando_liberacao: {
    label: "Aguardando",
    color: "bg-muted text-muted-foreground",
    icon: Clock,
  },
  solicitada: {
    label: "Solicitada",
    color: "bg-primary/15 text-primary",
    icon: Package,
  },
  em_transito: {
    label: "Em Trânsito",
    color: "bg-warning/15 text-warning",
    icon: Truck,
  },
  chegou_expedicao: {
    label: "Na Expedição",
    color: "bg-accent text-accent-foreground",
    icon: Building2,
  },
  conferencia_ok: {
    label: "Conferida",
    color: "bg-success/15 text-success",
    icon: CheckCircle2,
  },
  divergencia: {
    label: "Divergência",
    color: "bg-destructive/15 text-destructive",
    icon: AlertTriangle,
  },
  finalizada: {
    label: "Finalizada",
    color: "bg-success/20 text-success",
    icon: CheckCircle2,
  },
  cancelada: {
    label: "Cancelada",
    color: "bg-destructive/10 text-destructive",
    icon: XCircle,
  },
};

// Constante de modulo pela mesma razao do Index: array literal como queryKey
// reassina o canal a cada render (contrato em src/hooks/data/useRealtime.tsx).
const COLETAS_QUERY_KEY = ["coletas-list"];

const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

function formatarVariacao(v: number | null): string {
  if (v === null) return "SEM BASE";
  const sinal = v >= 0 ? "+" : "";
  return `${sinal}${v}%`;
}

function taxaNoPeriodo(
  lista: Coleta[],
  pred: (c: Coleta) => boolean,
): number | null {
  return lista.length > 0
    ? (lista.filter(pred).length / lista.length) * 100
    : null;
}

// Variação real: semana mais recente dos dados vs. a semana anterior a ela, por
// created_at. A referência é o created_at mais recente em coletas (não Date.now(),
// que é impuro durante o render) — equivalente na prática, já que a lista é
// sincronizada em tempo real. Sem base na semana anterior, sem variação (null).
function calcularVariacaoSemanal(coletas: Coleta[]): {
  variacaoOtif: number | null;
  variacaoDivergencia: number | null;
} {
  if (coletas.length === 0) {
    return { variacaoOtif: null, variacaoDivergencia: null };
  }
  const maisRecente = Math.max(
    ...coletas.map((c) => new Date(c.created_at).getTime()),
  );
  const idadeMs = (c: Coleta) => maisRecente - new Date(c.created_at).getTime();
  const semanaAtual = coletas.filter((c) => idadeMs(c) <= SEMANA_MS);
  const semanaAnterior = coletas.filter(
    (c) => idadeMs(c) > SEMANA_MS && idadeMs(c) <= 2 * SEMANA_MS,
  );
  const ehConferida = (c: Coleta) =>
    c.status === "conferencia_ok" || c.status === "finalizada";
  const ehDivergencia = (c: Coleta) => c.status === "divergencia";

  const otifAtual = taxaNoPeriodo(semanaAtual, ehConferida);
  const otifAnterior = taxaNoPeriodo(semanaAnterior, ehConferida);
  const variacaoOtif =
    otifAtual !== null && otifAnterior !== null
      ? Math.round(otifAtual - otifAnterior)
      : null;

  const divergenciaAtual = taxaNoPeriodo(semanaAtual, ehDivergencia);
  const divergenciaAnterior = taxaNoPeriodo(semanaAnterior, ehDivergencia);
  const variacaoDivergencia =
    divergenciaAtual !== null && divergenciaAnterior !== null
      ? Math.round(divergenciaAtual - divergenciaAnterior)
      : null;

  return { variacaoOtif, variacaoDivergencia };
}

export default function Coletas() {
  const { exportToCSV } = useExport();

  const qc = useQueryClient();
  // Etapa 038: o formulario mora na URL (?coleta=1). Salvar troca a entrada,
  // entao o Voltar nao reabre a coleta enviada — e o Voltar do navegador fecha.
  const {
    isOpen: isDialogOpen,
    open: abrirDialogo,
    close: fecharDialogo,
  } = useDialogQueryParam("coleta");
  useAcoesDeListagem({
    novo: () => {
      setSelectedPickup(null);
      abrirDialogo("nova");
    },
    exportar: () =>
      exportToCSV(coletas as unknown as Record<string, unknown>[], {
        filename: "coletas",
      }),
  });
  const [selectedPickup, setSelectedPickup] = useState<Coleta | null>(null);
  // Etapa 069: a ficha da coleta mora na URL (/coletas/:id). O objeto
  // `selectedPickup` continua sendo a fonte dos dados; o id so define se a
  // ficha esta aberta, e a ficha busca a coleta quando chega por link direto.
  const { id: idColeta } = useParams<{ id: string }>();
  const navigate = useNavigate();

  /** Etapa 154: mesma abertura por clique e por Enter/Espaço no cartão. */
  const abrirColeta = (coleta: Coleta) => {
    playAction();
    setSelectedPickup(coleta);
    navigate(`/coletas/${coleta.id}`);
  };
  const [pickupToDelete, setPickupToDelete] = useState<Coleta | null>(null);
  const { playAction } = useAudioFeedback();
  const [activeView, setActiveView] = useState("grid");

  const deleteColetaMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("coletas")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Mover a coleta para a lixeira");
    },
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: COLETAS_QUERY_KEY });
      setPickupToDelete(null);
      // Etapa 073: a exclusao e logica (deleted_at), entao o aviso oferece desfazer.
      toast.success("Coleta movida para lixeira!", {
        action: {
          label: "Desfazer",
          onClick: () => restoreColetaMut.mutate(id),
        },
        duration: 10_000,
      });
    },
    onError: (e) => toast.error("Erro ao remover coleta: " + e.message),
  });

  const restoreColetaMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("coletas")
        .update({ deleted_at: null }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Restaurar a coleta");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COLETAS_QUERY_KEY });
      toast.success("Coleta restaurada!");
    },
    onError: (e) => toast.error("Erro ao restaurar coleta: " + e.message),
  });

  const {
    data: coletas = [],
    isLoading: loading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: COLETAS_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coletas")
        .select(
          `id, numero_coleta, endereco_coleta, contato_coleta, tipo_coleta,
           fornecedor_id, transportadora_id, data_prevista_coleta,
           data_efetiva_coleta, data_recebimento, qtd_volumes, qtd_recebida,
           responsavel_recebimento, comprovante_coleta_url, nf_fornecedor, nf_anexo_url,
           peso_estimado_kg, peso_efetivo, codigo_rastreamento, status,
           observacoes, is_reverse, is_urgent, custo_estimado, custo_real,
           created_at, version,
           fornecedores!fk_coletas_fornecedor(razao_social, nome_fantasia),
           transportadoras!fk_coletas_transportadora(nome_fantasia, whatsapp_operacional)`,
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;
      return data as unknown as Coleta[];
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });

  /**
   * Releitura da coleta aberta, e não só da lista.
   *
   * `selectedPickup` é o snapshot com que os diálogos montam o travamento
   * otimista (`.eq("version", ...)`), e o banco bumpa `version` em TODA escrita
   * (trigger `tr_increment_coletas_version`). `refetch` sozinho renova a lista
   * e deixa o snapshot aberto na versão antiga: a segunda escrita da mesma
   * ficha — outro status, ou a aba Conferência — bateria com versão velha,
   * afetaria 0 linha e acusaria conflito sem ninguém ter mexido junto. Aqui o
   * snapshot volta a apontar para a linha recém-lida (versão, status e peso
   * esperado inclusive).
   */
  // Link direto para /coletas/:id: a ficha abre com a coleta que o banco
  // tem, nao com um snapshot vazio.
  useEffect(() => {
    if (!idColeta || selectedPickup?.id === idColeta) return;
    const naLista = coletas.find((c) => c.id === idColeta);
    if (naLista) {
      // setState fora do corpo do efeito: evita render em cascata no commit.
      const t = setTimeout(() => setSelectedPickup(naLista), 0);
      return () => clearTimeout(t);
    }
    supabase
      .from("coletas")
      .select(
        `id, numero_coleta, endereco_coleta, contato_coleta, tipo_coleta,
         fornecedor_id, transportadora_id, data_prevista_coleta,
         data_efetiva_coleta, data_recebimento, qtd_volumes, qtd_recebida,
         responsavel_recebimento, comprovante_coleta_url, nf_fornecedor, nf_anexo_url,
         peso_estimado_kg, peso_efetivo, codigo_rastreamento, status,
         observacoes, is_reverse, is_urgent, custo_estimado, custo_real,
         created_at, version,
         fornecedores!fk_coletas_fornecedor(razao_social, nome_fantasia),
         transportadoras!fk_coletas_transportadora(nome_fantasia, whatsapp_operacional)`,
      )
      .eq("id", idColeta)
      .is("deleted_at", null)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSelectedPickup(data as unknown as Coleta);
      });
  }, [idColeta, coletas, selectedPickup]);

  const recarregarSelecionada = useCallback(async () => {
    const { data } = await refetch();
    setSelectedPickup((atual) =>
      atual ? (data?.find((c) => c.id === atual.id) ?? atual) : atual,
    );
  }, [refetch]);

  // Constante de modulo pela mesma razao do Index (contrato no hook).
  // `coletas` saiu da publication `supabase_realtime` (migration de 2026-04-03),
  // entao o canal nao entrega evento: sem `onPoll` a lista nunca se atualizava.
  useRealtime({
    table: "coletas",
    queryKey: COLETAS_QUERY_KEY,
    onPoll: refetch,
  });

  // Etapa 085: coleta do dia sem baixa de recebimento e com o expediente
  // vencido. O alerta nao bloqueia nada; e aviso para a expedicao.
  const alertasDeColeta = useMemo(
    () =>
      coletasNaoRealizadas(
        coletas.map((c) => ({
          id: c.id,
          numero_coleta: c.numero_coleta,
          status: c.status,
          data_prevista_coleta: c.data_prevista_coleta,
        })),
      ),
    [coletas],
  );

  // Etapa 085 item 2: o alerta vira mensagem para o WhatsApp operacional da
  // transportadora. O numero fica na flag `whatsapp_expedicao_operacional`.
  const {
    sendCarrierPickupAlert,
    isSending: enviandoAvisoColeta,
    whatsappAtivo,
  } = useWhatsAppNotification();

  const filterConfig: FilterConfig<Coleta> = {
    search: {
      fields: ["numero_coleta", "endereco_coleta", "observacoes"],
      placeholder: "Buscar coletas...",
    },
    status: {
      field: "status",
      options: Object.entries(statusConfig).map(([k, v]) => ({
        value: k,
        label: v.label,
      })),
      label: "Status",
    },
  };

  const {
    filteredData,
    filters,
    setSearch,
    setStatus,
    clearFilters,
    totalFiltered,
    totalOriginal,
  } = useFiltersNaUrl(coletas, filterConfig);
  const { sortedData } = useOrdenacaoNaUrl(filteredData, {
    defaultKey: "created_at",
    defaultDirection: "desc",
  });
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 10 });

  const stats = useMemo(() => {
    const finalizadas = coletas.filter((c) => c.status === "finalizada");
    const conferidas = coletas.filter(
      (c) => c.status === "conferencia_ok" || c.status === "finalizada",
    );
    const divergencias = coletas.filter(
      (c) => c.status === "divergencia",
    ).length;

    const otif =
      coletas.length > 0
        ? Math.round((conferidas.length / coletas.length) * 100)
        : 0;
    const taxaDivergencia =
      coletas.length > 0
        ? Math.round((divergencias / coletas.length) * 100)
        : 0;

    const { variacaoOtif, variacaoDivergencia } =
      calcularVariacaoSemanal(coletas);

    // Lead Time médio real (data_recebimento - data_prevista_coleta), em horas
    const comPrevistaERecebida = coletas.filter(
      (c) => c.data_prevista_coleta && c.data_recebimento,
    ) as Array<
      Coleta & {
        data_prevista_coleta: string;
        data_recebimento: string;
      }
    >;
    const leadTimeHoras =
      comPrevistaERecebida.length > 0
        ? comPrevistaERecebida.reduce((acc, c) => {
            const prevista = new Date(c.data_prevista_coleta).getTime();
            const recebimento = new Date(c.data_recebimento).getTime();
            return acc + Math.max((recebimento - prevista) / 3600000, 0);
          }, 0) / comPrevistaERecebida.length
        : null;

    // Agregação semanal real (Seg..Dom) a partir de created_at
    const dias = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];
    const diaIndex = (iso: string) => (new Date(iso).getDay() + 6) % 7;
    const porDia = coletas.reduce<
      Record<number, { total: number; ok: number; div: number }>
    >((acc, c) => {
      const i = diaIndex(c.created_at);
      if (!acc[i]) acc[i] = { total: 0, ok: 0, div: 0 };
      acc[i].total += 1;
      if (c.status === "conferencia_ok" || c.status === "finalizada") {
        acc[i].ok += 1;
      }
      if (c.status === "divergencia") acc[i].div += 1;
      return acc;
    }, {});
    const diasSemana = dias.map((name, i) => ({
      name,
      otif:
        porDia[i] && porDia[i].total > 0
          ? Math.round((porDia[i].ok / porDia[i].total) * 100)
          : 0,
      vol: porDia[i] ? porDia[i].total : 0,
      divergencia:
        porDia[i] && porDia[i].total > 0
          ? Math.round((porDia[i].div / porDia[i].total) * 100)
          : 0,
    }));

    return {
      total: coletas.length,
      aguardando: coletas.filter((c) => c.status === "aguardando_liberacao")
        .length,
      transito: coletas.filter((c) => c.status === "em_transito").length,
      finalizadas: finalizadas.length,
      otif,
      taxaDivergencia,
      variacaoOtif,
      variacaoDivergencia,
      leadTime: leadTimeHoras !== null ? `${leadTimeHoras.toFixed(1)}h` : "—",
      diasSemana,
    };
  }, [coletas]);

  if (loading) {
    // Etapa 114: a espera mostra a forma do cartao que vai chegar, nao um spinner solto.
    return (
      <>
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border/50 bg-card">
              <ListItemSkeleton />
            </div>
          ))}
        </div>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <div className="flex min-h-[60vh] items-center justify-center">
          <ErrorState
            title="Erro ao carregar coletas"
            description={
              error?.message ||
              "Não foi possível carregar as coletas. Tente novamente."
            }
            onRetry={() => window.location.reload()}
            error={error}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="space-y-8 pb-20">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <m.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex-1 min-w-0"
          >
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-primary via-primary/80 to-primary/40 shadow-xl shadow-primary/20 group cursor-pointer transition-transform hover:rotate-6">
                <Package className="w-6 h-6 sm:w-9 sm:h-9 text-white animate-pulse" />
              </div>
              <div className="flex flex-col">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-black text-foreground tracking-tighter drop-shadow-sm">
                  Coletas
                </h1>
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-primary uppercase tracking-[0.2em]">
                    Fluxo de Entrada Nexus
                  </span>
                  <RealtimeBadge isSyncing={loading} className="scale-90" />
                </div>
              </div>
            </div>
          </m.div>

          <m.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-wrap gap-3"
          >
            <div className="bg-sidebar-accent/50 p-1 rounded-xl border border-white/5 flex gap-1 mr-2">
              <Button
                variant={activeView === "grid" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveView("grid")}
                className="h-9 px-3 rounded-lg text-xs font-black uppercase tracking-widest gap-2"
              >
                <Filter className="w-3.5 h-3.5" /> Grid
              </Button>
              <Button
                variant={activeView === "insights" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveView("insights")}
                className="h-9 px-3 rounded-lg text-xs font-black uppercase tracking-widest gap-2"
              >
                <TrendingUp className="w-3.5 h-3.5" /> Insights
              </Button>
            </div>

            <Button
              variant="outline"
              size="lg"
              onClick={() =>
                exportToCSV(coletas as unknown as Record<string, unknown>[], {
                  filename: "coletas",
                })
              }
              className="h-12 px-6 rounded-xl border-2 font-bold uppercase tracking-widest text-xs gap-2 hover:bg-primary/5 transition-all"
              aria-label="Exportar coletas em CSV"
            >
              <Download className="w-4 h-4" />{" "}
              <span className="hidden sm:inline">Exportar</span>
            </Button>
            <Button
              size="lg"
              onClick={() => {
                setSelectedPickup(null);
                abrirDialogo("nova");
              }}
              className="h-12 px-8 rounded-xl font-black uppercase tracking-widest text-xs gap-2 bg-gradient-to-r from-primary via-primary/90 to-primary/80 shadow-xl shadow-primary/20 hover:scale-[1.03] transition-all"
            >
              <Plus className="w-5 h-5" /> Nova Coleta
            </Button>
          </m.div>
        </div>

        {alertasDeColeta.length > 0 && (
          <div
            className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 space-y-1"
            data-testid="alerta-coletas-nao-realizadas"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                <AlertTriangle className="w-4 h-4" />
                {alertasDeColeta.length === 1
                  ? "1 coleta de hoje não foi registrada como recebida"
                  : `${alertasDeColeta.length} coletas de hoje não foram registradas como recebidas`}
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={enviandoAvisoColeta || !whatsappAtivo}
                onClick={() => sendCarrierPickupAlert()}
                className="gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Avisar transportadora
              </Button>
            </div>
            <ul className="text-xs text-muted-foreground space-y-0.5">
              {alertasDeColeta.slice(0, 5).map((alerta) => (
                <li key={alerta.id}>{mensagemDoAlerta(alerta)}</li>
              ))}
            </ul>
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeView === "insights" ? (
            <div className="space-y-6">
              <m.div
                key="insights"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
              >
                <Card className="group relative overflow-hidden p-6 rounded-3xl bg-black/40 border-primary/20 backdrop-blur-xl shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-2xl bg-primary/10 text-primary">
                      <Target className="w-6 h-6" />
                    </div>
                    <Badge className="bg-success/10 text-success border-success/20">
                      {formatarVariacao(stats.variacaoOtif)}
                    </Badge>
                  </div>
                  <p className="text-3xl font-black tracking-tighter text-white">
                    {stats.otif}%
                  </p>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest mt-1">
                    OTIF Global_Node
                  </p>
                  <div className="mt-4 h-1 w-full bg-white/5 rounded-full overflow-hidden">
                    <m.div
                      initial={{ width: 0 }}
                      animate={{ width: `${stats.otif}%` }}
                      className="h-full bg-primary"
                    />
                  </div>
                </Card>

                <Card className="group relative overflow-hidden p-6 rounded-3xl bg-black/40 border-warning/20 backdrop-blur-xl shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-2xl bg-warning/10 text-warning">
                      <History className="w-6 h-6" />
                    </div>
                    <Badge className="bg-warning/10 text-warning border-warning/20">
                      {stats.leadTime !== "—" ? "ESTÁVEL" : "SEM DADO"}
                    </Badge>
                  </div>
                  <p className="text-3xl font-black tracking-tighter text-white">
                    {stats.leadTime}
                  </p>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest mt-1">
                    Lead Time Médio
                  </p>
                  <p className="text-xs text-muted-foreground mt-2 italic">
                    Coleta ➔ Recebimento_GRID
                  </p>
                </Card>

                <Card className="group relative overflow-hidden p-6 rounded-3xl bg-black/40 border-destructive/20 backdrop-blur-xl shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-2xl bg-destructive/10 text-destructive">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <Badge className="bg-destructive/10 text-destructive border-destructive/20">
                      {formatarVariacao(stats.variacaoDivergencia)}
                    </Badge>
                  </div>
                  <p className="text-3xl font-black tracking-tighter text-white">
                    {stats.taxaDivergencia}%
                  </p>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest mt-1">
                    Taxa Divergência
                  </p>
                  <div className="mt-4 flex gap-1">
                    {stats.diasSemana.map((d, i) => (
                      <m.div
                        key={i}
                        initial={{ height: 0 }}
                        animate={{ height: `${d.divergencia}%` }}
                        title={`${d.name}: ${d.divergencia}% divergência`}
                        className="flex-1 bg-destructive/40 rounded-t-sm"
                      />
                    ))}
                  </div>
                </Card>

                <Card className="group relative overflow-hidden p-6 rounded-3xl bg-black/40 border-success/20 backdrop-blur-xl shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 rounded-2xl bg-success/10 text-success">
                      <BarChart3 className="w-6 h-6" />
                    </div>
                    <Badge className="bg-success/10 text-success border-success/20">
                      ALTO DESEMPENHO
                    </Badge>
                  </div>
                  <p className="text-3xl font-black tracking-tighter text-white">
                    {stats.finalizadas}
                  </p>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest mt-1">
                    Protocolos Finalizados
                  </p>
                  <p className="text-xs text-muted-foreground mt-2 italic">
                    Ciclo completo de logística_REVERSE
                  </p>
                </Card>
              </m.div>

              <m.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 lg:grid-cols-3 gap-6"
              >
                <Card className="lg:col-span-2 p-8 rounded-[2.5rem] bg-black/40 border-white/5 backdrop-blur-2xl shadow-2xl overflow-hidden relative group">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-[0.4em] text-primary mb-1 italic">
                        Performance_Nexus OTIF
                      </h3>
                      <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
                        Sincronização de Fluxo Global em Tempo Real
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                      <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                        Live_Feed
                      </span>
                    </div>
                  </div>
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.diasSemana}>
                        <defs>
                          <linearGradient
                            id="colorOtif"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="var(--primary)"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="95%"
                              stopColor="var(--primary)"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(255,255,255,0.05)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="name"
                          stroke="rgba(255,255,255,0.2)"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="rgba(255,255,255,0.2)"
                          fontSize={10}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "rgba(0,0,0,0.9)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: "16px",
                            fontSize: "10px",
                            color: "#fff",
                          }}
                          itemStyle={{
                            color: "var(--primary)",
                            fontWeight: "bold",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="otif"
                          stroke="var(--primary)"
                          strokeWidth={4}
                          fillOpacity={1}
                          fill="url(#colorOtif)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-8 rounded-[2.5rem] bg-black/40 border-white/5 backdrop-blur-2xl shadow-2xl relative overflow-hidden group">
                  <h3 className="text-sm font-black uppercase tracking-[0.4em] text-warning mb-8 italic">
                    Distribuição_Volume
                  </h3>
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          {
                            type: "Inbound",
                            val:
                              stats.total -
                              coletas.filter((c) => c.is_reverse).length,
                          },
                          {
                            type: "Reversa",
                            val: coletas.filter((c) => c.is_reverse).length,
                          },
                          {
                            type: "Urgente",
                            val: coletas.filter((c) => c.is_urgent).length,
                          },
                        ]}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(255,255,255,0.05)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="type"
                          stroke="rgba(255,255,255,0.2)"
                          fontSize={9}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(255,255,255,0.02)" }}
                          contentStyle={{
                            backgroundColor: "rgba(0,0,0,0.9)",
                            border: "none",
                            borderRadius: "12px",
                            fontSize: "10px",
                          }}
                        />
                        <Bar dataKey="val" radius={[8, 8, 0, 0]}>
                          {["var(--primary)", "#a855f7", "#f97316"].map(
                            (fill, index) => (
                              <Cell key={`cell-${index}`} fill={fill} />
                            ),
                          )}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </m.div>
            </div>
          ) : (
            <m.div
              key="stats"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-6"
            >
              <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                    <Package className="w-6 h-6" />
                  </div>
                  <p className="text-3xl font-black tracking-tighter tabular-nums">
                    {stats.total}
                  </p>
                </div>
                <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
                  Total Geral
                </p>
              </div>
              <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-3 rounded-2xl bg-muted/20 text-muted-foreground group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                    <Clock className="w-6 h-6" />
                  </div>
                  <p className="text-3xl font-black tracking-tighter tabular-nums text-muted-foreground">
                    {stats.aguardando}
                  </p>
                </div>
                <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
                  Aguardando
                </p>
              </div>
              <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-3 rounded-2xl bg-warning/10 text-warning group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                    <Truck className="w-6 h-6" />
                  </div>
                  <p className="text-3xl font-black tracking-tighter tabular-nums text-warning">
                    {stats.transito}
                  </p>
                </div>
                <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
                  Em Trânsito
                </p>
              </div>
              <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
                <div className="flex items-center justify-between mb-2">
                  <div className="p-3 rounded-2xl bg-success/10 text-success group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-3xl font-black tracking-tighter tabular-nums text-success">
                    {stats.finalizadas}
                  </p>
                </div>
                <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
                  Finalizadas
                </p>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <FilterBar
          search={filters.search}
          onSearchChange={setSearch}
          status={filters.status}
          onStatusChange={setStatus}
          statusOptions={Object.entries(statusConfig).map(([k, v]) => ({
            value: k,
            label: v.label,
          }))}
          totalFiltered={totalFiltered}
          totalOriginal={totalOriginal}
          acoes={
            /* Etapa 166: ler o QR sem sair da lista — o codigo lido vira a busca
               e, se bater com uma coleta, a ficha dela abre por cima. */
            <ScannerButton
              size="sm"
              variant="ghost"
              showLabel={false}
              className="h-10 w-10 rounded-xl"
              onScan={(result) => {
                const codigo = result.text.trim();
                const achada = coletas.find(
                  (c) =>
                    c.codigo_rastreamento === codigo ||
                    c.numero_coleta === codigo,
                );
                if (achada) {
                  setSearch(codigo);
                  setSelectedPickup(achada);
                } else {
                  setSearch(codigo);
                }
              }}
            />
          }
        />

        {loading ? (
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl border border-border/50 bg-card"
              >
                <ListItemSkeleton />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-h-[400px]">
            {pagination.paginatedData.length > 0 ? (
              <VirtualizedList
                items={pagination.paginatedData}
                estimateSize={120}
                className="max-h-[70vh] rounded-xl pr-2"
                renderItem={(c) => {
                  const Icon = statusConfig[c.status]?.icon || Package;
                  const isAtrasado =
                    c.status !== "finalizada" &&
                    c.data_prevista_coleta &&
                    new Date(c.data_prevista_coleta) < new Date();

                  return (
                    <m.div
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="pb-4"
                    >
                      <Card
                        key={c.id}
                        className={cn(
                          "group relative overflow-hidden rounded-3xl bg-gradient-to-br from-card to-card/95 border-none shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all cursor-pointer border-l-4 border-l-transparent hover:border-l-primary",
                          isAtrasado &&
                            "border-l-destructive shadow-destructive/20 bg-destructive/5",
                          c.is_urgent &&
                            "border-l-orange-500 shadow-orange-500/10",
                          c.is_reverse &&
                            "border-l-purple-500 shadow-purple-500/10",
                        )}
                        onClick={() => abrirColeta(c)}
                        {...ACIONAVEL}
                        aria-label={`Abrir coleta ${c.numero_coleta ?? c.id}`}
                        onKeyDown={onKeyDownAcionavel(() => abrirColeta(c))}
                      >
                        <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                          <div className="flex items-center gap-5 flex-1">
                            <div
                              className={cn(
                                "p-4 rounded-2xl transition-all shadow-inner group-hover:scale-110 duration-500",
                                statusConfig[c.status]?.color,
                              )}
                            >
                              <Icon className="w-6 h-6" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-black text-xl tracking-tighter uppercase italic whitespace-nowrap shrink-0">
                                  {c.numero_coleta}
                                </p>
                                <Badge
                                  variant="secondary"
                                  className="text-xs h-5 font-black uppercase tracking-widest px-2 bg-primary/5 text-primary border-primary/10"
                                >
                                  {c.tipo_coleta}
                                </Badge>
                                {c.is_reverse && (
                                  <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20 h-5 text-xs font-black uppercase tracking-widest px-2">
                                    REVERSA
                                  </Badge>
                                )}
                                {c.is_urgent && (
                                  <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20 h-5 text-xs font-black uppercase tracking-widest px-2 animate-pulse">
                                    URGENTE
                                  </Badge>
                                )}
                                {isAtrasado && (
                                  <Badge
                                    variant="destructive"
                                    className="animate-pulse h-5 text-xs font-black uppercase tracking-widest px-2"
                                  >
                                    ATRASO_SLA
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground font-bold uppercase tracking-tight mt-0.5">
                                {c.fornecedores?.nome_fantasia ||
                                  c.fornecedores?.razao_social}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-4 flex-[2] bg-sidebar-accent/30 p-4 rounded-2xl border border-border/50 backdrop-blur-sm">
                            <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80 min-w-0">
                              <div className="p-2 rounded-lg bg-background shadow-sm">
                                <MapPin className="w-4 h-4 text-primary" />
                              </div>
                              <span
                                className="min-w-0 flex-1 truncate uppercase text-xs tracking-tight"
                                title={c.endereco_coleta}
                              >
                                {c.endereco_coleta}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                              <div className="p-2 rounded-lg bg-background shadow-sm">
                                <Calendar className="w-4 h-4 text-primary" />
                              </div>
                              <span
                                className={cn(
                                  "uppercase text-xs tracking-tight whitespace-nowrap",
                                  isAtrasado && "text-destructive font-black",
                                )}
                              >
                                {c.data_prevista_coleta
                                  ? new Date(
                                      c.data_prevista_coleta,
                                    ).toLocaleDateString("pt-BR", {
                                      day: "2-digit",
                                      month: "short",
                                    })
                                  : "-"}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                              <div className="p-2 rounded-lg bg-background shadow-sm">
                                <Package className="w-4 h-4 text-primary" />
                              </div>
                              <span className="uppercase text-xs tracking-tight whitespace-nowrap">
                                {c.qtd_volumes} VOLUMES
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Badge
                              className={cn(
                                "px-4 py-1.5 font-black uppercase tracking-widest text-xs rounded-xl shadow-sm",
                                statusConfig[c.status]?.color,
                              )}
                            >
                              {statusConfig[c.status]?.label}
                            </Badge>
                            {/* Etapa 062: edição direto do cartão */}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPickup(c);
                                abrirDialogo("editar");
                              }}
                              aria-label="Editar coleta"
                              title="Editar coleta"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPickupToDelete(c);
                              }}
                              aria-label="Excluir coleta"
                              title="Excluir coleta"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </m.div>
                  );
                }}
              />
            ) : (
              <div className="text-center py-20 bg-muted/20 rounded-xl border-2 border-dashed">
                <Package className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground font-medium">
                  Nenhuma coleta encontrada
                </p>
                <Button variant="link" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              </div>
            )}
          </div>
        )}

        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.setPage}
          pageSize={pagination.pageSize}
          totalItems={totalFiltered}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          hasNextPage={pagination.hasNextPage}
          hasPrevPage={pagination.hasPrevPage}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={pagination.setPageSize}
          onNextPage={pagination.nextPage}
          onPrevPage={pagination.prevPage}
          onFirstPage={pagination.firstPage}
          onLastPage={pagination.lastPage}
        />
      </div>

      <ConfirmDialog
        open={!!pickupToDelete}
        onOpenChange={(open) => !open && setPickupToDelete(null)}
        title="Excluir coleta"
        description={`Mover a coleta ${pickupToDelete?.numero_coleta ?? ""} para a lixeira? A exclusão é lógica e pode ser desfeita pelo banco de dados.`}
        confirmText="Excluir"
        type="danger"
        onConfirm={() => {
          if (pickupToDelete) deleteColetaMut.mutate(pickupToDelete.id);
        }}
        isLoading={deleteColetaMut.isPending}
      />

      <PickupDialog
        open={isDialogOpen}
        onOpenChange={(open) => (open ? abrirDialogo() : fecharDialogo())}
        onSuccess={recarregarSelecionada}
        pickup={selectedPickup}
      />

      <PickupDetailsDialog
        open={!!idColeta}
        onOpenChange={(aberto) => {
          // Etapa 099: fechar troca a entrada em vez de empilhar — sem isso o
          // Voltar reabria a ficha que o operador acabou de fechar.
          if (!aberto) navigate("/coletas", { replace: true });
        }}
        pickup={selectedPickup}
        statusConfig={statusConfig}
        onStatusUpdate={recarregarSelecionada}
        onEdit={(c) => {
          navigate("/coletas", { replace: true });
          setSelectedPickup(c);
          abrirDialogo("editar");
        }}
      />
    </>
  );
}
