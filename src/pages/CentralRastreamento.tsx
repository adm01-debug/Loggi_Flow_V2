/* eslint-disable max-lines */
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScannerButton } from "@/components/scanner/ScannerButton";
import { useUrlState } from "@/hooks/common/useUrlState";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsListSegmentada, TabsTrigger } from "@/components/ui/tabs";
import { StatsCard } from "@/components/common/StatsCard";
import { TrackingAlertsPanel } from "@/components/logistics/TrackingAlertsPanel";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import {
  useUnifiedTracking,
  UnifiedShipment,
  TrackingFilter,
} from "@/hooks/logistics/useUnifiedTracking";
import { useDelayPrediction } from "@/hooks/logistics/useDelayPrediction";
import { useAtualizarRastreio } from "@/hooks/logistics/useAtualizarRastreio";
import { useSaudeDoSync } from "@/hooks/logistics/useSaudeDoSync";
import {
  avaliarSituacaoDaRemessa,
  ROTULO_SITUACAO,
  type SituacaoDaRemessa,
} from "@/lib/rodonaves/situacaoDaRemessa";
import {
  Radar,
  Truck,
  ShieldAlert,
  Package,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Search,
  RefreshCw,
  Eye,
  Brain,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { estadoDaTela } from "@/lib/estadosDeTela";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useEffect, useMemo, useState } from "react";
import { m } from "framer-motion";

const FILTER_TABS: {
  value: TrackingFilter;
  label: string;
  icon: React.ElementType;
}[] = [
  { value: "all", label: "Todos", icon: Package },
  { value: "em_transito", label: "Em Trânsito", icon: Truck },
  { value: "atrasados", label: "Atrasados", icon: AlertTriangle },
  { value: "pendentes", label: "Pendentes", icon: Clock },
  { value: "entregue", label: "Entregues", icon: CheckCircle2 },
];

function formatDate(date: string | null): string {
  if (!date) return "—";
  try {
    return format(parseISO(date), "dd/MM/yy HH:mm", { locale: ptBR });
  } catch {
    return date;
  }
}

