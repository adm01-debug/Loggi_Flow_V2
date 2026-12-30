/* eslint-disable max-lines */
import { FormFields } from "./TransportadorasForm";
import { emptyForm } from "./TransportadorasForm.schema";
import type { NonApiChannel } from "./TransportadorasForm.schema";
import { useState, useMemo, useRef, useCallback } from "react";
import { SortIcon } from "@/components/common/SortIcon";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Plus,
  Truck,
  MoreVertical,
  Phone,
  Mail,
  MapPin,
  Star,
  CheckCircle2,
  XCircle,
  Edit,
  Trash2,
  TrendingUp,
  Download,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/ui/use-toast";
import { useExport } from "@/hooks/common/useExport";
import { useFocoPrimeiraFalha } from "@/hooks/common/useFocoPrimeiraFalha";
import {
  mensagemDeValidacao,
  transportadoraCadastroSchema,
  validateForm,
} from "@/lib/validations";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NormalizationConfig } from "@/components/transportadoras/NormalizationMapping";

import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { OnboardingTooltip } from "@/components/onboarding/OnboardingTooltip";
import { EmptyStateGuide } from "@/components/common/EmptyStateGuide";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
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
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { cn } from "@/lib/utils";
import { CardGridSkeleton } from "@/components/ui/skeletons";
import { assertAtualizou, assertGravou } from "@/lib/conflitoVersao";
import { descreverFalha } from "@/lib/mensagensErro";

interface NonApiConfig {
  type: NonApiChannel;
  template: string;
  recipient: string;
  portal_url: string;
  portal_user: string;
  normalization: NormalizationConfig;
}
interface CoverageDetails {
  states: string[];
  cities: string[];
}

interface Transportadora {
  id: string;
  razao_social: string;
  nome_fantasia: string;
  cnpj: string | null;
  contato_comercial: string | null;
  email_comercial: string | null;
  whatsapp_operacional: string | null;
  url_rastreamento: string | null;
  regioes_atendidas: string[] | null;
  homologada: boolean | null;
  /** Desde quando esta homologada. Estampada ao ligar a homologacao. */
  data_homologacao?: string | null;
  observacoes: string | null;
  created_at: string;
  total_entregas?: number;
  entregas_sucesso?: number;
  score_performance?: number | null;
  prazo_medio_dias?: number | null;
  api_disponivel?: boolean | null;
  non_api_config?: NonApiConfig | null;
  coverage_details?: CoverageDetails | null;
  /** Travamento otimista (ficha 01-05). Nula em linha antiga: filtro omitido. */
  version?: number | null;
}

// A lista traz so as colunas que a tela mostra. `select *` levava
// `credentials` e `credentials_cifradas` (a credencial cifrada) para qualquer
// usuario logado; a lista de chaves vem da RPC transportadora_credenciais_chaves.
const TRANSPORTADORA_LISTA_COLUNAS =
  "id, razao_social, cnpj, nome_fantasia, contato_comercial, email_comercial, " +
  "whatsapp_operacional, regioes_atendidas, prazo_medio_dias, api_disponivel, " +
  "url_rastreamento, homologada, data_homologacao, score_performance, observacoes, " +
  "created_at, updated_at, deleted_at, codigo_integracao, rank, filial, version, " +
  "fator_cubagem, modal_padrao, tipo_frete_padrao, non_api_config, homologacao_origem, " +
  "homologacao_validade, homologacao_singu_id, coverage_details";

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

const filterConfig: FilterConfig<Transportadora> = {
  search: { fields: ["nome_fantasia", "razao_social", "cnpj"] },
};

