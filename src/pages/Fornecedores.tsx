/* eslint-disable max-lines */
import { formatCNPJ } from "@/lib/formatters";
import { FormFields } from "./FornecedoresForm";
import { emptyForm } from "./FornecedoresForm.schema";
import { useMemo, useState } from "react";
import { VirtualizedList } from "@/components/common/VirtualizedList";
import { agruparEmLinhas } from "@/lib/agruparEmLinhas";
import { SortIcon } from "@/components/common/SortIcon";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import { ErrorState } from "@/components/common/ErrorState";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useFocoPrimeiraFalha } from "@/hooks/common/useFocoPrimeiraFalha";
import {
  fornecedorSchema,
  validateForm,
  mensagemDeValidacao,
  type ErroDeValidacao,
} from "@/lib/validations";

/** Regras de formato reaproveitadas do `fornecedorSchema`, sem redeclarar campo. */
const camposDeFormatoFornecedor = fornecedorSchema.pick({
  cnpj: true,
  cep: true,
  estado: true,
  contato_email: true,
  contato_telefone: true,
});
import { versaoMudou } from "@/lib/conflitoVersao";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import {
  Building2,
  Plus,
  Phone,
  MapPin,
  Package,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  TrendingUp,
  Clock,
  Loader2,
  User,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { StatsCard } from "@/components/common/StatsCard";
import {
  StaggeredContent,
  StaggeredItem,
} from "@/components/common/PageTransition";

// Importar novos hooks e componentes
import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import { useFornecedoresContagem } from "@/hooks/fornecedores/useFornecedoresContagem";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useDestaqueAlterado } from "@/hooks/common/useDestaqueAlterado";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { CardGridSkeleton } from "@/components/ui/skeletons";

interface Fornecedor {
  id: string;
  razao_social: string;
  nome_fantasia: string | null;
  cnpj: string | null;
  endereco_completo: string;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
  contato_nome: string | null;
  contato_email: string | null;
  contato_telefone: string | null;
  created_at: string;
  // Etapa 181: a lista ja traz `updated_at` no select("*"); e a versao usada
  // para saber se outra aba salvou o mesmo registro.
  updated_at: string | null;
  total_coletas?: number;
  coletas_pendentes?: number;
  ultima_coleta?: string | null;
}

