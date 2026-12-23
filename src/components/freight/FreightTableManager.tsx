/* eslint-disable max-lines */
import { useState, useMemo, useCallback, useRef } from "react";
import { SortIcon } from "@/components/common/SortIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Plus,
  Trash2,
  Pencil,
  MapPin,
  Loader2,
  Download,
  Upload,
} from "lucide-react";
import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { usePagination } from "@/hooks/common/usePagination";
import { useFilters, FilterConfig } from "@/hooks/common/useFilters";
import { useSorting } from "@/hooks/common/useSorting";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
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

interface TabelaFreteLocal {
  id: string;
  transportadora_id: string;
  transportadora_nome?: string;
  estado_destino: string;
  peso_min: number;
  peso_max: number;
  valor_kg: number;
  prazo_dias: number;
  taxa_fixa?: number;
}

interface FreightTableManagerProps {
  tabelasList: TabelaFreteLocal[];
  transportadoras: Array<{ id: string; nome_fantasia: string }>;
  isLoading: boolean;
  onAdd: (data: {
    transportadora_id: string;
    estado_destino: string;
    regiao_destino: string;
    peso_min_kg: number;
    peso_max_kg: number;
    preco_por_kg: number;
    prazo_dias: number;
    taxa_fixa: number;
    ativo: boolean;
  }) => void;
  onDelete: (id: string) => void;
  onEdit?: (data: {
    id: string;
    transportadora_id: string;
    estado_destino: string;
    regiao_destino: string;
    peso_min_kg: number;
    peso_max_kg: number;
    preco_por_kg: number;
    prazo_dias: number;
    taxa_fixa: number;
  }) => void;
}

const filterConfig: FilterConfig<TabelaFreteLocal> = {
  search: {
    fields: ["transportadora_nome", "estado_destino"],
    placeholder: "Buscar tabelas...",
  },
};

