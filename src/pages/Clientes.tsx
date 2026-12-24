/* eslint-disable max-lines */
import { UFS } from "@/lib/ufs";
import { formatCNPJ } from "@/lib/formatters";
import { FormFields } from "./ClientesForm";
import { emptyForm } from "./ClientesForm.schema";
import { idDoClienteRte } from "@/lib/rodonaves/destinatarioRte";
import { useMemo, useState } from "react";
import { VirtualizedList } from "@/components/common/VirtualizedList";
import { agruparEmLinhas } from "@/lib/agruparEmLinhas";
import { SortIcon } from "@/components/common/SortIcon";
import { ErrorState } from "@/components/common/ErrorState";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { useDestaqueAlterado } from "@/hooks/common/useDestaqueAlterado";
import { useFocoPrimeiraFalha } from "@/hooks/common/useFocoPrimeiraFalha";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import { useConfirm } from "@/components/common/ConfirmProvider";
import {
  clienteSchema,
  validateForm,
  mensagemDeValidacao,
  type ErroDeValidacao,
} from "@/lib/validations";

/** Regras de formato reaproveitadas do `clienteSchema`, sem redeclarar campo. */
const camposDeFormatoCliente = clienteSchema.pick({
  cnpj: true,
  cep: true,
  estado: true,
  contato_email: true,
  contato_telefone: true,
});
import { versaoMudou } from "@/lib/conflitoVersao";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import {
  Users,
  Plus,
  Phone,
  MapPin,
  Package,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Clock,
  Loader2,
  User,
  FileText,
  Calendar,
  Upload,
  Copy,
} from "lucide-react";
import { z } from "zod";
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
import { StatsCard } from "@/components/common/StatsCard";
import {
  StaggeredContent,
  StaggeredItem,
} from "@/components/common/PageTransition";

import { Pagination } from "@/components/common/Pagination";
import { useClientesContagem } from "@/hooks/clientes/useClientesContagem";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { OnboardingTooltip } from "@/components/onboarding/OnboardingTooltip";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { CSVImporter } from "@/components/common/CSVImporter";
import {
  Dialog as ImportDialog,
  DialogContent as ImportDialogContent,
  DialogHeader as ImportDialogHeader,
  DialogTitle as ImportDialogTitle,
} from "@/components/ui/dialog";
import { RTECustomerSync } from "@/components/rodonaves/RTECustomerSync";
import { LazyConfetti } from "@/components/common/LazyConfetti";
import { useWindowSize } from "react-use";
import { CardGridSkeleton } from "@/components/ui/skeletons";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

const clienteCSVSchema = z.object({
  razao_social: z.string().min(1),
  nome_fantasia: z.string().optional().default(""),
  cnpj: z.string().optional().default(""),
  endereco_completo: z.string().min(1),
  cidade: z.string().optional().default(""),
  estado: z.string().optional().default(""),
  cep: z.string().optional().default(""),
  contato_nome: z.string().optional().default(""),
  contato_email: z.string().optional().default(""),
  contato_telefone: z.string().optional().default(""),
});

const clienteCSVColumns = [
  { key: "razao_social", label: "Razão Social", example: "Empresa LTDA" },
  { key: "nome_fantasia", label: "Nome Fantasia", example: "Empresa" },
  { key: "cnpj", label: "CNPJ", example: "12345678000199" },
  { key: "endereco_completo", label: "Endereço", example: "Rua ABC, 123" },
  { key: "cidade", label: "Cidade", example: "São Paulo" },
  { key: "estado", label: "UF", example: "SP" },
  { key: "cep", label: "CEP", example: "01234567" },
  { key: "contato_nome", label: "Contato", example: "João" },
  { key: "contato_email", label: "Email", example: "joao@empresa.com" },
  { key: "contato_telefone", label: "Telefone", example: "11999999999" },
];

interface Cliente {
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
  horario_entrega: string | null;
  restricoes_entrega: string | null;
  // Etapa 087: vinculo com o cadastro do cliente na RTE.
  rte_customer_id: number | null;
  // Etapa 092: cobertura da malha Rodonaves conferida no cadastro.
  rodonaves_atende: boolean | null;
  rodonaves_unidade: string | null;
  cobertura_consultada_em: string | null;
  created_at: string;
  // Etapa 181: a lista ja traz `updated_at` no select("*"); e a versao usada
  // para saber se outra aba salvou o mesmo registro.
  updated_at: string | null;
  total_entregas?: number;
  entregas_pendentes?: number;
  // Etapa 092: derivado de `rodonaves_atende` para filtro e badge na lista.
  malha_rte?: "atende" | "fora" | "nao_conferido";
}