export default function CentralRastreamento() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Etapa 173: busca e filtro de status moram no endereco. O valor da URL e o
  // estado inicial do hook; os setters abaixo mantem os dois em sincronia.
  const [buscaDaUrl, gravarBusca] = useUrlState("q", "", { modo: "replace" });
  const [filtroDaUrl, gravarFiltro] = useUrlState("status", "all");
  // Endereco com valor desconhecido abre no padrao (regra da etapa 169).
  const filtroInicial = FILTER_TABS.some((t) => t.value === filtroDaUrl)
    ? (filtroDaUrl as TrackingFilter)
    : "all";
  const {
    shipments,
    summary,
    isLoading,
    semDados,
    filter,
    setFilter: aplicarFiltro,
    searchTerm,
    setSearchTerm: aplicarBusca,
    refetch,
  } = useUnifiedTracking({
    inicial: { filter: filtroInicial, searchTerm: buscaDaUrl },
  });

  const setSearchTerm = (valor: string) => {
    aplicarBusca(valor);
    gravarBusca(valor.trim() === "" ? null : valor);
  };
  const setFilter = (valor: TrackingFilter) => {
    aplicarFiltro(valor);
    gravarFiltro(valor);
  };

  const {
    isLoading: isPredicting,
    analyzeDelays,
    summary: predSummary,
  } = useDelayPrediction();

  // Etapa 090: atualização sob demanda de um envio só.
  const { atualizarAgora, envioEmAtualizacao } = useAtualizarRastreio();
  // Etapas 071/091: última sincronização e alerta de falha repetida.
  const { saude } = useSaudeDoSync();

  // Etapa 063/064: classificação operacional de cada envio (parado, atrasado,
  // ocorrência, extravio) e filtro por essa classificação.
  const situacoes = useMemo(() => {
    const mapa = new Map<string, SituacaoDaRemessa>();
    for (const envio of shipments)
      mapa.set(envio.id, avaliarSituacaoDaRemessa(envio));
    return mapa;
  }, [shipments]);
  const [situacaoFiltrada, gravarSituacao] = useUrlState("situacao", "todas");
  const enviosVisiveis = useMemo(() => {
    if (situacaoFiltrada === "todas") return shipments;
    return shipments.filter(
      (envio) => situacoes.get(envio.id) === situacaoFiltrada,
    );
  }, [shipments, situacoes, situacaoFiltrada]);
  const contagemPorSituacao = useMemo(() => {
    const contagem: Record<string, number> = {};
    for (const envio of shipments) {
      const situacao = situacoes.get(envio.id) ?? "em_andamento";
      contagem[situacao] = (contagem[situacao] ?? 0) + 1;
    }
    return contagem;
  }, [shipments, situacoes]);
  const problemas =
    (contagemPorSituacao.extravio ?? 0) + (contagemPorSituacao.ocorrencia ?? 0);

  const pagination = usePaginacaoNaUrl(enviosVisiveis, { initialPageSize: 20 });
  // Etapa 144: linha marcada com Espaco, para o operador achar onde parou.
  const [linhaMarcada, setLinhaMarcada] = useState<string | null>(null);

  const openDetail = (s: UnifiedShipment) => {
    navigate(`/entregas/${s.id}`);
  };

  // Deep-link: notificações de predição gravam /central-rastreamento?entrega=<id> ou ?coleta=<id>.
  useEffect(() => {
    const targetId = searchParams.get("entrega") ?? searchParams.get("coleta");
    if (!targetId) return;
    const target = shipments.find(
      (s) => s.id === targetId || s.numero === targetId,
    );
    if (target) {
      setSearchParams({}, { replace: true });
      navigate(`/entregas/${target.id}`);
    }
  }, [searchParams, shipments, navigate, setSearchParams]);

  // Etapa 130: a regra central decide o estado — espera vence erro, para uma
  // recarga em andamento nao trocar os envios ja carregados por tela de erro.
  // So e erro de tela quando uma das consultas nunca trouxe dados (a lista
  // sairia incompleta). Recarga que falha mantem o que ja estava na tela.
  if (
    estadoDaTela({ isLoading, isError: semDados, temItens: false }) === "erro"
  ) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar rastreamento"
          detail="Não foi possível carregar os envios. Tente novamente em instantes."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Central de Rastreamento"
        description="Hub unificado — entregas, coletas, todas as transportadoras"
        icon={Radar}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={refetch}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => analyzeDelays()}
              disabled={isPredicting}
            >
              <Brain
                className={cn("w-4 h-4 mr-2", isPredicting && "animate-pulse")}
              />
              Predição IA
            </Button>
          </div>
        }
      />

      {/* Etapas 071/091: estado do sync automático de rastreio. Sem chamada
          nenhuma registrada a tela diz "nunca rodou" — não finge que está em
          dia, que era o caso antes do cron existir. */}
      {saude.nuncaRodou ? (
        <Card className="border-warning/30 bg-warning/5">
          <CardContent className="pt-4 flex items-center gap-3 text-sm">
            <Clock className="w-4 h-4 text-warning shrink-0" />
            <span>
              A sincronização automática de rastreio ainda não rodou nenhuma
              vez. Use "Atualizar rastreio" na linha para consultar na hora.
            </span>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Clock className="w-3.5 h-3.5" />
          <span>
            Última sincronização automática: {formatDate(saude.ultimaEm)}
          </span>
          {saude.emAlerta && (
            <Badge variant="destructive" className="text-xs">
              {saude.falhasSeguidas} falhas seguidas na transportadora
            </Badge>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatsCard
          title="Total"
          value={summary.total}
          icon={Package}
          color="primary"
        />
        <StatsCard
          title="Em Trânsito"
          value={summary.emTransito}
          icon={Truck}
          color="info"
        />
        <StatsCard
          title="Atrasados"
          value={summary.atrasados}
          icon={AlertTriangle}
          color={summary.atrasados > 0 ? "destructive" : "success"}
        />
        <StatsCard
          title="Pendentes"
          value={summary.pendentes}
          icon={Clock}
          color="warning"
        />
        <StatsCard
          title="Entregues"
          value={summary.entregues}
          icon={CheckCircle2}
          color="success"
        />
      </div>

      {/* Exception Alert */}
      {/* Etapa 063/064: situação operacional por envio (parado, atrasado,
            ocorrência, extravio) com filtro e contador. */}
      {problemas > 0 && (
        <Card className="border-warning/30 bg-warning/5">
          <CardContent className="pt-4 flex items-center gap-3 flex-wrap">
            <ShieldAlert className="w-5 h-5 text-warning" />
            <span className="text-sm font-medium">
              {problemas} envio(s) com problema na trilha
            </span>
            <div className="flex flex-wrap gap-1 ml-auto">
              {(["extravio", "ocorrencia", "atrasado", "parado"] as const).map(
                (situacao) =>
                  (contagemPorSituacao[situacao] ?? 0) > 0 ? (
                    <Badge
                      key={situacao}
                      variant="outline"
                      className={cn(
                        "text-xs cursor-pointer",
                        ROTULO_SITUACAO[situacao].classe,
                      )}
                      onClick={() => gravarSituacao(situacao)}
                    >
                      {ROTULO_SITUACAO[situacao].rotulo}:{" "}
                      {contagemPorSituacao[situacao]}
                    </Badge>
                  ) : null,
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Situação:</span>
        <Button
          variant={situacaoFiltrada === "todas" ? "secondary" : "ghost"}
          size="sm"
          className="h-7 text-xs"
          onClick={() => gravarSituacao("todas")}
        >
          Todas ({shipments.length})
        </Button>
        {(
          [
            "extravio",
            "ocorrencia",
            "atrasado",
            "parado",
            "em_andamento",
            "entregue",
          ] as const
        ).map((situacao) => (
          <Button
            key={situacao}
            variant={situacaoFiltrada === situacao ? "secondary" : "ghost"}
            size="sm"
            className="h-7 text-xs"
            onClick={() => gravarSituacao(situacao)}
          >
            {ROTULO_SITUACAO[situacao].rotulo} (
            {contagemPorSituacao[situacao] ?? 0})
          </Button>
        ))}
      </div>

      {summary.atrasados > 0 && (
        <m.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-base border-destructive/30 bg-destructive/5 p-4 flex items-center gap-4"
        >
          <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-destructive" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-destructive">
              {summary.atrasados} remessa(s) atrasada(s)
            </p>
            <p className="text-sm text-muted-foreground">
              Requer atenção imediata — clique em "Atrasados" para detalhes
            </p>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setFilter("atrasados")}
          >
            Ver Atrasados
          </Button>
        </m.div>
      )}

      {/* Prediction Summary */}
      {predSummary && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4 flex items-center gap-4 flex-wrap">
            <Brain className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium">Predição IA:</span>
            <Badge variant="destructive">{predSummary.criticos} Críticos</Badge>
            <Badge className="bg-warning/10 text-warning border-warning/20">
              {predSummary.altos} Altos
            </Badge>
            <Badge variant="secondary">{predSummary.medios} Médios</Badge>
            <Badge className="bg-success/10 text-success">
              {predSummary.baixos} Baixos
            </Badge>
            <span className="text-xs text-muted-foreground ml-auto">
              {predSummary.total_analisados} analisados
            </span>
          </CardContent>
        </Card>
      )}

      {/* Search + Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="relative flex-1 max-w-md">
          <Input
            leftIcon={<Search className="h-4 w-4" />}
            placeholder="Buscar nº, NF, destino, transportadora..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {/* Etapa 166: o codigo lido vira a busca, sem trocar de rota. */}
        <ScannerButton
          size="sm"
          variant="outline"
          showLabel={false}
          className="h-10 w-10 rounded-xl"
          onScan={(result) => setSearchTerm(result.text.trim())}
        />
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as TrackingFilter)}
        >
          <TabsListSegmentada aria-label="Filtrar rastreamentos por situação">
            {FILTER_TABS.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="gap-1.5 text-xs"
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
                {tab.value === "atrasados" && summary.atrasados > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-destructive text-destructive-foreground text-xs font-bold">
                    {summary.atrasados}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsListSegmentada>
        </Tabs>
      </div>

      {/* Shipments Table */}
      <Card>
        <CardContent className="p-0">
          {(() => {
            if (isLoading)
              return (
                <div className="flex justify-center py-16">
                  <RefreshCw className="w-8 h-8 animate-spin text-primary" />
                </div>
              );
            if (pagination.paginatedData.length === 0)
              return (
                <EmptyState
                  icon={Package}
                  title="Nenhuma remessa encontrada"
                  description={
                    searchTerm
                      ? "Tente alterar os filtros"
                      : "Cadastre entregas ou coletas para rastrear"
                  }
                />
              );
            return (
              <ResponsiveTable
                ariaLabel="Remessas rastreadas"
                onRecarregar={refetch}
                data={pagination.paginatedData}
                keyExtractor={(s) => s.id}
                onRowClick={(s) => openDetail(s)}
                onSelecionar={(s) =>
                  setLinhaMarcada((atual) => (atual === s.id ? null : s.id))
                }
                selecionado={(s) => linhaMarcada === s.id}
                rowClassName={(s) =>
                  s.atrasado ? "bg-destructive/5" : undefined
                }
                columns={[
                  {
                    key: "tipo",
                    header: "Tipo",
                    priority: 1,
                    headClassName: "w-20",
                    render: (s) => (
                      <Badge variant="outline" className="text-xs">
                        {s.tipo === "entrega" ? "📦 Entrega" : "🚚 Coleta"}
                      </Badge>
                    ),
                  },
                  {
                    key: "numero",
                    header: "Número",
                    priority: 1,
                    className: "font-mono text-sm font-medium",
                    render: (s) => s.numero,
                  },
                  {
                    key: "destino",
                    header: "Destino",
                    priority: 1,
                    render: (s) => (
                      <>
                        <div
                          className="max-w-[200px] truncate text-sm"
                          title={s.destino}
                        >
                          {s.destino}
                        </div>
                        {s.cliente && (
                          <span className="text-xs text-muted-foreground">
                            {s.cliente}
                          </span>
                        )}
                      </>
                    ),
                  },
                  {
                    key: "transportadora",
                    header: "Transportadora",
                    priority: 2,
                    className: "text-sm",
                    render: (s) => s.transportadora,
                  },
                  {
                    key: "status",
                    header: "Status",
                    priority: 1,
                    headClassName: "text-center",
                    className: "text-center",
                    render: (s) => (
                      <Badge
                        variant="outline"
                        className="text-xs"
                        style={{
                          borderColor: s.statusColor,
                          color: s.statusColor,
                        }}
                      >
                        {s.statusLabel}
                      </Badge>
                    ),
                  },
                  {
                    key: "situacao",
                    header: "Situação",
                    priority: 2,
                    headClassName: "text-center",
                    className: "text-center",
                    render: (s) => {
                      const situacao = situacoes.get(s.id) ?? "em_andamento";
                      return (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs",
                            ROTULO_SITUACAO[situacao].classe,
                          )}
                        >
                          {ROTULO_SITUACAO[situacao].rotulo}
                        </Badge>
                      );
                    },
                  },
                  {
                    key: "previsao",
                    header: "Previsão",
                    priority: 2,
                    headClassName: "text-center",
                    className: "text-center text-xs text-muted-foreground",
                    render: (s) => formatDate(s.previsao),
                  },
                  {
                    key: "atraso",
                    header: "Atraso",
                    priority: 1,
                    headClassName: "text-center",
                    className: "text-center",
                    render: (s) =>
                      s.atrasado ? (
                        <Badge variant="destructive" className="text-xs">
                          {s.diasAtraso}d
                        </Badge>
                      ) : (
                        <span className="text-xs text-success">✓</span>
                      ),
                  },
                  {
                    key: "acoes",
                    header: "",
                    priority: 2,
                    headClassName: "w-24",
                    render: (s) => (
                      <div className="flex items-center gap-1">
                        {/* Etapa 090: forçar a consulta de um envio só, sem
                            esperar o ciclo do cron. Sem envio registrado na
                            transportadora não há o que consultar. */}
                        {s.envioId && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Atualizar rastreio de ${s.numero}`}
                            title="Atualizar rastreio agora"
                            disabled={envioEmAtualizacao === s.envioId}
                            onClick={(e) => {
                              e.stopPropagation();
                              atualizarAgora(s.envioId!);
                            }}
                          >
                            <RefreshCw
                              className={cn(
                                "w-3.5 h-3.5",
                                envioEmAtualizacao === s.envioId &&
                                  "animate-spin",
                              )}
                            />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label={`Abrir ${s.numero}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/entregas/${s.id}`);
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            );
          })()}
        </CardContent>
      </Card>

      {/* Pagination */}
      {!isLoading && shipments.length > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={shipments.length}
          startIndex={(pagination.currentPage - 1) * pagination.pageSize + 1}
          endIndex={Math.min(
            pagination.currentPage * pagination.pageSize,
            shipments.length,
          )}
          pageSizeOptions={[20, 50, 100]}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          onNextPage={pagination.nextPage}
          onPrevPage={pagination.prevPage}
          onFirstPage={pagination.firstPage}
          onLastPage={pagination.lastPage}
          hasNextPage={pagination.hasNextPage}
          hasPrevPage={pagination.hasPrevPage}
        />
      )}

      <TrackingAlertsPanel />
    </div>
  );
}
