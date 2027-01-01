/* eslint-disable max-lines */
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { SortIcon } from "@/components/common/SortIcon";
import { ErrorState } from "@/components/common/ErrorState";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertTriangle,
  Bell,
  Plus,
  Trash2,
  Pencil,
  DollarSign,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { useCostAlerts } from "@/hooks/logistics/useCostAlerts";
import { ConsumoLimitesPanel } from "@/components/alertas/ConsumoLimitesPanel";
import { NotificacoesCustoPanel } from "@/components/alertas/NotificacoesCustoPanel";
import { EditarAlertaCustoDialog } from "@/components/alertas/EditarAlertaCustoDialog";
import { FormularioAlertaCusto } from "@/components/alertas/FormularioAlertaCusto";
import { AlertasCustoRestrito } from "@/components/alertas/AlertasCustoRestrito";
import { FreteSobreNfPanel } from "@/components/alertas/FreteSobreNfPanel";
import { useAuth } from "@/hooks/auth/useAuth";
import { useSmartAlerts } from "@/hooks/logistics/useSmartAlerts";
import { cn } from "@/lib/utils";

import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { useFilters } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { formatCurrency } from "@/lib/formatters";
import { nomeDoAlerta } from "@/lib/textoAlertaCusto";
import {
  ALERTA_CUSTO_NOVO,
  ROTULO_TIPO_ALERTA,
  type TipoAlertaCusto,
} from "@/lib/alertaCustoValidacao";

interface Alerta {
  id: string;
  nome: string;
  tipo: TipoAlertaCusto;
  valor_limite: number;
  ativo: boolean;
  created_at: string;
}

