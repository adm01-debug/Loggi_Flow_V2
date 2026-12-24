import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import {
  Tag,
  Printer,
  Eye,
  XCircle,
  Search,
  Loader2,
  RefreshCw,
  FileText,
  CheckCircle,
} from "lucide-react";
import {
  ResponsiveTable,
} from "@/components/common/ResponsiveTable";


import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/ui/skeletons";
import { MEEtiquetasDialogs } from "./MEEtiquetasDialogs";
import { colunasDasEtiquetas } from "./meeEtiquetasColunas";
import { MEErrorState } from "./MEErrorState";
import { DataExporter } from "@/components/common/DataExporter";
import { usePagination } from "@/hooks/common/usePagination";
import { Pagination } from "@/components/common/Pagination";
import type { MEOrder } from "./types";

const STATUS_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "released", label: "Liberada" },
  { value: "posted", label: "Postada" },
  { value: "delivered", label: "Entregue" },
  { value: "canceled", label: "Cancelada" },
];

export function MEEtiquetasPanel() {
  const {
    listarEtiquetas,
    gerarEtiquetas,
    imprimirEtiquetas,
    preVisualizarEtiquetas,
    verificarCancelamento,
    cancelarEtiquetas,
    pesquisarEtiqueta,
    infoEtiqueta,
    imprimirEtiquetasArquivo,
  } = useMelhorEnvio();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchResults, setSearchResults] = useState<MEOrder[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [labelDetail, setLabelDetail] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [cancellableInfo, setCancellableInfo] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const rawData = listarEtiquetas.data;
  const rawDataObj = rawData as Record<string, unknown> | undefined;
  let orders: MEOrder[] = [];
  if (Array.isArray(rawDataObj?.data)) orders = rawDataObj!.data as MEOrder[];
  else if (Array.isArray(rawData)) orders = rawData as MEOrder[];

  const baseOrders = searchResults.length > 0 ? searchResults : orders;
  const filteredOrders =
    statusFilter === "all"
      ? baseOrders
      : baseOrders.filter((o) => o.status === statusFilter);

  const pagination = usePagination(filteredOrders, { initialPageSize: 10 });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    pesquisarEtiqueta.mutate(
      { q: searchQuery },
      {
        onSuccess: (data) => {
          const d = data as Record<string, unknown>;
          setSearchResults(Array.isArray(d?.data) ? (d.data as MEOrder[]) : []);
        },
      },
    );
  };

  const handleGenerate = () => {
    if (selectedIds.length === 0) return;
    gerarEtiquetas.mutate(selectedIds);
  };

  const handlePrint = () => {
    if (selectedIds.length === 0) return;
    imprimirEtiquetas.mutate(
      { orders: selectedIds },
      {
        onSuccess: (data) => {
          const d = data as Record<string, unknown>;
          if (d?.url)
            window.open(d.url as string, "_blank", "noopener,noreferrer");
        },
      },
    );
  };

  const handlePrintFile = (id: string) => {
    imprimirEtiquetasArquivo.mutate(id, {
      onSuccess: (data) => {
        const d = data as Record<string, unknown>;
        if (d?.url)
          window.open(d.url as string, "_blank", "noopener,noreferrer");
      },
    });
  };

  const handlePreview = () => {
    if (selectedIds.length === 0) return;
    preVisualizarEtiquetas.mutate(selectedIds, {
      onSuccess: (data) => {
        const d = data as Record<string, unknown>;
        if (d?.url) setPreviewUrl(d.url as string);
      },
    });
  };

  const handleCheckCancellable = () => {
    if (selectedIds.length === 0) return;
    verificarCancelamento.mutate(selectedIds, {
      onSuccess: (data) => setCancellableInfo(data as Record<string, unknown>),
    });
  };

  const handleCancel = () => {
    if (selectedIds.length === 0) return;
    cancelarEtiquetas.mutate({ orders: selectedIds });
    setCancellableInfo(null);
    setShowCancelConfirm(false);
  };

  const handleViewDetail = (id: string) => {
    infoEtiqueta.mutate(id, {
      onSuccess: (data) => setLabelDetail(data as Record<string, unknown>),
    });
  };

  const statusColor = (
    status: string,
  ): "default" | "secondary" | "outline" | "destructive" => {
    switch (status) {
      case "released":
        return "default";
      case "posted":
        return "secondary";
      case "delivered":
        return "outline";
      case "canceled":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const exportData = filteredOrders.map((o) => ({
    id: o.id,
    service: o.service || "-",
    destino: o.to?.postal_code || "-",
    status: o.status || "-",
    preco: o.price || "-",
    rastreio: o.tracking || "-",
  }));

  let stateElement: React.ReactNode = null;
  if (listarEtiquetas.isLoading) {
    stateElement = <TableSkeleton rows={5} columns={8} />;
  } else if (listarEtiquetas.isError) {
    stateElement = (
      <MEErrorState
        message="Erro ao carregar etiquetas."
        onRetry={() => listarEtiquetas.refetch()}
      />
    );
  } else if (filteredOrders.length === 0) {
    stateElement = (
      <EmptyState
        variant="inbox"
        title="Nenhuma etiqueta encontrada"
        description={
          statusFilter !== "all"
            ? "Nenhuma etiqueta com este status. Tente outro filtro."
            : "Compre fretes no carrinho para gerar etiquetas."
        }
        size="sm"
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-primary" />
            Etiquetas de Envio
          </CardTitle>
          <div className="flex gap-2 flex-wrap items-center">
            <div className="flex gap-1">
              <Input
                placeholder="Buscar etiqueta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-48"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleSearch}
                disabled={pesquisarEtiqueta.isPending}
              >
                aria-label="Pesquisar etiqueta"
                <Search className="w-4 h-4" />
              </Button>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DataExporter data={exportData} filename="etiquetas-melhor-envio" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => listarEtiquetas.refetch()}
            >
              <RefreshCw className="w-4 h-4 mr-1" /> Atualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {selectedIds.length > 0 && (
            <div className="flex gap-2 mb-4 flex-wrap">
              {" "}
              <Button
                size="sm"
                onClick={handleGenerate}
                disabled={gerarEtiquetas.isPending}
              >
                {gerarEtiquetas.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4 mr-1" />
                )}
                Gerar ({selectedIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handlePrint}
                disabled={imprimirEtiquetas.isPending}
              >
                {imprimirEtiquetas.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4 mr-1" />
                )}
                Imprimir
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handlePreview}
                disabled={preVisualizarEtiquetas.isPending}
              >
                {preVisualizarEtiquetas.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Eye className="w-4 h-4 mr-1" />
                )}
                Pré-visualizar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCheckCancellable}
                disabled={verificarCancelamento.isPending}
              >
                {verificarCancelamento.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-1" />
                )}
                Verificar Cancelamento
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setShowCancelConfirm(true)}
                disabled={cancelarEtiquetas.isPending}
              >
                {cancelarEtiquetas.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <XCircle className="w-4 h-4 mr-1" />
                )}
                Cancelar
              </Button>
            </div>
          )}

          {stateElement ?? (
            <>
              {filteredOrders.length > 0 && (
                <div className="flex items-center gap-2 mb-2">
                  <Checkbox
                    id="selecionar-todas-etiquetas"
                    checked={
                      selectedIds.length === filteredOrders.length &&
                      filteredOrders.length > 0
                    }
                    onCheckedChange={() =>
                      setSelectedIds(
                        selectedIds.length === filteredOrders.length
                          ? []
                          : filteredOrders.map((o) => o.id),
                      )
                    }
                  />
                  <label
                    htmlFor="selecionar-todas-etiquetas"
                    className="text-sm text-muted-foreground cursor-pointer"
                  >
                    Selecionar todas as etiquetas desta página
                  </label>
                </div>
              )}
              <ResponsiveTable
                data={pagination.paginatedData}
                onSelecionar={(o) => toggleSelect(o.id)}
                selecionado={(o) => selectedIds.includes(o.id)}
                keyExtractor={(o) => o.id}
                ariaLabel="Etiquetas do Melhor Envio"
                columns={colunasDasEtiquetas({
                  selecionado: (id) => selectedIds.includes(id),
                  aoAlternarSelecao: toggleSelect,
                  verDetalhe: handleViewDetail,
                  imprimirArquivo: handlePrintFile,
                  verDetalhePendente: infoEtiqueta.isPending,
                  imprimirPendente: imprimirEtiquetasArquivo.isPending,
                })}
              />
              <Pagination
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                totalItems={pagination.totalItems}
                pageSize={pagination.pageSize}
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
            </>
          )}
        </CardContent>
      </Card>

      <MEEtiquetasDialogs
        previewUrl={previewUrl}
        aoFecharPreview={() => setPreviewUrl(null)}
        cancelarAberto={showCancelConfirm}
        aoMudarCancelar={setShowCancelConfirm}
        quantidadeSelecionada={selectedIds.length}
        aoConfirmarCancelamento={handleCancel}
        detalhe={labelDetail}
        aoFecharDetalhe={() => setLabelDetail(null)}
        verificacao={cancellableInfo}
        aoFecharVerificacao={() => setCancellableInfo(null)}
      />
    </div>
  );
}
