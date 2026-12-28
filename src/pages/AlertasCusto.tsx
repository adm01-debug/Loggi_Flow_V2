/* eslint-disable max-lines */
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { SortIcon } from "@/components/common/SortIcon";
import { ErrorState } from "@/components/common/ErrorState";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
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
  MapPin,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { useCostAlerts } from "@/hooks/logistics/useCostAlerts";
import { ConsumoLimitesPanel } from "@/components/alertas/ConsumoLimitesPanel";
import { NotificacoesCustoPanel } from "@/components/alertas/NotificacoesCustoPanel";
import { EditarAlertaCustoDialog } from "@/components/alertas/EditarAlertaCustoDialog";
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
import { useFilters } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { formatCurrency } from "@/lib/formatters";

const ESTADOS_BRASIL = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

interface Alerta {
  id: string;
  nome: string;
  tipo: string;
  valor_limite: number;
  estado_origem?: string;
  estado_destino?: string;
  ativo: boolean;
  created_at: string;
}

export default function AlertasCusto() {
  // Etapa 072: nenhuma exclusao em um clique.
  const { confirmDelete } = useConfirm();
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
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [tipoFilter, setTipoFilter] = useState("all");
  const [ativoFilter, setAtivoFilter] = useState("all");
  const [newAlertForm, setNewAlertForm] = useState({
    nome: "",
    tipo: "valor_maximo",
    valor_limite: 0,
    estado_origem: "",
    estado_destino: "",
    ativo: true,
  });

  interface AlertaRaw {
    id: string;
    nome?: string;
    name?: string;
    tipo?: string;
    type?: string;
    valor_limite?: number;
    limite_mensal?: number;
    threshold?: number;
    estado_origem?: string;
    estado_destino?: string;
    ativo?: boolean;
    created_at: string;
  }

  const alertasList = useMemo(
    () =>
      ((alertas as AlertaRaw[]) || []).map((a: AlertaRaw) => ({
        id: a.id,
        nome: a.nome || a.name || "Alerta",
        tipo: a.tipo || a.type || "valor_maximo",
        valor_limite: a.valor_limite || a.limite_mensal || a.threshold || 0,
        estado_origem: a.estado_origem,
        estado_destino: a.estado_destino,
        ativo: a.ativo ?? true,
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

  const handleCreateAlert = async () => {
    // Map form tipo to API tipo
    const tipoMap: Record<string, "transportadora" | "rota" | "global"> = {
      valor_maximo: "global",
      valor_minimo: "global",
      variacao: "global",
    };
    await createAlerta.mutateAsync({
      tipo: tipoMap[newAlertForm.tipo] || "global",
      limite_mensal: newAlertForm.valor_limite,
      estado_destino: newAlertForm.estado_destino || null,
      ativo: newAlertForm.ativo,
      notificar_percentual: 80,
      transportadora_id: null,
      limite_por_entrega: null,
      created_by: null,
    });
    setIsAddDialogOpen(false);
    setNewAlertForm({
      nome: "",
      tipo: "valor_maximo",
      valor_limite: 0,
      estado_origem: "",
      estado_destino: "",
      ativo: true,
    });
  };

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
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Novo Alerta</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="alertas-custo-nome">Nome</Label>
                    <Input
                      id="alertas-custo-nome"
                      value={newAlertForm.nome}
                      onChange={(e) =>
                        setNewAlertForm({
                          ...newAlertForm,
                          nome: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="alertas-custo-tipo">Tipo</Label>
                    <Select
                      value={newAlertForm.tipo}
                      onValueChange={(v) =>
                        setNewAlertForm({ ...newAlertForm, tipo: v })
                      }
                    >
                      <SelectTrigger id="alertas-custo-tipo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="valor_maximo">
                          Valor Máximo
                        </SelectItem>
                        <SelectItem value="valor_minimo">
                          Valor Mínimo
                        </SelectItem>
                        <SelectItem value="variacao">Variação %</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="alertas-custo-valor-limite">
                      Valor Limite
                    </Label>
                    <Input
                      id="alertas-custo-valor-limite"
                      type="number"
                      value={newAlertForm.valor_limite}
                      onChange={(e) =>
                        setNewAlertForm({
                          ...newAlertForm,
                          valor_limite: Number(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="alertas-custo-origem">Origem</Label>
                      <Select
                        value={newAlertForm.estado_origem}
                        onValueChange={(v) =>
                          setNewAlertForm({
                            ...newAlertForm,
                            estado_origem: v,
                          })
                        }
                      >
                        <SelectTrigger id="alertas-custo-origem">
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                          {ESTADOS_BRASIL.map((uf) => (
                            <SelectItem key={uf} value={uf}>
                              {uf}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="alertas-custo-destino">Destino</Label>
                      <Select
                        value={newAlertForm.estado_destino}
                        onValueChange={(v) =>
                          setNewAlertForm({
                            ...newAlertForm,
                            estado_destino: v,
                          })
                        }
                      >
                        <SelectTrigger id="alertas-custo-destino">
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                          {ESTADOS_BRASIL.map((uf) => (
                            <SelectItem key={uf} value={uf}>
                              {uf}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setIsAddDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateAlert}>Criar</Button>
                </DialogFooter>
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
        statusOptions={[
          { value: "valor_maximo", label: "Valor Máximo" },
          { value: "valor_minimo", label: "Valor Mínimo" },
          { value: "variacao", label: "Variação %" },
        ]}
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
                    <Badge variant="outline">{a.tipo}</Badge>
                    {a.estado_origem && (
                      <span>
                        <MapPin className="w-3 h-3 inline" /> {a.estado_origem}{" "}
                        → {a.estado_destino || "Todos"}
                      </span>
                    )}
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
                  aria-label={`Excluir ${a.nome || "alerta"}`}
                  disabled={!isAdmin || deleteAlerta.isPending}
                  onClick={() =>
                    confirmDelete(a.nome || "este alerta", () =>
                      deleteAlerta.mutate(a.id),
                    )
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
        transportadoras={transportadoras}
        onOpenChange={(aberto) => {
          if (!aberto) setEditandoId(null);
        }}
      />
    </div>
  );
}