export default function AlertasCusto() {
  // Etapa 072: nenhuma exclusao em um clique.
  const { confirm, confirmDelete } = useConfirm();
  const { isAdmin } = useAuth();
  const {
    alertas = [],
    notificacoes,
    transportadoras,
    isLoadingAlertas,
    isErrorAlertas,
    costCheckResults = [],
    costCheckError,
    checkCosts,
    createAlerta,
    deleteAlerta,
    updateAlerta,
    markAsRead,
    markAllAsRead,
  } = useCostAlerts();

  useSmartAlerts();

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [novoSujo, setNovoSujo] = useState(false);
  const guardNovo = useDirtyDialogGuard({
    isDirty: novoSujo,
    confirm,
    onConfirmClose: () => setIsAddDialogOpen(false),
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [tipoFilter, setTipoFilter] = useState("all");
  const [ativoFilter, setAtivoFilter] = useState("all");

  // `alertas_custo` não tem coluna de nome: o rótulo vem do escopo do alerta.
  const alertasList = useMemo<Alerta[]>(
    () =>
      alertas.map((a) => ({
        id: a.id,
        nome: nomeDoAlerta(a),
        tipo: a.tipo,
        valor_limite: a.limite_mensal,
        ativo: a.ativo,
        created_at: a.created_at,
      })),
    [alertas],
  );

  const { filteredData, filters, setSearch, clearFilters, hasActiveFilters } =
    useFilters(alertasList, {
      search: { fields: ["nome", "tipo"] as (keyof Alerta)[] },
    });

  // Apply additional filters
  const fullyFilteredData = filteredData.filter((alerta) => {
    if (tipoFilter !== "all" && alerta.tipo !== tipoFilter) return false;
    if (ativoFilter === "sim" && !alerta.ativo) return false;
    if (ativoFilter === "nao" && alerta.ativo) return false;
    return true;
  });

  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    fullyFilteredData,
    { defaultKey: "created_at", defaultDirection: "desc" },
  );
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 10 });
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  const handleVerificar = async () => {
    setVerificando(true);
    const resultados = await checkCosts();
    setVerificando(false);
    if (!resultados) return;
    const emAlerta = resultados.filter((r) => r.status !== "ok").length;
    if (resultados.length === 0) {
      toast.info("Nenhum alerta ativo para verificar");
    } else if (emAlerta === 0) {
      toast.success(
        "Verificação concluída: todos os gastos dentro do esperado",
      );
    } else {
      const resumo =
        emAlerta === 1
          ? "1 limite pede atenção"
          : `${emAlerta} limites pedem atenção`;
      toast.warning(`Verificação concluída: ${resumo}`);
    }
  };

  const bulkDelete = async (ids: string[]) => {
    for (const id of ids) {
      await deleteAlerta.mutateAsync(id);
    }
    clearSelection();
  };

  const bulkToggle = async (ids: string[], ativo: boolean) => {
    for (const id of ids) {
      await updateAlerta.mutateAsync({ id, ativo });
    }
    clearSelection();
  };

  const alertaEditando = alertas.find((x) => x.id === editandoId) ?? null;

  const stats = {
    total: alertasList.length,
    ativos: alertasList.filter((a) => a.ativo).length,
    notificacoes: notificacoes?.length || 0,
  };

  // RLS: so admin le alertas_custo. Leitura vazia sem erro para outro papel =
  // sem permissao (nao "nenhum alerta").
  if (!isAdmin && !isLoadingAlertas && !isErrorAlertas && stats.total === 0) {
    return <AlertasCustoRestrito />;
  }

  const apenasAdmin = isAdmin ? undefined : "Somente administradores";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alertas de Custo"
        description="Configure alertas para monitorar custos de frete"
        icon={AlertTriangle}
        iconClassName="bg-destructive/10 border-destructive/20 shadow-destructive/5 [&_svg]:text-destructive"
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleVerificar}
              disabled={!isAdmin || verificando}
              title={apenasAdmin}
            >
              <RefreshCw
                className={cn("w-4 h-4 mr-2", verificando && "animate-spin")}
              />
              Verificar
            </Button>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button disabled={!isAdmin} title={apenasAdmin}>
                  <Plus className="w-4 h-4 mr-2" />
                  Novo Alerta
                </Button>
              </DialogTrigger>
              <DialogContent {...guardNovo}>
                <DialogHeader>
                  <DialogTitle>Novo Alerta</DialogTitle>
                </DialogHeader>
                <FormularioAlertaCusto
                  inicial={ALERTA_CUSTO_NOVO}
                  transportadoras={(transportadoras ?? []).flatMap((t) =>
                    t.id != null
                      ? [{ id: t.id, nome_fantasia: t.nome_fantasia ?? null }]
                      : [],
                  )}
                  salvando={createAlerta.isPending}
                  rotuloSalvar="Criar"
                  onSalvar={(dados) =>
                    createAlerta.mutate(
                      { ...dados, created_by: null },
                      { onSuccess: () => setIsAddDialogOpen(false) },
                    )
                  }
                  onFechar={() => setIsAddDialogOpen(false)}
                  onDirtyChange={setNovoSujo}
                />
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <div className="grid grid-cols-3 gap-4">
        <div className="stat-card text-center">
          <AlertTriangle className="w-5 h-5 text-destructive mx-auto mb-2" />
          <p className="text-2xl font-bold">{stats.total}</p>
          <p className="text-xs text-muted-foreground">Total Alertas</p>
        </div>
        <div className="stat-card text-center">
          <CheckCircle2 className="w-5 h-5 text-success mx-auto mb-2" />
          <p className="text-2xl font-bold">{stats.ativos}</p>
          <p className="text-xs text-muted-foreground">Ativos</p>
        </div>
        <div className="stat-card text-center">
          <Bell className="w-5 h-5 text-warning mx-auto mb-2" />
          <p className="text-2xl font-bold">{stats.notificacoes}</p>
          <p className="text-xs text-muted-foreground">Notificações</p>
        </div>
      </div>

      {isAdmin && (
        <ConsumoLimitesPanel
          alertas={alertas}
          resultados={costCheckResults}
          erro={costCheckError}
          onTentarNovamente={checkCosts}
        />
      )}

      <NotificacoesCustoPanel
        notificacoes={notificacoes}
        onMarcarLida={(id) => markAsRead.mutate(id)}
        onMarcarTodas={() => markAllAsRead.mutate()}
        marcando={markAsRead.isPending || markAllAsRead.isPending}
      />

      <FreteSobreNfPanel />

      <FilterBar
        search={filters.search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar alertas..."
        status={tipoFilter}
        onStatusChange={setTipoFilter}
        statusOptions={Object.entries(ROTULO_TIPO_ALERTA).map(
          ([value, label]) => ({ value, label }),
        )}
        statusLabel="Tipo"
        extraFilters={[
          {
            key: "ativo",
            value: ativoFilter,
            onChange: setAtivoFilter,
            options: [
              { value: "sim", label: "Ativos" },
              { value: "nao", label: "Inativos" },
            ],
            label: "Status",
          },
        ]}
        hasActiveFilters={
          hasActiveFilters || tipoFilter !== "all" || ativoFilter !== "all"
        }
        onClearFilters={() => {
          clearFilters();
          setTipoFilter("all");
          setAtivoFilter("all");
        }}
        totalFiltered={sortedData.length}
        totalOriginal={alertasList.length}
      />

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("valor_limite")}
          className="gap-1"
        >
          Valor <SortIcon dir={getSortDirection("valor_limite")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("created_at")}
          className="gap-1"
        >
          Data <SortIcon dir={getSortDirection("created_at")} />
        </Button>
      </div>

      {selectedIds.length > 0 && (
        <BulkActions
          selectedIds={selectedIds}
          totalCount={pagination.paginatedData.length}
          onClearSelection={clearSelection}
          onSelectAll={selectAll}
          actions={[
            {
              id: "ativar",
              label: "Ativar",
              icon: CheckCircle2,
              onClick: (ids) => bulkToggle(ids, true),
            },
            {
              id: "desativar",
              label: "Desativar",
              icon: XCircle,
              onClick: (ids) => bulkToggle(ids, false),
            },
            {
              id: "delete",
              label: "Excluir",
              icon: Trash2,
              variant: "destructive",
              onClick: bulkDelete,
            },
          ]}
        />
      )}

      {isErrorAlertas && (
        <div className="flex justify-center py-12">
          <ErrorState
            title="Erro ao carregar alertas de custo"
            detail="Não foi possível carregar os alertas. Tente novamente em instantes."
            onRetry={() => window.location.reload()}
          />
        </div>
      )}

      {isLoadingAlertas && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {!isLoadingAlertas && (
        <div className="space-y-3">
          {pagination.paginatedData.map((a, i) => (
            <div
              key={a.id}
              className={cn(
                "card-interactive",
                isSelected(a.id) && "ring-2 ring-primary",
              )}
              style={{ animationDelay: `${i * 30}ms` }}
            >
              <div className="flex items-center gap-3">
                <Checkbox
                  checked={isSelected(a.id)}
                  onCheckedChange={() => toggle(a.id)}
                  disabled={!isAdmin}
                />
                <div
                  className={cn(
                    "p-2 rounded-lg",
                    a.ativo ? "bg-success/15" : "bg-muted",
                  )}
                >
                  <DollarSign
                    className={cn(
                      "w-5 h-5",
                      a.ativo ? "text-success" : "text-muted-foreground",
                    )}
                  />
                </div>
                <div className="flex-1">
                  <p className="font-semibold">{a.nome}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="outline">
                      {ROTULO_TIPO_ALERTA[a.tipo]}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-lg">
                    {formatCurrency(a.valor_limite)}
                  </p>
                  <Badge variant={a.ativo ? "default" : "secondary"}>
                    {a.ativo ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
                <Switch
                  checked={a.ativo}
                  disabled={!isAdmin}
                  onCheckedChange={(v) =>
                    updateAlerta.mutate({ id: a.id, ativo: v })
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${a.nome}`}
                  disabled={!isAdmin}
                  onClick={() => setEditandoId(a.id)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Excluir ${a.nome}`}
                  disabled={!isAdmin || deleteAlerta.isPending}
                  onClick={() =>
                    confirmDelete(a.nome, () => deleteAlerta.mutate(a.id))
                  }
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoadingAlertas && sortedData.length === 0 && (
        <div className="flex flex-col items-center py-12">
          <AlertTriangle className="w-12 h-12 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">Nenhum alerta configurado</p>
        </div>
      )}

      {!isLoadingAlertas && sortedData.length > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={sortedData.length}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          hasNextPage={pagination.hasNextPage}
          hasPrevPage={pagination.hasPrevPage}
          pageSizeOptions={pagination.pageSizeOptions}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          onNextPage={pagination.nextPage}
          onPrevPage={pagination.prevPage}
          onFirstPage={pagination.firstPage}
          onLastPage={pagination.lastPage}
        />
      )}

      <EditarAlertaCustoDialog
        alerta={alertaEditando}
        transportadoras={(transportadoras ?? []).flatMap((t) =>
          t.id != null
            ? [{ id: t.id, nome_fantasia: t.nome_fantasia ?? null }]
            : [],
        )}
        onOpenChange={(aberto) => {
          if (!aberto) setEditandoId(null);
        }}
      />
    </div>
  );
}