export default function Transportadoras() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { exportToCSV, exportToJSON } = useExport();
  // Etapa 065: criar e editar moram na URL (?nova-transportadora / ?transportadora), entao o
  // Voltar fecha o modal, Atualizar reabre e o link do formulario pode ser colado.
  const {
    isOpen: dialogOpen,
    open: setDialogOpen,
    close: setDialogOpenFechar,
  } = useDialogQueryParam("nova-transportadora");
  const {
    isOpen: editDialog,
    open: setEditDialog,
    close: setEditDialogFechar,
  } = useDialogQueryParam("transportadora");
  const [selected, setSelected] = useState<Transportadora | null>(null);
  // Etapa 084: o modal abre pela URL (?nova-transportadora), sem passar pelo
  // DialogTrigger. Sem guardar o gatilho a mao, o Radix devolve o foco ao <body>
  // ao fechar; aqui ele volta para o botao "Nova".
  const gatilhoNovaRef = useRef<HTMLButtonElement>(null);
  const devolverFoco = useCallback(() => gatilhoNovaRef.current?.focus(), []);
  const [form, setForm] = useState(emptyForm);
  // Etapa 076: Esc e clique fora s\u00f3 abandonam o formul\u00e1rio depois de confirmar.
  const { confirm } = useConfirm();
  const formSujo = JSON.stringify(form) !== JSON.stringify(emptyForm);
  const guardNova = useDirtyDialogGuard({
    isDirty: formSujo && dialogOpen,
    confirm,
    onConfirmClose: setDialogOpenFechar,
  });
  const guardEditar = useDirtyDialogGuard({
    isDirty: formSujo && editDialog,
    confirm,
    onConfirmClose: setEditDialogFechar,
  });
  const [estadoFilter, setEstadoFilter] = useState("");
  const [ativaFilter, setAtivaFilter] = useState("");

  const {
    data: list = [],
    isLoading: loading,
    isError,
    error,
  } = useQuery({
    queryKey: ["transportadoras-list"],
    queryFn: async () => {
      // Parallel fetch for transportadoras and their performance stats
      const [tRes, statsRes] = await Promise.all([
        // `select *` trazia `credentials_cifradas` para qualquer usuario logado
        // (coluna bytea com a credencial cifrada). A tela nao usa essa coluna:
        // a lista de chaves vem da RPC transportadora_credenciais_chaves.
        supabase
          .from("transportadoras_publicas")
          .select(TRANSPORTADORA_LISTA_COLUNAS)
          .is("deleted_at", null)
          .order("nome_fantasia")
          .limit(500),
        supabase.rpc("get_carrier_performance_stats"),
      ]);

      if (tRes.error) throw tRes.error;

      // O select por colunas deixa o tipo generico (`GenericStringError`):
      // a forma real e conferida no cast final para `Transportadora[]`.
      const transportadoras = (tRes.data || []) as unknown as Array<{
        id: string;
        [k: string]: unknown;
      }>;
      const stats = statsRes.data || [];

      // Enriched data with stats from RPC
      return transportadoras.map((t) => {
        const tStats = (
          stats as Array<{
            transportadora_id: string;
            total_entregas?: number;
            entregas_no_prazo?: number;
            score_performance?: number | null;
          }>
        ).find((s) => s.transportadora_id === t.id);
        return {
          ...t,
          total_entregas: Number(tStats?.total_entregas || 0),
          entregas_sucesso: Number(tStats?.entregas_no_prazo || 0),
        };
      }) as unknown as Transportadora[];
    },
    staleTime: QUERY_STALE_TIME.STATIC,
  });

  // Apply custom filters
  const filteredByCustom = useMemo(
    () =>
      list.filter((t) => {
        if (estadoFilter && !t.regioes_atendidas?.includes(estadoFilter))
          return false;
        if (ativaFilter === "sim" && !t.homologada) return false;
        if (ativaFilter === "nao" && t.homologada) return false;
        return true;
      }),
    [list, estadoFilter, ativaFilter],
  );

  const { filteredData, filters, setSearch, clearFilters, hasActiveFilters } =
    useFiltersNaUrl(filteredByCustom, filterConfig);
  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    filteredData,
    { defaultKey: "nome_fantasia", defaultDirection: "asc" },
  );
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 12 });
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["transportadoras-list"] });

  // `transportadoraSchema` (src/lib/validations.ts) tem nomes de campo que esta
  // tela nunca teve; o formulario aceitava CNPJ com digito errado, e-mail,
  // WhatsApp e URL invalidos sem nenhum aviso. O envio agora passa pelo
  // `transportadoraCadastroSchema` antes de gravar.
  const focarPrimeiraFalha = useFocoPrimeiraFalha();
  const [erroValidacao, setErroValidacao] = useState<{
    message: string;
  } | null>(null);

  const comValidacao = (caixaId: string, gravar: () => void) => {
    const conferido = validateForm(transportadoraCadastroSchema, form);
    if (!conferido.success) {
      setErroValidacao({ message: mensagemDeValidacao(conferido.errors) });
      const caixa = document.getElementById(caixaId);
      if (!focarPrimeiraFalha(caixa)) caixa?.querySelector("input")?.focus();
      return;
    }
    setErroValidacao(null);
    gravar();
  };

  const salvarNovaTransportadora = () =>
    comValidacao("form-nova-transportadora", () => insertMutation.mutate());

  const salvarEdicaoTransportadora = () =>
    selected
      ? comValidacao("form-editar-transportadora", () =>
          updateMutation.mutate(),
        )
      : // Sem transportadora carregada o erro real e a falta de selecao, que o
        // proprio mutation avisa; validar o formulario vazio esconderia isso.
        updateMutation.mutate();

  // `score_performance`, `prazo_medio_dias` e `api_disponivel` decidem a
  // recomendacao de transportadora e o canal da cotacao, e nenhuma tela os
  // gravava: as transportadoras seguiam com a nota de semente. Campo em branco
  // mantem o que o banco decide (nota 0, que a recomendacao ja trata como
  // padrao, e prazo nulo), em vez de inventar numero.
  const notaParaBanco = () => {
    if (form.score_performance === "") return 0;
    const n = Math.round(Number(form.score_performance));
    if (!Number.isFinite(n)) return 0;
    return Math.min(100, Math.max(0, n));
  };
  const prazoParaBanco = () => {
    if (form.prazo_medio_dias === "") return null;
    const n = Math.round(Number(form.prazo_medio_dias));
    if (!Number.isFinite(n)) return null;
    return Math.max(0, n);
  };

  const insertMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("transportadoras").insert({
        razao_social: form.razao_social,
        nome_fantasia: form.nome_fantasia,
        cnpj: form.cnpj || "",
        contato_comercial: form.contato_comercial || "",
        email_comercial: form.email_comercial || "",
        whatsapp_operacional: form.whatsapp_operacional,
        url_rastreamento: form.url_rastreamento,
        observacoes: form.observacoes,
        homologada: form.homologada,
        score_performance: notaParaBanco(),
        prazo_medio_dias: prazoParaBanco(),
        api_disponivel: form.api_disponivel,
        non_api_config: form.non_api_config,
        coverage_details: form.coverage_details,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Sucesso", description: "Transportadora cadastrada!" });
      setDialogOpenFechar();
      setForm(emptyForm);
      invalidate();
    },
    onError: (error: Error) =>
      toast({
        title: `Não foi possível cadastrar a transportadora`,
        description: descreverFalha(error),
        variant: "destructive",
      }),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!selected) {
        throw new Error("Nenhuma transportadora selecionada para editar.");
      }
      // `data_homologacao` so tinha o default `now()` do insert: dizia quando a
      // transportadora foi cadastrada, nao desde quando esta homologada. Ao
      // ligar a homologacao, estampa a data; desligar preserva o historico.
      const virouHomologada = form.homologada && !selected.homologada;
      // Travamento otimista (ficha 01-05): este formulário reescreve o cadastro
      // inteiro — sem conferir a versão, salvar apagava em silêncio a edição de
      // outro usuário. `version` nula (linha anterior à coluna) segue sem filtro.
      const consulta = supabase
        .from("transportadoras")
        .update(
          {
            razao_social: form.razao_social,
            nome_fantasia: form.nome_fantasia,
            cnpj: form.cnpj || "",
            contato_comercial: form.contato_comercial || "",
            email_comercial: form.email_comercial || "",
            whatsapp_operacional: form.whatsapp_operacional,
            url_rastreamento: form.url_rastreamento,
            observacoes: form.observacoes,
            homologada: form.homologada,
            ...(virouHomologada
              ? { data_homologacao: new Date().toISOString() }
              : {}),
            score_performance: notaParaBanco(),
            prazo_medio_dias: prazoParaBanco(),
            api_disponivel: form.api_disponivel,
            non_api_config: form.non_api_config,
            coverage_details: form.coverage_details,
          },
          { count: "exact" },
        )
        .eq("id", selected.id);
      const { error, count } =
        selected.version == null
          ? await consulta
          : await consulta.eq("version", selected.version);
      if (error) throw error;
      assertAtualizou(count);
    },
    onSuccess: () => {
      toast({ title: "Sucesso", description: "Atualizado!" });
      setEditDialogFechar();
      invalidate();
    },
    onError: (error: Error) =>
      toast({
        title: `Não foi possível atualizar a transportadora`,
        description: descreverFalha(error),
        variant: "destructive",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      // UPDATE de transportadoras é só para admin: sem `count` o RLS que esconde
      // a linha responde sem erro e a tela avisava "Excluído!" sem excluir.
      const { error, count } = await supabase
        .from("transportadoras")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Excluir a transportadora");
    },
    onSuccess: () => {
      toast({ title: "Sucesso", description: "Excluído!" });
      setDeleteTarget(null);
      invalidate();
    },
    onError: (error: Error) => {
      toast({
        title: `Não foi possível excluir a transportadora`,
        description: descreverFalha(error),
        variant: "destructive",
      });
      setDeleteTarget(null);
    },
  });

  const bulkToggleMutation = useMutation({
    mutationFn: async ({
      ids,
      homologada,
    }: {
      ids: string[];
      homologada: boolean;
    }) => {
      // Ao ligar, estampa `data_homologacao` apenas nas que ainda nao estavam
      // homologadas, para nao reescrever a data de quem ja era.
      // `count` evita o falso sucesso quando o RLS (UPDATE só admin) esconde as
      // linhas. Ao ligar, zero linha só é erro se a tela mostrava alguma ainda
      // não homologada (o filtro exclui as que já eram).
      const { error, count } = homologada
        ? await supabase
            .from("transportadoras")
            .update(
              {
                homologada: true,
                data_homologacao: new Date().toISOString(),
              },
              { count: "exact" },
            )
            .in("id", ids)
            .not("homologada", "is", true)
        : await supabase
            .from("transportadoras")
            .update({ homologada: false }, { count: "exact" })
            .in("id", ids);
      if (error) throw error;
      const esperavaGravar =
        !homologada || list.some((t) => ids.includes(t.id) && !t.homologada);
      if (esperavaGravar) {
        assertGravou(
          count,
          homologada
            ? "Ativar as transportadoras"
            : "Desativar as transportadoras",
        );
      }
      return { ids, homologada };
    },
    onSuccess: ({ ids, homologada }) => {
      toast({
        title: "Sucesso",
        description: `${ids.length} transportadora(s) ${homologada ? "ativada(s)" : "desativada(s)"}!`,
      });
      clearSelection();
      invalidate();
    },
    onError: (error: Error) =>
      toast({
        title: `Não foi possível alterar a homologação das transportadoras`,
        description: descreverFalha(error),
        variant: "destructive",
      }),
  });

  const openEdit = (t: Transportadora) => {
    setSelected(t);
    setForm({
      razao_social: t.razao_social,
      nome_fantasia: t.nome_fantasia,
      cnpj: t.cnpj || "",
      contato_comercial: t.contato_comercial || "",
      email_comercial: t.email_comercial || "",
      whatsapp_operacional: t.whatsapp_operacional || "",
      url_rastreamento: t.url_rastreamento || "",
      observacoes: t.observacoes || "",
      homologada: t.homologada ?? true,
      score_performance:
        t.score_performance == null ? "" : String(t.score_performance),
      prazo_medio_dias:
        t.prazo_medio_dias == null ? "" : String(t.prazo_medio_dias),
      api_disponivel: t.api_disponivel ?? false,
      non_api_config: t.non_api_config || emptyForm.non_api_config,
      coverage_details: t.coverage_details || emptyForm.coverage_details,
    });
    setEditDialog("editar");
  };

  const handleClearFilters = () => {
    clearFilters();
    setEstadoFilter("");
    setAtivaFilter("");
  };

  const stats = {
    total: list.length,
    ativas: list.filter((t) => t.homologada).length,
    entregas: list.reduce((a, t) => a + (t.total_entregas || 0), 0),
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar transportadoras"
          detail={
            error?.message ||
            "Não foi possível carregar as transportadoras. Tente novamente."
          }
          onRetry={() => window.location.reload()}
          error={error}
        />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8 max-w-[1600px] mx-auto pb-12 p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                  <Truck className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="drop-shadow-2xl">Gestão Malha</span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                      Fleet_Matrix_Active
                    </span>
                  </div>
                  <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                    SMART CARRIERS • MULTI-API SYNC
                  </span>
                </div>
              </div>
            </h1>
          </div>
        </div>
        <div className="flex gap-3 animate-in slide-in-from-right-6 duration-700 ease-out-expo">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="lg"
                className="h-12 px-6 rounded-xl border-2 font-bold uppercase tracking-widest text-xs gap-2 hover:bg-primary/5 transition-all"
                aria-label="Exportar transportadoras"
              >
                <Download className="w-4 h-4" />{" "}
                <span className="hidden sm:inline">Exportar</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-black/95 border-white/10 backdrop-blur-xl">
              <DropdownMenuItem
                onClick={() =>
                  exportToCSV(list as unknown as Record<string, unknown>[], {
                    filename: "transportadoras",
                  })
                }
                className="font-black uppercase tracking-widest text-xs"
              >
                CSV
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  exportToJSON(list as unknown as Record<string, unknown>[], {
                    filename: "transportadoras",
                  })
                }
                className="font-black uppercase tracking-widest text-xs"
              >
                JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <OnboardingTooltip
            id="transportadoras-nova-btn"
            title="Cadastre uma transportadora"
            description="Adicione transportadoras parceiras para gerenciar seus fretes. Compare performance e custos entre elas."
            position="left"
          >
            <Dialog
              open={dialogOpen}
              onOpenChange={(open) =>
                open ? setDialogOpen() : setDialogOpenFechar()
              }
            >
              <DialogTrigger asChild>
                <Button
                  ref={gatilhoNovaRef}
                  size="lg"
                  className="h-12 px-8 rounded-xl font-black uppercase tracking-widest text-xs gap-2 bg-gradient-to-r from-primary via-primary/90 to-primary/80 shadow-xl shadow-primary/20 hover:scale-[1.03] transition-all"
                >
                  <Plus className="w-5 h-5" /> Nova
                </Button>
              </DialogTrigger>
              <DialogContent
                id="form-nova-transportadora"
                {...guardNova}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  devolverFoco();
                }}
                className="max-w-2xl max-h-[90vh] overflow-y-auto bg-black/95 border-white/10 backdrop-blur-xl rounded-[2.5rem]"
              >
                <DialogHeader>
                  <DialogTitle className="font-black text-2xl tracking-tighter uppercase italic text-white">
                    Nova Transportadora
                  </DialogTitle>
                </DialogHeader>
                <FormErrorAlert
                  error={erroValidacao}
                  title="Corrija os campos antes de cadastrar"
                />
                <FormFields form={form} setForm={setForm} selected={selected} />
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setDialogOpenFechar()}
                    className="rounded-xl border-2 font-black uppercase tracking-widest text-xs"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={salvarNovaTransportadora}
                    disabled={
                      !form.razao_social ||
                      !form.nome_fantasia ||
                      insertMutation.isPending
                    }
                    className="rounded-xl font-black uppercase tracking-widest text-xs bg-primary text-white"
                  >
                    {insertMutation.isPending ? (
                      <Loader2 className="w-3 h-3 animate-spin mr-1" />
                    ) : null}
                    Cadastrar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </OnboardingTooltip>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 animate-in fade-in duration-1000 delay-200">
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <Truck className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums">
                {stats.total}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Total Parceiros
            </p>
          </div>
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-success/10 text-success group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums text-success">
                {stats.ativas}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Ativas_Grid
            </p>
          </div>
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1 col-span-2">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-info/10 text-info group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <TrendingUp className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums text-info">
                {stats.entregas}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Movimentação Total_Node
            </p>
          </div>
        </div>

        <FilterBar
          search={filters.search}
          onSearchChange={setSearch}
          searchPlaceholder="Buscar..."
          extraFilters={[
            {
              key: "estado",
              label: "Estado",
              value: estadoFilter,
              options: UFS.map((uf) => ({ value: uf, label: uf })),
              onChange: (v) => setEstadoFilter(v),
            },
            {
              key: "ativa",
              label: "Status",
              value: ativaFilter,
              options: [
                { value: "sim", label: "Ativas" },
                { value: "nao", label: "Inativas" },
              ],
              onChange: (v) => setAtivaFilter(v),
            },
          ]}
          onClearFilters={handleClearFilters}
          hasActiveFilters={hasActiveFilters || !!estadoFilter || !!ativaFilter}
          totalFiltered={sortedData.length}
          totalOriginal={list.length}
        />

        <div className="flex items-center gap-2 text-sm overflow-x-auto pb-1 scrollbar-none">
          <span className="text-muted-foreground shrink-0">Ordenar:</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleSort("nome_fantasia")}
            className="gap-1 shrink-0"
          >
            Nome <SortIcon dir={getSortDirection("nome_fantasia")} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleSort("score_performance")}
            className="gap-1 shrink-0"
          >
            Score <SortIcon dir={getSortDirection("score_performance")} />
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
                onClick: (ids) =>
                  bulkToggleMutation.mutate({ ids, homologada: true }),
              },
              {
                id: "desativar",
                label: "Desativar",
                icon: XCircle,
                variant: "destructive",
                onClick: (ids) =>
                  bulkToggleMutation.mutate({ ids, homologada: false }),
              },
            ]}
          />
        )}

        {loading && <CardGridSkeleton count={6} className="lg:grid-cols-2 xl:grid-cols-3" />}

        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {pagination.paginatedData.map((t, i) => (
              <div key={t.id} className="pb-4">
                <div
                  className={cn(
                    "group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-card to-card/95 border-none shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all cursor-pointer p-8",
                    isSelected(t.id) ? "ring-2 ring-primary" : "",
                  )}
                >
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      <div className="relative group/check">
                        <Checkbox
                          checked={isSelected(t.id)}
                          onCheckedChange={() => toggle(t.id)}
                          aria-label={`Selecionar ${t.nome_fantasia || t.razao_social}`}
                          className="w-6 h-6 rounded-lg border-2 border-white/20"
                        />
                      </div>
                      <div
                        className={cn(
                          "p-4 rounded-2xl transition-all shadow-inner group-hover:scale-110 duration-500 shrink-0",
                          t.homologada
                            ? "bg-success/15 text-success"
                            : "bg-muted/20 text-muted-foreground",
                        )}
                      >
                        <Truck className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          title={t.nome_fantasia}
                          className="font-black text-xl tracking-tighter uppercase italic truncate text-white"
                        >
                          {t.nome_fantasia}
                        </p>
                        <p
                          title={t.razao_social}
                          className="text-xs text-muted-foreground font-black uppercase tracking-[0.2em] mt-0.5 truncate"
                        >
                          {t.razao_social}
                        </p>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ações de ${t.nome_fantasia || t.razao_social}`}
                          className="h-10 w-10 shrink-0 rounded-xl hover:bg-white/5"
                        >
                          <MoreVertical
                            className="w-5 h-5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="bg-black/95 border-white/10 backdrop-blur-xl"
                      >
                        <DropdownMenuItem
                          onClick={() => openEdit(t)}
                          className="font-black uppercase tracking-widest text-xs gap-2"
                        >
                          <Edit className="w-4 h-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive font-black uppercase tracking-widest text-xs gap-2"
                          onClick={() => setDeleteTarget(t.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                          Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="grid grid-cols-1 gap-3 mb-8">
                    {t.contato_comercial && (
                      <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                        <div className="p-2 rounded-lg bg-background shadow-sm">
                          <Phone className="w-3.5 h-3.5 text-primary" />
                        </div>
                        <span className="uppercase text-xs tracking-tight">
                          {t.contato_comercial}
                        </span>
                      </div>
                    )}
                    {t.email_comercial && (
                      <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                        <div className="p-2 rounded-lg bg-background shadow-sm">
                          <Mail className="w-3.5 h-3.5 text-primary" />
                        </div>
                        <span className="uppercase text-xs tracking-tight lowercase">
                          {t.email_comercial}
                        </span>
                      </div>
                    )}
                    {t.homologada && t.data_homologacao && (
                      <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                        <div className="p-2 rounded-lg bg-background shadow-sm">
                          <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                        </div>
                        <span className="uppercase text-xs tracking-tight">
                          Homologada desde{" "}
                          {new Date(t.data_homologacao).toLocaleDateString(
                            "pt-BR",
                          )}
                        </span>
                      </div>
                    )}
                    {(t.regioes_atendidas || t.coverage_details?.states) && (
                      <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                        <div className="p-2 rounded-lg bg-background shadow-sm">
                          <MapPin className="w-3.5 h-3.5 text-primary" />
                        </div>
                        <span className="uppercase text-xs tracking-tight">
                          {(
                            t.coverage_details?.states ||
                            t.regioes_atendidas ||
                            []
                          )
                            .slice(0, 3)
                            .join(", ")}
                          {(t.coverage_details?.states?.length ||
                            t.regioes_atendidas?.length ||
                            0) > 3 &&
                            ` +${(t.coverage_details?.states?.length || t.regioes_atendidas?.length || 0) - 3}`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-6 border-t border-white/5">
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={cn(
                            "w-4 h-4 transition-all duration-700",
                            s <= (t.score_performance || 0) / 20
                              ? "text-yellow-400 fill-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]"
                              : "text-white/10",
                          )}
                        />
                      ))}
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "px-4 py-1.5 font-black uppercase tracking-widest text-xs rounded-xl shadow-sm",
                        t.homologada
                          ? "bg-success/15 text-success border-success/30"
                          : "bg-muted/20 text-muted-foreground border-white/10",
                      )}
                    >
                      {t.homologada ? "ACTIVE_NODE" : "OFFLINE"}
                    </Badge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && sortedData.length === 0 && (
          <EmptyStateGuide
            icon={Truck}
            title="Nenhuma transportadora"
            description="Sem transportadora não há cotação nem despacho. A base vem sincronizada do Singu."
            link={{
              label: "Rotas por transportadora",
              to: "/rotas-transportadoras",
            }}
          />
        )}

        {!loading && sortedData.length > 0 && (
          <Pagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            totalItems={sortedData.length}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            pageSizeOptions={[12, 24, 48]}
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
      </div>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Transportadora</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Isso excluirá permanentemente o
              registro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deleteTarget && deleteMutation.mutate(deleteTarget)
              }
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin mr-1" />
              ) : null}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={editDialog}
        onOpenChange={(open) =>
          open ? setEditDialog() : setEditDialogFechar()
        }
      >
        <DialogContent
          id="form-editar-transportadora"
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
          {...guardEditar}
        >
          <DialogHeader>
            <DialogTitle>Editar Transportadora</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de salvar"
          />
          <FormErrorAlert
            error={updateMutation.error}
            title="Não foi possível salvar a transportadora"
            onRetry={() => updateMutation.mutate()}
            retrying={updateMutation.isPending}
          />
          <FormFields form={form} setForm={setForm} selected={selected} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogFechar()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarEdicaoTransportadora}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin mr-1" />
              ) : null}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
