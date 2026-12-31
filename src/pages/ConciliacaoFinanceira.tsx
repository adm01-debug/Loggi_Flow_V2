/* eslint-disable max-lines */
import { useState, useRef } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { useUrlState } from "@/hooks/common/useUrlState";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  FileSpreadsheet,
  Plus,
  Upload,
  Wand2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MoreVertical,
  Minus,
  TrendingUp,
  Download,
  Loader2,
  FileCheck,
  FileText,
} from "lucide-react";
import { useConciliacao } from "@/hooks/logistics/useConciliacao";
import { useAuth } from "@/hooks/auth/useAuth";
import { type Conciliacao, type ItemImportado } from "@/hooks";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ConciliacaoList } from "./conciliacao/ConciliacaoList";
import { ConciliacaoItensTable } from "./conciliacao/ConciliacaoItensTable";
import {
  NovaConciliacaoDialog,
  MatchDialog,
} from "./conciliacao/ConciliacaoDialogs";
import { exportToPDF, exportToExcel } from "./conciliacao/ConciliacaoExport";

interface SeloRetomadaProps {
  status: Conciliacao["status"];
  stats: {
    total: number;
    conciliados: number;
    divergencias: number;
    pendentes: number;
  };
}

/** Etapa 105: diz em que ponto a conciliacao retomada parou. */
function SeloRetomada({ status, stats }: SeloRetomadaProps) {
  if (status !== "rascunho" && status !== "em_andamento") return null;
  return (
    <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs">
      <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
      {stats.total === 0
        ? "Rascunho sem itens: importe a planilha para continuar"
        : `Retomada: ${stats.conciliados} conciliados, ${stats.divergencias} divergências e ${stats.pendentes} pendentes`}
    </p>
  );
}