export function FreightTableManager({
  tabelasList,
  transportadoras,
  isLoading,
  onAdd,
  onDelete,
  onEdit,
}: FreightTableManagerProps) {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TabelaFreteLocal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[] | null>(null);
  const [estadoFilter, setEstadoFilter] = useState("all");
  const [newForm, setNewForm] = useState({
    transportadora_id: "",
    estado_destino: "",
    peso_min: 0,
    peso_max: 100,
    valor_kg: 0,
    prazo_dias: 5,
    taxa_fixa: 0,
  });

  const estadoFiltered = useMemo(() => {
    if (estadoFilter === "all") return tabelasList;
    return tabelasList.filter((t) => t.estado_destino === estadoFilter);
  }, [tabelasList, estadoFilter]);

  const {
    filteredData,
    filters,
    setSearch,
    clearFilters,
    hasActiveFilters,
    totalFiltered,
    totalOriginal,
  } = useFilters(estadoFiltered, filterConfig);
  const { sortedData, toggleSort, getSortDirection } = useSorting(
    filteredData,
    { defaultKey: "valor_kg", defaultDirection: "asc" },
  );
  const pagination = usePagination(sortedData, { initialPageSize: 10 });
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  const limparFormulario = useCallback(() => {
    setNewForm({
      transportadora_id: "",
      estado_destino: "",
      peso_min: 0,
      peso_max: 100,
      valor_kg: 0,
      prazo_dias: 5,
      taxa_fixa: 0,
    });
  }, []);

  // Editar reusa o formulario de cadastro: os campos graváveis são os mesmos.
  const abrirEdicao = useCallback((t: TabelaFreteLocal) => {
    setEditTarget(t);
    setNewForm({
      transportadora_id: t.transportadora_id,
      estado_destino: t.estado_destino,
      peso_min: t.peso_min,
      peso_max: t.peso_max,
      valor_kg: t.valor_kg,
      prazo_dias: t.prazo_dias,
      taxa_fixa: t.taxa_fixa ?? 0,
    });
    setIsAddDialogOpen(true);
  }, []);

  const handleSalvarEdicao = useCallback(() => {
    if (!editTarget || !onEdit) return;
    onEdit({
      id: editTarget.id,
      transportadora_id: newForm.transportadora_id,
      estado_destino: newForm.estado_destino,
      regiao_destino: newForm.estado_destino,
      peso_min_kg: newForm.peso_min,
      peso_max_kg: newForm.peso_max,
      preco_por_kg: newForm.valor_kg,
      prazo_dias: newForm.prazo_dias,
      taxa_fixa: newForm.taxa_fixa,
    });
    setIsAddDialogOpen(false);
    setEditTarget(null);
    limparFormulario();
  }, [editTarget, newForm, onEdit, limparFormulario]);

  const handleAdd = useCallback(() => {
    onAdd({
      transportadora_id: newForm.transportadora_id,
      estado_destino: newForm.estado_destino,
      regiao_destino: newForm.estado_destino,
      peso_min_kg: newForm.peso_min,
      peso_max_kg: newForm.peso_max,
      preco_por_kg: newForm.valor_kg,
      prazo_dias: newForm.prazo_dias,
      taxa_fixa: newForm.taxa_fixa,
      ativo: true,
    });
    setIsAddDialogOpen(false);
    limparFormulario();
  }, [newForm, onAdd, limparFormulario]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  // O CSV traz o nome da transportadora, mas a tabela grava o id: sem este
  // indice a importacao gravava o nome no campo de id.
  const idPorNome = useMemo(() => {
    const mapa = new Map<string, string>();
    transportadoras.forEach((t) =>
      mapa.set(t.nome_fantasia.trim().toLowerCase(), t.id),
    );
    return mapa;
  }, [transportadoras]);

  const handleImportCSV = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = String(e.target?.result ?? "");
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) {
          toast.error("Arquivo CSV vazio.");
          return;
        }
        const rows = lines.slice(1); // skip header
        let imported = 0;
        let skipped = 0;
        for (const line of rows) {
          const cols = line.split(",").map((c) => c.trim());
          const [
            transportadora_nome,
            estado_destino,
            pesoMin,
            pesoMax,
            valorKg,
            prazo,
            taxaFixa,
          ] = cols;
          const transportadora_id = idPorNome.get(
            (transportadora_nome ?? "").trim().toLowerCase(),
          );
          const pMin = Number(pesoMin);
          const pMax = Number(pesoMax);
          const vKg = Number(valorKg);
          const prazoDias = Number(prazo);
          // 7a coluna, opcional: planilha antiga (6 colunas) continua valendo e
          // entra com taxa fixa zero; valor presente e invalido reprova a linha,
          // porque taxa errada entra silenciosa no valor cotado.
          const taxaInformada = (taxaFixa ?? "").trim();
          const tFixa = taxaInformada === "" ? 0 : Number(taxaInformada);
          if (
            !transportadora_id ||
            !estado_destino ||
            Number.isNaN(pMin) ||
            Number.isNaN(pMax) ||
            Number.isNaN(vKg) ||
            Number.isNaN(prazoDias) ||
            Number.isNaN(tFixa) ||
            tFixa < 0
          ) {
            skipped += 1;
            continue;
          }
          onAdd({
            transportadora_id,
            estado_destino,
            regiao_destino: estado_destino,
            peso_min_kg: pMin,
            peso_max_kg: pMax,
            preco_por_kg: vKg,
            prazo_dias: prazoDias,
            taxa_fixa: tFixa,
            ativo: true,
          });
          imported += 1;
        }
        const skippedNote = skipped > 0 ? ` (${skipped} ignorados)` : "";
        toast.success(`Importados ${imported} registros${skippedNote}.`);
        setIsImporting(false);
      };
      reader.onerror = () => {
        setIsImporting(false);
        toast.error("Falha ao ler o arquivo CSV.");
      };
      setIsImporting(true);
      reader.readAsText(file);
    },
    [onAdd, idPorNome],
  );

  const handleClearFilters = useCallback(() => {
    clearFilters();
    setEstadoFilter("all");
  }, [clearFilters]);

  const confirmBulkDelete = useCallback(() => {
    if (bulkDeleteIds) {
      bulkDeleteIds.forEach((id) => onDelete(id));
      clearSelection();
      setBulkDeleteIds(null);
    }
  }, [bulkDeleteIds, onDelete, clearSelection]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const csv = [
                [
                  "ID",
                  "Transportadora",
                  "Estado",
                  "Peso Min",
                  "Peso Max",
                  "Valor/kg",
                  "Prazo",
                ],
                ...sortedData.map((t) => [
                  t.id,
                  t.transportadora_nome,
                  t.estado_destino,
                  t.peso_min,
                  t.peso_max,
                  t.valor_kg,
                  t.prazo_dias,
                ]),
              ]
                .map((row) => row.join(","))
                .join("\n");
              const blob = new Blob([csv], { type: "text/csv" });
              const url = window.URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "tabelas-frete.csv";
              a.click();
            }}
          >
            <Download className="w-4 h-4 mr-2" /> Exportar CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
          >
            {isImporting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Upload className="w-4 h-4 mr-2" />
            )}{" "}
            Importar CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportCSV(file);
              e.target.value = "";
            }}
          />
        </div>
        <Dialog
          open={isAddDialogOpen}
          onOpenChange={(aberto) => {
            setIsAddDialogOpen(aberto);
            if (!aberto && editTarget) {
              setEditTarget(null);
              limparFormulario();
            }
          }}
        >
          <DialogTrigger asChild>
            <Button onClick={() => setEditTarget(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nova Tabela
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editTarget ? "Editar Tabela de Frete" : "Nova Tabela de Frete"}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="tabela-transportadora">Transportadora</Label>
                <Select
                  value={newForm.transportadora_id}
                  onValueChange={(v) =>
                    setNewForm({ ...newForm, transportadora_id: v })
                  }
                >
                  <SelectTrigger id="tabela-transportadora">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {transportadoras.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.nome_fantasia}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tabela-estado">Estado Destino</Label>
                <Select
                  value={newForm.estado_destino}
                  onValueChange={(v) =>
                    setNewForm({ ...newForm, estado_destino: v })
                  }
                >
                  <SelectTrigger id="tabela-estado">
                    <SelectValue />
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="tabela-peso-min">Peso Mín (kg)</Label>
                  <Input
                    id="tabela-peso-min"
                    type="number"
                    value={newForm.peso_min}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        peso_min: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="tabela-peso-max">Peso Máx (kg)</Label>
                  <Input
                    id="tabela-peso-max"
                    type="number"
                    value={newForm.peso_max}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        peso_max: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="tabela-valor-kg">Valor/kg (R$)</Label>
                  <Input
                    id="tabela-valor-kg"
                    type="number"
                    step="0.01"
                    value={newForm.valor_kg}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        valor_kg: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="tabela-prazo">Prazo (dias)</Label>
                  <Input
                    id="tabela-prazo"
                    type="number"
                    value={newForm.prazo_dias}
                    onChange={(e) =>
                      setNewForm({
                        ...newForm,
                        prazo_dias: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="taxa-fixa-tabela-frete">Taxa fixa (R$)</Label>
                <Input
                  id="taxa-fixa-tabela-frete"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newForm.taxa_fixa}
                  onChange={(e) =>
                    setNewForm({
                      ...newForm,
                      taxa_fixa: Number(e.target.value),
                    })
                  }
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Somada ao valor por kg na cotação. Deixe zero se a
                  transportadora não cobra taxa.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAddDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                onClick={editTarget ? handleSalvarEdicao : handleAdd}
                disabled={!newForm.transportadora_id || !newForm.estado_destino}
              >
                {editTarget ? "Salvar" : "Criar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <FilterBar
        search={filters.search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar tabelas..."
        extraFilters={[
          {
            key: "estado_destino",
            label: "Estado",
            value: estadoFilter,
            options: ESTADOS_BRASIL.map((uf) => ({ value: uf, label: uf })),
            onChange: setEstadoFilter,
          },
        ]}
        onClearFilters={handleClearFilters}
        hasActiveFilters={hasActiveFilters || estadoFilter !== "all"}
        totalFiltered={totalFiltered}
        totalOriginal={totalOriginal}
      />

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("valor_kg")}
          className="gap-1"
        >
          Valor <SortIcon dir={getSortDirection("valor_kg")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("prazo_dias")}
          className="gap-1"
        >
          Prazo <SortIcon dir={getSortDirection("prazo_dias")} />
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
              id: "delete",
              label: "Excluir",
              icon: Trash2,
              variant: "destructive",
              onClick: (ids) => setBulkDeleteIds(ids),
            },
          ]}
        />
      )}

      {(() => {
        if (isLoading)
          return (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          );
        if (sortedData.length === 0)
          return (
            <EmptyState
              icon={MapPin}
              title="Nenhuma tabela cadastrada"
              description="Adicione tabelas de frete para começar a cotar"
            />
          );
        return (
          <div className="space-y-2">
            {pagination.paginatedData.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "card-interactive flex items-center gap-3",
                  isSelected(t.id) && "ring-2 ring-primary",
                )}
              >
                <Checkbox
                  checked={isSelected(t.id)}
                  onCheckedChange={() => toggle(t.id)}
                />
                <div className="flex-1">
                  <p className="font-semibold">{t.transportadora_nome}</p>
                  <p className="text-sm text-muted-foreground">
                    <MapPin className="w-3 h-3 inline" /> {t.estado_destino} |{" "}
                    {t.peso_min}-{t.peso_max}kg
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{formatCurrency(t.valor_kg)}/kg</p>
                  <p className="text-sm text-muted-foreground">
                    {t.prazo_dias} dias
                  </p>
                </div>
                {onEdit && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Editar tabela de frete"
                    onClick={() => abrirEdicao(t)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir tabela de frete"
                  onClick={() => setDeleteTarget(t.id)}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        );
      })()}

      {sortedData.length > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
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

      {/* Single Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={() => setDeleteTarget(null)}
        title="Excluir tabela de frete?"
        description="Esta ação não pode ser desfeita. A tabela será removida permanentemente."
        confirmText="Excluir"
        onConfirm={() => {
          if (deleteTarget) {
            onDelete(deleteTarget);
            setDeleteTarget(null);
          }
        }}
        type="danger"
      />

      {/* Bulk Delete Confirm */}
      <ConfirmDialog
        open={!!bulkDeleteIds}
        onOpenChange={() => setBulkDeleteIds(null)}
        title={`Excluir ${bulkDeleteIds?.length || 0} tabelas?`}
        description="Esta ação não pode ser desfeita. Todas as tabelas selecionadas serão removidas."
        confirmText="Excluir Todas"
        onConfirm={confirmBulkDelete}
        type="danger"
      />
    </div>
  );
}