/** Etapa 092: leitura da cobertura gravada no cliente. */
function malhaDoCliente(atende: boolean | null | undefined) {
  if (atende === null || atende === undefined) return "nao_conferido";
  return atende ? "atende" : "fora";
}

/** Etapa 092: cobertura gravada de volta para o campo de formulario. */
function coberturaDoFormulario(atende: boolean | null | undefined) {
  if (atende === null || atende === undefined) return "";
  return atende ? "sim" : "nao";
}

// Configuração de filtros - formato correto como objeto
const filterConfig: FilterConfig<Cliente> = {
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
    /** Etapa 092: isola os clientes fora da malha da Rodonaves. */
    malha: {
      field: "malha_rte",
      options: [
        { value: "atende", label: "Atende" },
        { value: "fora", label: "Fora da malha" },
        { value: "nao_conferido", label: "Nao conferido" },
      ],
      label: "Malha RTE",
    },
  },
};

export default function Clientes() {
  const qc = useQueryClient();
  // Etapa 065: criar e editar moram na URL (?novo-cliente / ?cliente), entao o
  // Voltar fecha o modal, Atualizar reabre e o link do formulario pode ser colado.
  const {
    isOpen: dlgCreate,
    open: setDlgCreate,
    close: setDlgCreateFechar,
  } = useDialogQueryParam("novo-cliente");
  const {
    isOpen: dlgEdit,
    open: setDlgEdit,
    close: setDlgEditFechar,
  } = useDialogQueryParam("cliente");
  const [dlgView, setDlgView] = useState(false);
  const [dlgDel, setDlgDel] = useState(false);
  const [sel, setSel] = useState<Cliente | null>(null);
  const { destacadoId, destacar } = useDestaqueAlterado();
  const [form, setForm] = useState(emptyForm);
  const [dlgImport, setDlgImport] = useState(false);
  const { confirm } = useConfirm();
  const formSujo = JSON.stringify(form) !== JSON.stringify(emptyForm);
  const guardNovo = useDirtyDialogGuard({
    isDirty: dlgCreate && formSujo,
    confirm,
    onConfirmClose: setDlgCreateFechar,
  });
  const guardEditar = useDirtyDialogGuard({
    isDirty: dlgEdit && formSujo,
    confirm,
    onConfirmClose: setDlgEditFechar,
  });
  const [showConfetti, setShowConfetti] = useState(false);
  const { width, height } = useWindowSize();

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clientes")
        .select(
          "id, razao_social, nome_fantasia, cnpj, endereco_completo, cidade, estado, cep, contato_nome, contato_email, contato_telefone, horario_entrega, restricoes_entrega, rte_customer_id, rodonaves_atende, rodonaves_unidade, cobertura_consultada_em, created_at, updated_at",
        )
        .is("deleted_at", null)
        .order("razao_social")
        .limit(1000);

      if (error) throw error;
      return (data || []) as unknown as Cliente[];
    },
  });

  // Etapa 129: total de entregas e pendentes vem contado pelo banco; a tela
  // nao baixa mais 2000 linhas de `entregas` para somar.
  const { data: contagemEntregas } = useClientesContagem();
  const list_ = useMemo(
    () =>
      list.map((c) => {
        const contagem = contagemEntregas?.get(c.id);
        return {
          ...c,
          total_entregas: contagem?.total ?? 0,
          entregas_pendentes: contagem?.pendentes ?? 0,
          malha_rte: malhaDoCliente(c.rodonaves_atende),
        } as Cliente;
      }),
    [list, contagemEntregas],
  );

  // Hook de Filtros
  const {
    filteredData,
    filters,
    setSearch,
    setFilter,
    clearFilters,
    hasActiveFilters,
    totalFiltered,
    totalOriginal,
  } = useFiltersNaUrl(list_, filterConfig);

  // Hook de Ordenação
  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    filteredData,
    {
      defaultKey: "razao_social",
      defaultDirection: "asc",
    },
  );

  // Hook de Paginação
  const copiarTexto = (texto: string, rotulo: string) => {
    navigator.clipboard.writeText(texto);
    toast.success(`${rotulo}: ${texto}`);
  };

  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 12 });
  const linhasClientes = useMemo(
    () => agruparEmLinhas(pagination.paginatedData, 3),
    [pagination.paginatedData],
  );

  // Hook de Seleção para Bulk Actions
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  // Etapa 160: ao tentar salvar com campo obrigatorio vazio, o formulario rola
  // ate o primeiro campo faltando e poe o foco nele.
  const focarPrimeiraFalha = useFocoPrimeiraFalha();
  // `clienteSchema` existe em src/lib/validations.ts desde o inicio e nenhuma
  // tela o chamava: CNPJ com digito errado, e-mail e CEP invalidos entravam no
  // cadastro. Agora o envio passa por ele antes de gravar.
  const [erroValidacao, setErroValidacao] = useState<ErroDeValidacao | null>(
    null,
  );

  const comValidacao = (
    caixaId: string,
    schema: typeof clienteSchema | typeof camposDeFormatoCliente,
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

  // Cadastro novo passa pelo schema inteiro. A edicao confere so o formato dos
  // campos (CNPJ, CEP, UF, e-mail, telefone): cliente antigo com endereco curto
  // no banco continua editavel, em vez de ficar preso ate alguem completar o
  // endereco.
  const salvarNovoCliente = () =>
    comValidacao("form-novo-cliente", clienteSchema, () =>
      createMut.mutate(form),
    );

  const salvarEdicaoCliente = () =>
    comValidacao("form-editar-cliente", camposDeFormatoCliente, () => {
      if (sel) updateMut.mutate({ id: sel.id, d: form });
    });

  const createMut = useMutation({
    mutationFn: async (d: typeof emptyForm) => {
      const { error } = await supabase.from("clientes").insert({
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
        horario_entrega: d.horario_entrega || null,
        restricoes_entrega: d.restricoes_entrega || null,
        rte_customer_id: d.rte_customer_id ? Number(d.rte_customer_id) : null,
        rodonaves_atende:
          d.rodonaves_atende === "" ? null : d.rodonaves_atende === "sim",
        rodonaves_unidade: d.rodonaves_unidade || null,
        cobertura_consultada_em: d.cobertura_consultada_em || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      setDlgCreateFechar();
      setForm(emptyForm);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 5000);
      toast.success("Cliente cadastrado!");
    },
    onError: (e) => toast.error("Erro ao cadastrar: " + e.message),
  });

  // Etapa 181: duas abas no mesmo cliente. Antes de gravar, confere se outra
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
          .from("clientes")
          .select("updated_at")
          .eq("id", id)
          .maybeSingle();
        if (versaoMudou(sel.updated_at, atual?.updated_at)) {
          return { conflito: true as const };
        }
      }
      const { error, count } = await supabase
        .from("clientes")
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
            horario_entrega: d.horario_entrega || null,
            restricoes_entrega: d.restricoes_entrega || null,
            rte_customer_id: d.rte_customer_id
              ? Number(d.rte_customer_id)
              : null,
            rodonaves_atende:
              d.rodonaves_atende === "" ? null : d.rodonaves_atende === "sim",
            rodonaves_unidade: d.rodonaves_unidade || null,
            cobertura_consultada_em: d.cobertura_consultada_em || null,
          },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar o cliente");
      return { conflito: false as const };
    },
    onSuccess: (resultado, vars) => {
      if (resultado.conflito) {
        confirm({
          title: "Este cliente mudou em outra aba",
          description:
            "Outra sessão salvou este cadastro depois que você abriu o formulário. Salvar agora substitui o que ela gravou; descartar recarrega a versão nova.",
          confirmText: "Salvar mesmo assim",
          cancelText: "Descartar minhas mudanças",
          verb: "Salvar",
          type: "warning",
          onConfirm: () => updateMut.mutate({ ...vars, sobrescrever: true }),
          onCancel: () => {
            qc.invalidateQueries({ queryKey: ["clientes"] });
            setDlgEditFechar();
            setSel(null);
          },
        });
        return;
      }
      qc.invalidateQueries({ queryKey: ["clientes"] });
      // Etapa 117: a linha salva fica destacada na lista por alguns segundos.
      if (sel) destacar(sel.id);
      setDlgEditFechar();
      setSel(null);
      toast.success("Cliente atualizado!");
    },
    onError: (e) => toast.error("Erro ao atualizar: " + e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("clientes")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Mover o cliente para a lixeira");
    },
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      setDlgDel(false);
      setSel(null);
      // Etapa 073: a exclusao e logica (deleted_at), entao o aviso oferece desfazer.
      toast.success("Cliente movido para lixeira!", {
        action: { label: "Desfazer", onClick: () => restoreMut.mutate(id) },
        duration: 10_000,
      });
    },
    onError: (e) => toast.error("Erro ao remover: " + e.message),
  });

  const restoreMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("clientes")
        .update({ deleted_at: null }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Restaurar o cliente");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      toast.success("Cliente restaurado!");
    },
    onError: (e) => toast.error("Erro ao restaurar: " + e.message),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error, count } = await supabase
        .from("clientes")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Mover os clientes para a lixeira");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clientes"] });
      clearSelection();
      toast.success(`${selectedIds.length} cliente(s) movidos para lixeira!`);
    },
    onError: (e) => toast.error("Erro ao remover: " + e.message),
  });

  const openEdit = (c: Cliente) => {
    setSel(c);
    setForm({
      razao_social: c.razao_social,
      nome_fantasia: c.nome_fantasia || "",
      cnpj: c.cnpj || "",
      endereco_completo: c.endereco_completo,
      cidade: c.cidade || "",
      estado: c.estado || "",
      cep: c.cep || "",
      contato_nome: c.contato_nome || "",
      contato_email: c.contato_email || "",
      contato_telefone: c.contato_telefone || "",
      horario_entrega: c.horario_entrega || "",
      restricoes_entrega: c.restricoes_entrega || "",
      rte_customer_id: c.rte_customer_id ? String(c.rte_customer_id) : "",
      rodonaves_atende: coberturaDoFormulario(c.rodonaves_atende),
      rodonaves_unidade: c.rodonaves_unidade || "",
      cobertura_consultada_em: c.cobertura_consultada_em || "",
    });
    setDlgEdit("editar");
  };

  const stats = {
    total: list_.length,
    com: list_.filter((c) => (c.total_entregas || 0) > 0).length,
    pend: list_.filter((c) => (c.entregas_pendentes || 0) > 0).length,
    tot: list_.reduce((a, c) => a + (c.total_entregas || 0), 0),
  };

  if (error)
    return (
      <>
        <div className="flex min-h-[60vh] items-center justify-center">
          <ErrorState
            title="Erro ao carregar clientes"
            detail={
              error?.message ||
              "Não foi possível carregar clientes. Tente novamente."
            }
            onRetry={() => refetch()}
            error={error}
          />
        </div>
      </>
    );

  return (
    <>
      <div className="space-y-8 max-w-[1600px] mx-auto pb-12 p-6">
        {showConfetti && (
          <LazyConfetti
            width={width}
            height={height}
            recycle={false}
            numberOfPieces={200}
            gravity={0.3}
          />
        )}

        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                  <Users className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="drop-shadow-2xl">Base Clientes</span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                      Customer_Nexus_Central
                    </span>
                  </div>
                  <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                    CRM LOGÍSTICO • ZAPP WEB
                  </span>
                </div>
              </div>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <RTECustomerSync
              cliente={form}
              onCustomerFound={(data) => {
                setForm({
                  ...emptyForm,
                  razao_social: (data.Name as string) || "",
                  nome_fantasia: (data.TradeName as string) || "",
                  cnpj: (data.TaxIdRegistration as string) || "",
                  endereco_completo: (data.Address as string) || "",
                  rte_customer_id: String(idDoClienteRte(data) ?? ""),
                });
                setDlgCreate("novo");
              }}
            />
            <Button
              variant="outline"
              size="lg"
              onClick={() => setDlgImport(true)}
              className="h-14 px-8 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs gap-3 hover:bg-white/5 transition-all"
            >
              <Upload className="w-4 h-4 text-primary" /> Importar
            </Button>
            <Button
              size="lg"
              onClick={() => {
                setForm(emptyForm);
                setDlgCreate("novo");
              }}
              className="h-14 px-8 rounded-2xl bg-primary text-black hover:bg-primary/90 font-black uppercase tracking-widest text-xs gap-3 transition-all shadow-lg shadow-primary/20"
            >
              <Plus className="w-5 h-5" /> Novo Cliente
            </Button>
          </div>
        </div>

        <StaggeredContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StaggeredItem>
            <StatsCard
              title="Total"
              value={stats.total}
              icon={Users}
              color="primary"
            />
          </StaggeredItem>
          <StaggeredItem>
            <StatsCard
              title="Com Entregas"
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
              title="Total Entregas"
              value={stats.tot}
              icon={Package}
              color="info"
            />
          </StaggeredItem>
        </StaggeredContent>

        {/* Barra de Filtros */}
        <OnboardingTooltip
          id="clientes-filtros"
          title="Filtros Avançados"
          description="Use a barra de busca e filtros para encontrar clientes rapidamente. Você pode filtrar por nome, CNPJ, cidade e estado."
          position="bottom"
          delay={2000}
        >
          <FilterBar
            search={filters.search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar por nome, CNPJ, cidade..."
            extraFilters={[
              {
                key: "estado",
                label: "Estado",
                value: (filters.estado as string) || "all",
                options: UFS.map((uf) => ({ value: uf, label: uf })),
                onChange: (value) =>
                  setFilter("estado", value === "all" ? undefined : value),
              },
              {
                key: "malha",
                label: "Malha RTE",
                value: (filters.malha as string) || "all",
                options: [
                  { value: "atende", label: "Atende" },
                  { value: "fora", label: "Fora da malha" },
                  { value: "nao_conferido", label: "Nao conferido" },
                ],
                onChange: (value) =>
                  setFilter("malha", value === "all" ? undefined : value),
              },
            ]}
            onClearFilters={clearFilters}
            hasActiveFilters={hasActiveFilters}
            totalFiltered={totalFiltered}
            totalOriginal={totalOriginal}
          />
        </OnboardingTooltip>

        {/* Ordenação */}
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
            onClick={() => toggleSort("total_entregas")}
            className="gap-1"
          >
            Entregas <SortIcon dir={getSortDirection("total_entregas")} />
          </Button>
        </div>

        {/* Bulk Actions */}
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
                confirmTitle: "Excluir clientes selecionados?",
                confirmDescription: (count) =>
                  `Você está prestes a excluir ${count} cliente(s). Esta ação não pode ser desfeita.`,
                confirmTyping: "EXCLUIR",
                confirmLabel: (count) => `Excluir ${count} clientes`,
              },
            ]}
          />
        )}

        {isLoading && <CardGridSkeleton count={6} />}

        {!isLoading && (
          <VirtualizedList
            items={linhasClientes}
            estimateSize={280}
            className="max-h-[70vh] pr-2"
            renderItem={(linha) => (
              <StaggeredContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
                {linha.map((c, i) => (
                  <StaggeredItem key={c.id}>
                    <div
                      className={`card-interactive animate-fade-in ${isSelected(c.id) ? "ring-2 ring-primary" : ""} ${destacadoId === c.id ? "ring-2 ring-emerald-500/70 shadow-lg shadow-emerald-500/20" : ""}`}
                      style={{ animationDelay: `${i * 50}ms` }}
                    >
                      <div className="flex items-start gap-3 mb-4">
                        <Checkbox
                          checked={isSelected(c.id)}
                          onCheckedChange={() => toggle(c.id)}
                          className="mt-1"
                        />
                        <div className="flex-1 min-w-0">
                          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
                          // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                          <p
                            className="font-semibold text-lg truncate cursor-pointer hover:text-primary transition-colors flex items-center gap-1"
                            onClick={() => copiarTexto(c.nome_fantasia || c.razao_social, "Copiado")}
                            {...ACIONAVEL}
                            aria-label={`Copiar nome de ${c.nome_fantasia || c.razao_social}`}
                            onKeyDown={onKeyDownAcionavel(() => copiarTexto(c.nome_fantasia || c.razao_social, "Copiado"))}
                            title="Clique para copiar"
                          >
                            {c.nome_fantasia || c.razao_social}
                            <Copy className="w-3 h-3 opacity-50" />
                          </p>
                          {c.nome_fantasia && (
                            <p className="text-xs text-muted-foreground truncate">
                              {c.razao_social}
                            </p>
                          )}
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Ações de ${c.nome_fantasia || c.razao_social}`}
                            >
                              <MoreVertical
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setSel(c);
                                setDlgView(true);
                              }}
                            >
                              <Eye className="w-4 h-4 mr-2" />
                              Ver
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEdit(c)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => {
                                setSel(c);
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
                        {/* Etapa 092: cobertura da Rodonaves no cartao do cliente. */}
                        {c.rodonaves_atende !== null &&
                          c.rodonaves_atende !== undefined && (
                            <div
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
                                c.rodonaves_atende
                                  ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                                  : "bg-red-500/15 text-red-600 border-red-500/30"
                          }`}
                              title={
                                c.rodonaves_unidade
                                  ? `Unidade: ${c.rodonaves_unidade}`
                                  : undefined
                              }
                            >
                              <MapPin className="w-3 h-3" />
                              {c.rodonaves_atende
                                ? "Rodonaves atende"
                                : "Fora da malha RTE"}
                            </div>
                          )}
                        {c.cnpj && (
                          // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                          // eslint-disable-next-line jsx-a11y/no-static-element-interactions
                          <div
                            className="flex items-center gap-2 cursor-pointer hover:text-primary transition-colors group"
                            onClick={() => copiarTexto(c.cnpj!, `CNPJ ${formatCNPJ(c.cnpj!)}`)}
                            {...ACIONAVEL}
                            aria-label={`Copiar CNPJ ${formatCNPJ(c.cnpj!)}`}
                            onKeyDown={onKeyDownAcionavel(() => copiarTexto(c.cnpj!, `CNPJ ${formatCNPJ(c.cnpj!)}`))}
                            title="Copiar CNPJ"
                          >
                            <FileText className="w-4 h-4 text-muted-foreground" />
                            <span className="font-mono">{formatCNPJ(c.cnpj)}</span>
                            <Copy className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                          </div>
                        )}
                        {c.contato_nome && (
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            {c.contato_nome}
                          </div>
                        )}
                        {c.contato_telefone && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="w-4 h-4" />
                            {c.contato_telefone}
                          </div>
                        )}
                        <div className="flex items-start gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4 mt-0.5" />
                          // eslint-disable-next-line jsx-a11y/no-static-element-interactions
                          // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                          <div
                            className="cursor-pointer hover:text-primary transition-colors group"
                            onClick={() => copiarTexto(c.endereco_completo, "Endereço copiado")}
                            {...ACIONAVEL}
                            aria-label="Copiar endereço do cliente"
                            onKeyDown={onKeyDownAcionavel(() => copiarTexto(c.endereco_completo, "Endereço copiado"))}
                            title="Copiar endereço"
                          >
                            <p className="line-clamp-2">{c.endereco_completo}</p>
                            {c.cidade && (
                              <p className="font-medium text-foreground flex items-center gap-1">
                                {c.cidade} - {c.estado}{" "}
                                <Copy className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                              </p>
                            )}
                          </div>
                        </div>
                        {c.horario_entrega && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            <span>{c.horario_entrega}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-4 border-t">
                        <div className="flex items-center gap-2">
                          <Package className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">
                            {c.total_entregas || 0}
                          </span>
                          {(c.entregas_pendentes || 0) > 0 && (
                            <Badge
                              variant="outline"
                              className="bg-warning/10 text-warning"
                            >
                              {c.entregas_pendentes} pend.
                            </Badge>
                          )}
                        </div>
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
            <Users className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground">Nenhum cliente</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setDlgCreate("novo")}
            >
              Cadastrar
            </Button>
          </div>
        )}

        {/* Paginação */}
        {!isLoading && sortedData.length > 0 && (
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
      </div>

      {/* Dialogs */}
      <Dialog
        open={dlgCreate}
        onOpenChange={(open) => (open ? setDlgCreate() : setDlgCreateFechar())}
      >
        <DialogContent
          id="form-novo-cliente"
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
          {...guardNovo}
        >
          <DialogHeader>
            <DialogTitle>Novo Cliente</DialogTitle>
          </DialogHeader>
          {/* Etapa 083: erro de gravação aparece aqui, com o formulário intacto. */}
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de cadastrar"
          />
          <FormErrorAlert
            error={createMut.error}
            title="Não foi possível cadastrar o cliente"
            onRetry={() => createMut.mutate(form)}
            retrying={createMut.isPending}
          />
          <FormFields form={form} setForm={setForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgCreateFechar()}>
              Cancelar
            </Button>
            <Button onClick={salvarNovoCliente} disabled={createMut.isPending}>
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
          id="form-editar-cliente"
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
          {...guardEditar}
        >
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de salvar"
          />
          <FormErrorAlert
            error={updateMut.error}
            title="Não foi possível salvar o cliente"
            onRetry={() => sel && updateMut.mutate({ id: sel.id, d: form })}
            retrying={updateMut.isPending}
          />
          <FormFields form={form} setForm={setForm} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlgEditFechar()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarEdicaoCliente}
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{sel?.nome_fantasia || sel?.razao_social}</DialogTitle>
          </DialogHeader>
          {sel && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Razão Social</p>
                  <p className="font-medium">{sel.razao_social}</p>
                </div>
                {sel.cnpj && (
                  <div>
                    <p className="text-sm text-muted-foreground">CNPJ</p>
                    <p className="font-mono">{formatCNPJ(sel.cnpj)}</p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Endereço</p>
                <p>{sel.endereco_completo}</p>
                {sel.cidade && (
                  <p className="font-medium">
                    {sel.cidade} - {sel.estado} {sel.cep}
                  </p>
                )}
              </div>
              {sel.contato_nome && (
                <div className="border-t pt-4">
                  <p className="text-sm font-medium mb-2">Contato</p>
                  <p>{sel.contato_nome}</p>
                  {sel.contato_email && (
                    <p className="text-muted-foreground">{sel.contato_email}</p>
                  )}
                  {sel.contato_telefone && (
                    <p className="text-muted-foreground">
                      {sel.contato_telefone}
                    </p>
                  )}
                </div>
              )}
              {(sel.horario_entrega || sel.restricoes_entrega) && (
                <div className="border-t pt-4">
                  <p className="text-sm font-medium mb-2">
                    Preferências de Entrega
                  </p>
                  {sel.horario_entrega && <p>Horário: {sel.horario_entrega}</p>}
                  {sel.restricoes_entrega && (
                    <p className="text-muted-foreground">
                      {sel.restricoes_entrega}
                    </p>
                  )}
                </div>
              )}
              <div className="flex gap-4 text-sm text-muted-foreground">
                <span>Entregas: {sel.total_entregas || 0}</span>
                {(sel.entregas_pendentes || 0) > 0 && (
                  <Badge
                    variant="outline"
                    className="bg-warning/10 text-warning"
                  >
                    {sel.entregas_pendentes} pendentes
                  </Badge>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={dlgDel} onOpenChange={setDlgDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
            <AlertDialogDescription>
              O cliente "{sel?.nome_fantasia || sel?.razao_social}" vai para a
              lixeira e pode ser restaurado depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => sel && deleteMut.mutate(sel.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ImportDialog open={dlgImport} onOpenChange={setDlgImport}>
        <ImportDialogContent className="max-w-lg">
          <ImportDialogHeader>
            <ImportDialogTitle>Importar Clientes via CSV</ImportDialogTitle>
          </ImportDialogHeader>
          <CSVImporter
            schema={clienteCSVSchema}
            columns={clienteCSVColumns}
            templateName="clientes_template"
            onImport={async (data) => {
              const rows = (
                data as Array<Record<string, string | null | undefined>>
              ).map((d) => ({
                razao_social: d.razao_social ?? "",

                nome_fantasia: d.nome_fantasia || null,
                cnpj: d.cnpj || null,
                endereco_completo: d.endereco_completo ?? "",

                cidade: d.cidade || null,
                estado: d.estado || null,
                cep: d.cep || null,
                contato_nome: d.contato_nome || null,
                contato_email: d.contato_email || null,
                contato_telefone: d.contato_telefone || null,
              }));
              const { error } = await supabase.from("clientes").insert(rows);
              if (error) throw error;
              qc.invalidateQueries({ queryKey: ["clientes"] });
              toast.success(`${rows.length} clientes importados!`);
              setDlgImport(false);
            }}
          />
        </ImportDialogContent>
      </ImportDialog>
    </>
  );
}