export default function ConciliacaoFinanceira() {
  // A policy de INSERT de `conciliacoes` e so de admin (has_role). Oferecer o
  // botao a operador levava a um erro de RLS sem explicacao util.
  const { isAdmin } = useAuth();
  const {
    conciliacoes,
    isLoadingConciliacoes,
    isErrorConciliacoes,
    errorConciliacoes,
    selectedConciliacao,
    setSelectedConciliacao,
    itensImportados,
    isLoadingItens,
    isErrorItens,
    errorItens,
    entregasSistema,
    createConciliacao,
    importFile,
    autoMatch,
    manualMatch,
    finalizeConciliacao,
    deleteConciliacao,
    conciliacaoAtiva,
  } = useConciliacao();

  // Etapa 105: retomar rascunho/andamento devolve a conciliacao selecionada com
  // o que ja foi importado, para a sessao seguinte continuar e nao recomecar.
  const retomarConciliacao = (c: Conciliacao) => {
    setSelectedConciliacao(c);
    setDlgMatch(false);
    toast.success(
      c.total_itens_importados > 0
        ? `"${c.nome}" retomada com ${c.total_itens_importados} itens importados`
        : `"${c.nome}" retomada: importe a planilha para continuar`,
    );
  };

  const [dlgNova, setDlgNova] = useState(false);
  const [dlgMatch, setDlgMatch] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ItemImportado | null>(null);
  const [form, setForm] = useState({
    tipo: "faturas_entregas" as Conciliacao["tipo"],
    nome: "",
    descricao: "",
    periodo_inicio: "",
    periodo_fim: "",
  });
  // Etapa 173: filtro de status da conferencia mora no endereco.
  const [filterStatus, setFilterStatus] = useUrlState("status", "all");
  const [dlgDelete, setDlgDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreateConciliacao = () => {
    if (!form.nome.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }
    createConciliacao.mutate(form, {
      onSuccess: () => {
        setDlgNova(false);
        setForm({
          tipo: "faturas_entregas",
          nome: "",
          descricao: "",
          periodo_inicio: "",
          periodo_fim: "",
        });
      },
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedConciliacao) return;
    try {
      await importFile(file, selectedConciliacao.id);
    } catch {
      /* handled in hook */
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleManualMatch = (
    sistemaId: string,
    status: "conciliado" | "divergencia" | "ignorado",
    observacoes?: string,
  ) => {
    if (!selectedItem) return;
    manualMatch.mutate(
      { itemId: selectedItem.id, sistemaId, status, observacoes },
      {
        onSuccess: () => {
          setDlgMatch(false);
          setSelectedItem(null);
        },
      },
    );
  };

  const filteredItens =
    filterStatus === "all"
      ? itensImportados
      : itensImportados.filter((i) => i.status === filterStatus);

  const stats = selectedConciliacao
    ? {
        total: selectedConciliacao.total_itens_importados,
        conciliados: selectedConciliacao.total_itens_conciliados,
        divergencias: selectedConciliacao.total_divergencias,
        pendentes:
          selectedConciliacao.total_itens_importados -
          selectedConciliacao.total_itens_conciliados -
          selectedConciliacao.total_divergencias,
        diferenca: selectedConciliacao.diferenca_total,
        valorImportado: selectedConciliacao.valor_total_importado,
        valorSistema: selectedConciliacao.valor_total_sistema,
      }
    : {
        total: 0,
        conciliados: 0,
        divergencias: 0,
        pendentes: 0,
        diferenca: 0,
        valorImportado: 0,
        valorSistema: 0,
      };

  const hasError = isErrorConciliacoes || isErrorItens;
  const errorMessage = errorConciliacoes?.message || errorItens?.message;

  if (hasError) {
    return (
      <>
        <div className="flex min-h-[50vh] items-center justify-center">
          <ErrorState
            title="Erro ao carregar conciliação financeira"
            detail={
              errorMessage ||
              "Não foi possível carregar os dados. Tente novamente."
            }
            onRetry={() => window.location.reload()}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Conciliação Financeira"
          description="Compare e reconcilie dados financeiros"
          icon={FileSpreadsheet}
          actions={
            isAdmin ? (
              <Button
                onClick={() => setDlgNova(true)}
                disabled={!conciliacaoAtiva}
              >
                <Plus className="w-4 h-4 mr-2" />
                Nova Conciliação
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                Criar conciliação é restrito a administradores. Peça a um
                administrador para abrir a conciliação do período.
              </p>
            )
          }
        />

        {!conciliacaoAtiva && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
            Conciliação financeira desativada em Configurações: as conciliações
            já existentes continuam visíveis, mas criar, importar planilha,
            conciliar item e excluir estão suspensos.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <ConciliacaoList
              conciliacoes={conciliacoes}
              isLoading={isLoadingConciliacoes}
              selectedId={selectedConciliacao?.id}
              onSelect={setSelectedConciliacao}
              onRetomar={retomarConciliacao}
            />
          </div>

          <div className="lg:col-span-3">
            {!selectedConciliacao ? (
              <div className="card-base flex flex-col items-center justify-center py-16">
                <FileSpreadsheet className="w-16 h-16 text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">
                  Selecione uma conciliação ou crie uma nova
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="card-base">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-bold">
                        {selectedConciliacao.nome}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {selectedConciliacao.descricao}
                      </p>
                      <SeloRetomada
                        status={selectedConciliacao.status}
                        stats={stats}
                      />
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Ações da conciliação"
                        >
                          <MoreVertical
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={!conciliacaoAtiva}
                          onClick={() =>
                            finalizeConciliacao.mutate(selectedConciliacao.id)
                          }
                        >
                          <FileCheck className="w-4 h-4 mr-2" />
                          Finalizar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          disabled={!conciliacaoAtiva}
                          onClick={() => setDlgDelete(true)}
                        >
                          <FileSpreadsheet className="w-4 h-4 mr-2" />
                          Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="p-4 rounded-2xl bg-muted/30 border border-white/5 text-center group hover:bg-muted/50 transition-all">
                      <FileText className="w-5 h-5 mx-auto mb-2 text-muted-foreground group-hover:text-primary transition-colors" />
                      <p className="text-2xl font-black tracking-tighter italic">
                        {stats.total}
                      </p>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Itens Importados
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center group hover:bg-emerald-500/20 transition-all">
                      <CheckCircle2 className="w-5 h-5 mx-auto mb-2 text-emerald-500 animate-pulse" />
                      <p className="text-2xl font-black tracking-tighter italic text-emerald-500">
                        {stats.conciliados}
                      </p>
                      <p className="text-xs font-bold uppercase tracking-widest text-emerald-500/70">
                        Reconciliados OK
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center group hover:bg-amber-500/20 transition-all">
                      <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-amber-500" />
                      <p className="text-2xl font-black tracking-tighter italic text-amber-500">
                        {stats.divergencias}
                      </p>
                      <p className="text-xs font-bold uppercase tracking-widest text-amber-500/70">
                        Divergências
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-muted/30 border border-white/5 text-center group hover:bg-muted/50 transition-all">
                      <Clock className="w-5 h-5 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-2xl font-black tracking-tighter italic">
                        {stats.pendentes}
                      </p>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Em Análise
                      </p>
                    </div>
                    <div
                      className={cn(
                        "p-4 rounded-2xl border transition-all text-center group",
                        stats.diferenca === 0
                          ? "bg-emerald-500/10 border-emerald-500/20"
                          : "bg-rose-500/10 border-rose-500/20",
                      )}
                    >
                      {stats.diferenca === 0 ? (
                        <Minus className="w-5 h-5 mx-auto mb-2 text-emerald-500" />
                      ) : (
                        <TrendingUp className="w-5 h-5 mx-auto mb-2 text-rose-500 animate-bounce" />
                      )}
                      <p
                        className={cn(
                          "text-2xl font-black tracking-tighter italic",
                          stats.diferenca === 0
                            ? "text-emerald-500"
                            : "text-rose-500",
                        )}
                      >
                        {formatCurrency(stats.diferenca)}
                      </p>
                      <p
                        className={cn(
                          "text-xs font-bold uppercase tracking-widest",
                          stats.diferenca === 0
                            ? "text-emerald-500/70"
                            : "text-rose-500/70",
                        )}
                      >
                        Gap de Auditoria
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Importado:{" "}
                      <strong className="text-foreground">
                        {formatCurrency(stats.valorImportado)}
                      </strong>
                    </span>
                    <span>
                      Sistema:{" "}
                      <strong className="text-foreground">
                        {formatCurrency(stats.valorSistema)}
                      </strong>
                    </span>
                  </p>

                  <div className="flex flex-wrap gap-2 mt-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <Button
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={
                        !conciliacaoAtiva ||
                        selectedConciliacao.status === "concluida"
                      }
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Importar Arquivo
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => autoMatch.mutate(selectedConciliacao.id)}
                      disabled={
                        !conciliacaoAtiva ||
                        autoMatch.isPending ||
                        stats.pendentes === 0
                      }
                    >
                      {autoMatch.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Wand2 className="w-4 h-4 mr-2" />
                      )}
                      Matching Automático
                    </Button>
                    <div className="flex-1" />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" disabled={stats.total === 0}>
                          <Download className="w-4 h-4 mr-2" />
                          Exportar
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            void exportToPDF(
                              selectedConciliacao,
                              itensImportados,
                              stats,
                            );
                          }}
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Exportar PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            void exportToExcel(
                              selectedConciliacao,
                              itensImportados,
                              stats,
                            );
                          }}
                        >
                          <FileSpreadsheet className="w-4 h-4 mr-2" />
                          Exportar Excel
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <ConciliacaoItensTable
                  itens={filteredItens}
                  allItens={itensImportados}
                  isLoading={isLoadingItens}
                  filterStatus={filterStatus}
                  onFilterChange={setFilterStatus}
                  onMatchItem={(item) => {
                    setSelectedItem(item);
                    setDlgMatch(true);
                  }}
                  onIgnoreItem={(id) =>
                    manualMatch.mutate({ itemId: id, status: "ignorado" })
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <NovaConciliacaoDialog
        open={dlgNova}
        onOpenChange={setDlgNova}
        form={form}
        onFormChange={setForm}
        onCreate={handleCreateConciliacao}
        isPending={createConciliacao.isPending}
      />

      <MatchDialog
        open={dlgMatch}
        onOpenChange={setDlgMatch}
        selectedItem={selectedItem}
        entregasSistema={entregasSistema}
        onMatch={handleManualMatch}
      />

      <AlertDialog open={dlgDelete} onOpenChange={setDlgDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir conciliação?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é irreversível. A conciliação{" "}
              <strong>{selectedConciliacao?.nome}</strong> e todos os seus itens
              serão permanentemente excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (selectedConciliacao) {
                  deleteConciliacao.mutate(selectedConciliacao.id);
                }
                setDlgDelete(false);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