const UFS = [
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

const filterConfig: FilterConfig<Fornecedor> = {
  search: {
    fields: ["razao_social", "nome_fantasia", "cnpj", "cidade", "contato_nome"],
    placeholder: "Buscar por nome, CNPJ, cidade...",
  },
  select: {
    estado: {
      field: "estado",
      options: UFS.map((uf) => ({ value: uf, label: uf })),
      label: "Estado",
    },
  },
};

export default function Fornecedores() {
  const qc = useQueryClient();
  // Etapa 065: criar e editar moram na URL (?novo-fornecedor / ?fornecedor), entao o
  // Voltar fecha o modal, Atualizar reabre e o link do formulario pode ser colado.
  const {
    isOpen: dlgCreate,
    open: setDlgCreate,
    close: setDlgCreateFechar,
  } = useDialogQueryParam("novo-fornecedor");
  const {
    isOpen: dlgEdit,
    open: setDlgEdit,
    close: setDlgEditFechar,
  } = useDialogQueryParam("fornecedor");
  const [dlgView, setDlgView] = useState(false);
  const [dlgDel, setDlgDel] = useState(false);
  const [sel, setSel] = useState<Fornecedor | null>(null);
  const { destacadoId, destacar } = useDestaqueAlterado();
  const [form, setForm] = useState(emptyForm);
  // Etapa 076: Esc e clique fora s\u00f3 abandonam o formul\u00e1rio depois de confirmar.
  const { confirm } = useConfirm();
  const formSujo = JSON.stringify(form) !== JSON.stringify(emptyForm);
  const guardNovo = useDirtyDialogGuard({
    isDirty: formSujo && dlgCreate,
    confirm,
    onConfirmClose: setDlgCreateFechar,
  });
  const guardEditar = useDirtyDialogGuard({
    isDirty: formSujo && dlgEdit,
    confirm,
    onConfirmClose: setDlgEditFechar,
  });

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["fornecedores"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fornecedores")
        .select(
          "id, razao_social, nome_fantasia, cnpj, endereco_completo, cidade, estado, cep, contato_nome, contato_email, contato_telefone, created_at, updated_at",
        )
        .is("deleted_at", null)
        .order("razao_social")
        .limit(1000);

      if (error) throw error;
      return (data || []) as unknown as Fornecedor[];
    },
  });

  // Etapa 130: coletas contadas pelo banco, sem baixar ate 2000 linhas.
  const { data: contagemColetas } = useFornecedoresContagem();
  const lista = useMemo(
    () =>
      list.map((f) => {
        const contagem = contagemColetas?.get(f.id);
        return {
          ...f,
          total_coletas: contagem?.total ?? 0,
          coletas_pendentes: contagem?.pendentes ?? 0,
          ultima_coleta: contagem?.ultima ?? null,
        } as Fornecedor;
      }),
    [list, contagemColetas],
  );

  // Hooks de filtros, ordenação e paginação
  const {
    filteredData,
    filters,
    setSearch,
    setFilter,
    clearFilters,
    hasActiveFilters,
    totalFiltered,
    totalOriginal,
  } = useFiltersNaUrl(lista, filterConfig);
  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    filteredData,
    { defaultKey: "razao_social", defaultDirection: "asc" },
  );
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 12 });
  const linhasFornecedores = useMemo(
    () => agruparEmLinhas(pagination.paginatedData, 3),
    [pagination.paginatedData],
  );
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  // `fornecedorSchema` (src/lib/validations.ts) existia sem nenhum consumidor de
  // producao: a tela so conferia dois campos vazios e aceitava CNPJ com digito
  // errado, e-mail e CEP invalidos. Agora o envio passa por ele.
  const focarPrimeiraFalha = useFocoPrimeiraFalha();
  const [erroValidacao, setErroValidacao] = useState<ErroDeValidacao | null>(
    null,
  );

  const comValidacao = (
    caixaId: string,
    schema: typeof fornecedorSchema | typeof camposDeFormatoFornecedor,
    gravar: () => void,
  ) => {
    const conferido = validateForm(schema, form);
    if (!conferido.success) {
      setErroValidacao({ message: mensagemDeValidacao(conferido.errors) });
      const caixa = document.getElementById(caixaId);
      if (!focarPrimeiraFalha(caixa)) caixa?.querySelector("input")?.focus();
      return;
    }
    setErroValidacao(null);
    gravar();
  };

  // Cadastro novo passa pelo schema inteiro; a edicao confere so o formato, para
  // fornecedor antigo com endereco curto no banco seguir editavel.
  const salvarNovoFornecedor = () =>
    comValidacao("form-novo-fornecedor", fornecedorSchema, () =>
      createMut.mutate(form),
    );

  const salvarEdicaoFornecedor = () =>
    comValidacao("form-editar-fornecedor", camposDeFormatoFornecedor, () => {
      if (sel) updateMut.mutate({ id: sel.id, d: form });
    });

  const createMut = useMutation({
    mutationFn: async (d: typeof emptyForm) => {
      const { error } = await supabase.from("fornecedores").insert({
        razao_social: d.razao_social,
        nome_fantasia: d.nome_fantasia || null,
        cnpj: d.cnpj || null,
        endereco_completo: d.endereco_completo,
        cidade: d.cidade || null,
        estado: d.estado || null,
        cep: d.cep || null,
        contato_nome: d.contato_nome || null,
        contato_email: d.contato_email || null,
        contato_telefone: d.contato_telefone || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fornecedores"] });
      setDlgCreateFechar();
      setForm(emptyForm);
      toast.success("Fornecedor cadastrado!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  // Etapa 181: duas abas no mesmo fornecedor. Antes de gravar, confere se outra
  // sessao salvou depois que o formulario abriu; se salvou, a tela avisa em vez
  // de sobrescrever o colega em silencio.
  const updateMut = useMutation({
    mutationFn: async ({
      id,
      d,
      sobrescrever,
    }: {
      id: string;
      d: typeof emptyForm;
      sobrescrever?: boolean;
    }) => {
      if (!sobrescrever && sel?.updated_at) {
        const { data: atual } = await supabase
          .from("fornecedores")
          .select("updated_at")
          .eq("id", id)
          .maybeSingle();
        if (versaoMudou(sel.updated_at, atual?.updated_at)) {
          return { conflito: true as const };
        }
      }
      const { error, count } = await supabase
        .from("fornecedores")
        .update(
          {
            razao_social: d.razao_social,
            nome_fantasia: d.nome_fantasia || null,
            cnpj: d.cnpj || null,
            endereco_completo: d.endereco_completo,
            cidade: d.cidade || null,
            estado: d.estado || null,
            cep: d.cep || null,
            contato_nome: d.contato_nome || null,
            contato_email: d.contato_email || null,
            contato_telefone: d.contato_telefone || null,
          },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar o fornecedor");
      return { conflito: false as const };
    },
    onSuccess: (resultado, vars) => {
      if (resultado.conflito) {
        confirm({
          title: "Este fornecedor mudou em outra aba",
          description:
            "Outra sessão salvou este cadastro depois que você abriu o formulário. Salvar agora substitui o que ela gravou; descartar recarrega a versão nova.",
          confirmText: "Salvar mesmo assim",
          cancelText: "Descartar minhas mudanças",
          verb: "Salvar",
          type: "warning",
          onConfirm: () => updateMut.mutate({ ...vars, sobrescrever: true }),
          onCancel: () => {
            qc.invalidateQueries({ queryKey: ["fornecedores"] });
            setDlgEditFechar();
            setSel(null);
          },
        });
        return;
      }
      qc.invalidateQueries({ queryKey: ["fornecedores"] });
      // Etapa 117: a linha salva fica destacada na lista por alguns segundos.
      if (sel) destacar(sel.id);
      setDlgEditFechar();
      setSel(null);
      toast.success("Fornecedor atualizado!");
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("fornecedores")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Mover o fornecedor para a lixeira");
    },
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ["fornecedores"] });
      setDlgDel(false);
      setSel(null);
      // Etapa 073: a exclusao e logica (deleted_at), entao o aviso oferece desfazer.
      toast.success("Fornecedor movido para lixeira!", {
        action: { label: "Desfazer", onClick: () => restoreMut.mutate(id) },
        duration: 10_000,
      });
    },
    onError: (e) => toast.error("Erro ao remover: " + e.message),
  });

  const restoreMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("fornecedores")
        .update({ deleted_at: null }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Restaurar o fornecedor");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fornecedores"] });
      toast.success("Fornecedor restaurado!");
    },
    onError: (e) => toast.error("Erro ao restaurar: " + e.message),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error, count } = await supabase
        .from("fornecedores")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Mover os fornecedores para a lixeira");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fornecedores"] });
      clearSelection();
      toast.success(
        `${selectedIds.length} fornecedor(es) movidos para lixeira!`,
      );
    },
    onError: (e) => toast.error("Erro ao remover: " + e.message),
  });

  const openEdit = (f: Fornecedor) => {
    setSel(f);
    setForm({
      razao_social: f.razao_social,
      nome_fantasia: f.nome_fantasia || "",
      cnpj: f.cnpj || "",
      endereco_completo: f.endereco_completo,
      cidade: f.cidade || "",
      estado: f.estado || "",
      cep: f.cep || "",
      contato_nome: f.contato_nome || "",
      contato_email: f.contato_email || "",
      contato_telefone: f.contato_telefone || "",
    });
    setDlgEdit("editar");
  };

  const stats = {
    total: lista.length,
    com: lista.filter((f) => (f.total_coletas || 0) > 0).length,
    pend: lista.filter((f) => (f.coletas_pendentes || 0) > 0).length,
    tot: lista.reduce((a, f) => a + (f.total_coletas || 0), 0),
  };

  if (error)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar fornecedores"
          description={
            error?.message ||
            "Não foi possível carregar fornecedores. Tente novamente."
          }
          error={error}
          onRetry={() => refetch()}
        />
      </div>
    );

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto pb-12 p-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                <Building2 className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl">Supply Matrix</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                    Supplier_Nexus_Core
                  </span>
                </div>
                <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                  LOGÍSTICA DE ENTRADA • PICKUP HUB
                </span>
              </div>
            </div>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            size="lg"
            onClick={() => {
              setForm(emptyForm);
              setDlgCreate("novo");
            }}
            className="h-14 px-8 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 font-black uppercase tracking-widest text-xs gap-3 transition-all shadow-lg shadow-primary/20"
          >
            <Plus className="w-5 h-5" /> Novo Fornecedor
          </Button>
        </div>
      </div>

      <StaggeredContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StaggeredItem>
          <StatsCard
            title="Total"
            value={stats.total}
            icon={Building2}
            color="primary"
          />
        </StaggeredItem>
        <StaggeredItem>
          <StatsCard
            title="Com Coletas"
            value={stats.com}
            icon={Package}
            color="success"
          />
        </StaggeredItem>
        <StaggeredItem>
          <StatsCard
            title="Pendentes"
            value={stats.pend}
            icon={Clock}
            color="warning"
          />
        </StaggeredItem>
        <StaggeredItem>
          <StatsCard
            title="Total Coletas"
            value={stats.tot}
            icon={TrendingUp}
            color="info"
          />
        </StaggeredItem>
      </StaggeredContent>

      <FilterBar
        search={filters.search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nome, CNPJ, cidade..."
        extraFilters={[
          {
            key: "estado",
            value: (filters.estado as string) || "",
            onChange: (value) => setFilter("estado", value || undefined),
            options: UFS.map((uf) => ({ value: uf, label: uf })),
            label: "Estado",
          },
        ]}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        totalFiltered={totalFiltered}
        totalOriginal={totalOriginal}
      />

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Ordenar por:</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("razao_social")}
          className="gap-1"
        >
          Nome <SortIcon dir={getSortDirection("razao_social")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("cidade")}
          className="gap-1"
        >
          Cidade <SortIcon dir={getSortDirection("cidade")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("total_coletas")}
          className="gap-1"
        >
          Coletas <SortIcon dir={getSortDirection("total_coletas")} />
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
              label: "Excluir Selecionados",
              icon: Trash2,
              variant: "destructive",
              onClick: (ids) => bulkDeleteMut.mutate(ids),
              confirmTitle: "Excluir fornecedores selecionados?",
              confirmDescription: (count) =>
                `Você está prestes a excluir ${count} fornecedor(es). Esta ação não pode ser desfeita.`,
              confirmTyping: "EXCLUIR",
              confirmLabel: (count) => `Excluir ${count} fornecedores`,
            },
          ]}
        />
      )}

      {isLoading && <CardGridSkeleton count={6} />}

      {!isLoading && (
          <VirtualizedList
            items={linhasFornecedores}
            estimateSize={280}
            className="max-h-[70vh] pr-2"
            renderItem={(linha) => (
              <StaggeredContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                {linha.map((f, i) => (
                <StaggeredItem key={f.id}>
                  <div
                    className={`card-interactive animate-fade-in ${isSelected(f.id) ? "ring-2 ring-primary" : ""} ${destacadoId === f.id ? "ring-2 ring-emerald-500/70 shadow-lg shadow-emerald-500/20" : ""}`}
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    <div className="flex items-start gap-3 mb-4">
                      <Checkbox
                        checked={isSelected(f.id)}
                        onCheckedChange={() => toggle(f.id)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-lg truncate">
                          {f.nome_fantasia || f.razao_social}
                        </p>
                        {f.nome_fantasia && (
                          <p className="text-xs text-muted-foreground truncate">
                            {f.razao_social}
                          </p>
                        )}
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ações de ${f.nome_fantasia || f.razao_social}`}
                          >
                            <MoreVertical className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              setSel(f);
                              setDlgView(true);
                            }}
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            Ver
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(f)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => {
                              setSel(f);
                              setDlgDel(true);
                            }}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="space-y-2 text-sm">
                      {f.cnpj && (
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                          <span className="font-mono">{formatCNPJ(f.cnpj)}</span>
                        </div>
                      )}
                      {f.contato_nome && (
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-muted-foreground" />
                          {f.contato_nome}
                        </div>
                      )}
                      {f.contato_telefone && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="w-4 h-4" />
                          {f.contato_telefone}
                        </div>
                      )}
                      <div className="flex items-start gap-2 text-muted-foreground">
                        <MapPin className="w-4 h-4 mt-0.5" />
                        <div>
                          <p className="line-clamp-2">{f.endereco_completo}</p>
                          {f.cidade && (
                            <p className="font-medium text-foreground">
                              {f.cidade} - {f.estado}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">{f.total_coletas || 0}</span>
                        {(f.coletas_pendentes || 0) > 0 && (
                          <Badge
                            variant="outline"
                            className="bg-warning/10 text-warning"
                          >
                            {f.coletas_pendentes} pend.
                          </Badge>
                        )}
                      </div>
                      {f.ultima_coleta && (
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(f.ultima_coleta), "dd/MM/yy", {
                            locale: ptBR,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </StaggeredItem>
                ))}
              </StaggeredContent>
            )}
          />
        )}

      {!isLoading && sortedData.length === 0 && (
        <div className="card-base flex flex-col items-center py-12">
          <Building2 className="w-12 h-12 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">Nenhum fornecedor</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => setDlgCreate("novo")}
          >
            Cadastrar
          </Button>
        </div>
      )}

      {!isLoading && sortedData.length > 0 && (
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
      )}

      <Dialog
        open={dlgCreate}
        onOpenChange={(open) => (open ? setDlgCreate() : setDlgCreateFechar())}
      >
        <DialogContent
          id="form-novo-fornecedor"
          className="max-w-lg max-h-[90vh] overflow-y-auto"
          {...guardNovo}
        >
          <DialogHeader>
            <DialogTitle>Novo Fornecedor</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de cadastrar"
          />
          {/* Etapa 083: falha de gravação aparece no próprio diálogo. */}
          <FormErrorAlert
            error={createMut.error}
            title="Não foi possível cadastrar o fornecedor"
            onRetry={() => createMut.mutate(form)}
            retrying={createMut.isPending}
          />
          <FormFields form={form} setForm={setForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgCreateFechar()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarNovoFornecedor}
              disabled={
                !form.razao_social ||
                !form.endereco_completo ||
                createMut.isPending
              }
            >
              {createMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Cadastrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={dlgEdit}
        onOpenChange={(open) => (open ? setDlgEdit() : setDlgEditFechar())}
      >
        <DialogContent
          id="form-editar-fornecedor"
          className="max-w-lg max-h-[90vh] overflow-y-auto"
          {...guardEditar}
        >
          <DialogHeader>
            <DialogTitle>Editar Fornecedor</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de salvar"
          />
          <FormErrorAlert
            error={updateMut.error}
            title="Não foi possível salvar o fornecedor"
            onRetry={() => sel && updateMut.mutate({ id: sel.id, d: form })}
            retrying={updateMut.isPending}
          />
          <FormFields form={form} setForm={setForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgEditFechar()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarEdicaoFornecedor}
              disabled={
                !form.razao_social ||
                !form.endereco_completo ||
                updateMut.isPending
              }
            >
              {updateMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={dlgView} onOpenChange={setDlgView}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalhes do Fornecedor</DialogTitle>
          </DialogHeader>
          {sel && (
            <div className="space-y-4">
              <p className="text-lg font-semibold">
                {sel.nome_fantasia || sel.razao_social}
              </p>
              {sel.cnpj && <p className="font-mono">{formatCNPJ(sel.cnpj)}</p>}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Endereço</p>
                  <p>{sel.endereco_completo}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Cidade/UF</p>
                  <p>
                    {sel.cidade} - {sel.estado}
                  </p>
                </div>
              </div>
              {sel.contato_nome && (
                <div className="text-sm">
                  <p className="text-muted-foreground">Contato</p>
                  <p>
                    {sel.contato_nome} - {sel.contato_telefone}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={dlgDel} onOpenChange={setDlgDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir fornecedor?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => sel && deleteMut.mutate(sel.id)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
