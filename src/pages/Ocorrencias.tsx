/* eslint-disable max-lines */
import { useState, useEffect, useMemo } from "react";
import { VirtualizedList } from "@/components/common/VirtualizedList";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorState } from "@/components/common/ErrorState";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import { useFocoPrimeiraFalha } from "@/hooks/common/useFocoPrimeiraFalha";
import {
  mensagemDeValidacao,
  ocorrenciaSchema,
  validateForm,
} from "@/lib/validations";
import { SortIcon } from "@/components/common/SortIcon";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useAcoesDeListagem } from "@/hooks/ui/useAcoesDeListagem";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { m } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { enfileirar } from "@/lib/filaPendencias";
import {
  AlertTriangle,
  Plus,
  MoreVertical,
  Eye,
  Edit,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  FileText,
  Package,
  Send,
  Calendar,
  MessageSquare,
  Camera,
  Trash2,
  ArrowRight,
  Timer,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { format } from "date-fns";
import { ehCritica } from "@/lib/ocorrencias/criticidade";
import {
  MARCA_FECHAMENTO,
  posicaoDoSac,
  passoDaOcorrencia,
} from "@/lib/ocorrencias/acoes";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { ProximoPasso } from "@/components/ocorrencias/ProximoPasso";
import { FotosDaOcorrencia } from "@/components/ocorrencias/FotosDaOcorrencia";
import { AcoesDeContato } from "@/components/ocorrencias/AcoesDeContato";
import { ScannerButton } from "@/components/scanner/ScannerButton";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import { CommentSection } from "@/components/common/CommentSection";
import { ImageUploader } from "@/components/common/ImageUploader";
import { Timeline } from "@/components/common/Timeline";
import { EmptyStateGuide } from "@/components/common/EmptyStateGuide";
import { DetailDialog } from "@/components/common/DetailDialog";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { useComments } from "@/hooks/common/useComments";
import { useImageUpload } from "@/hooks/data/useImageUpload";
import { useEntityHistory } from "@/hooks/security/useEntityHistory";
import { useAuth } from "@/hooks/auth/useAuth";
import { useExcluirOcorrencia } from "@/hooks/logistics/useExcluirOcorrencia";
import { usePerfisResponsaveis } from "@/hooks/logistics/useResponsavelOcorrencia";
import { ResponsavelDialog } from "@/components/ocorrencias/ResponsavelDialog";
import {
  rotuloDoResponsavel,
  temColunaResponsavel,
} from "@/lib/ocorrencias/responsavel";
import { assertGravou } from "@/lib/conflitoVersao";
import { ListItemSkeleton } from "@/components/ui/skeletons";

const SELECT_OCORRENCIA =
  "*, coleta:coletas(numero_coleta), entrega:entregas(numero_entrega, nf_remessa, chave_nfe, codigo_rastreamento, endereco_entrega, volumes, peso_kg, valor_nf, transportadora_id, transportadoras(whatsapp_operacional))";

interface Ocorrencia {
  id: string;
  tipo_ocorrencia: string;
  descricao: string | null;
  acao_tomada: string | null;
  prioridade: "baixa" | "media" | "alta" | "critica";
  resolvida: boolean | null;
  data_resolucao: string | null;
  created_at: string;
  coleta_id: string | null;
  entrega_id: string | null;
  fotos_urls: string[] | null;
  /** Ausente enquanto a migration do responsável não for aplicada. */
  responsavel_id?: string | null;
  coleta?: { numero_coleta: string } | null;
  entrega?: {
    numero_entrega: string;
    nf_remessa?: string | null;
    chave_nfe?: string | null;
    codigo_rastreamento?: string | null;
    endereco_entrega?: string | null;
    volumes?: number | null;
    peso_kg?: number | null;
    valor_nf?: number | null;
    transportadora_id?: string | null;
    transportadoras?: { whatsapp_operacional?: string | null } | null;
  } | null;
}

const TIPOS = [
  { value: "atraso", label: "Atraso na Entrega", icon: Clock },
  { value: "avaria", label: "Avaria/Dano", icon: AlertTriangle },
  { value: "extravio", label: "Extravio", icon: Package },
  {
    value: "endereco_incorreto",
    label: "Endereço Incorreto",
    icon: AlertCircle,
  },
  { value: "ausente", label: "Destinatário Ausente", icon: AlertCircle },
  { value: "recusa", label: "Recusa de Recebimento", icon: AlertCircle },
  { value: "devolucao", label: "Devolução ao Remetente", icon: Send },
  { value: "documentacao", label: "Problema Documentação", icon: FileText },
  { value: "outros", label: "Outros", icon: MessageSquare },
];

const filterConfig: FilterConfig<Ocorrencia> = {
  search: {
    fields: ["tipo_ocorrencia", "descricao", "acao_tomada"],
  },
};

const emptyForm = {
  tipo_ocorrencia: "",
  descricao: "",
  acao_tomada: "",
  coleta_id: "",
  entrega_id: "",
};

export default function Ocorrencias() {
  const qc = useQueryClient();
  // Etapa 067: os modais moram na URL (?nova-ocorrencia / ?ocorrencia).
  const dlgNovo = useDialogQueryParam("nova-ocorrencia");
  useAcoesDeListagem({
    novo: () => {
      setForm(emptyForm);
      setUploadedPhotos([]);
      dlgNovo.open();
    },
  });
  const dlgEditar = useDialogQueryParam("ocorrencia");
  const dlgCreate = dlgNovo.isOpen;
  const dlgEdit = dlgEditar.isOpen;

  // `ocorrenciaSchema` (src/lib/validations.ts) existia sem consumidor: so o
  // botao desabilitado com o tipo vazio barrava algo. Agora o envio confere o
  // schema inteiro (tipo obrigatorio e coleta/entrega com id valido), tambem
  // antes de enfileirar offline.
  const focarPrimeiraFalha = useFocoPrimeiraFalha();
  const [erroValidacao, setErroValidacao] = useState<{
    message: string;
  } | null>(null);

  const comValidacao = (caixaId: string, gravar: () => void) => {
    const conferido = validateForm(ocorrenciaSchema, {
      ...form,
      coleta_id: form.coleta_id || undefined,
      entrega_id: form.entrega_id || undefined,
    });
    if (!conferido.success) {
      setErroValidacao({ message: mensagemDeValidacao(conferido.errors) });
      const caixa = document.getElementById(caixaId);
      if (!focarPrimeiraFalha(caixa)) caixa?.querySelector("input")?.focus();
      return;
    }
    setErroValidacao(null);
    gravar();
  };

  const salvarNovaOcorrencia = () =>
    comValidacao("form-nova-ocorrencia", () =>
      createMut.mutate({ ...form, fotos_urls: uploadedPhotos }),
    );

  const salvarEdicaoOcorrencia = () =>
    comValidacao("form-editar-ocorrencia", () => {
      if (!sel) return;
      updateMut.mutate({
        id: sel.id,
        d: {
          ...form,
          fotos_urls: uploadedPhotos,
          resolvida: sel.resolvida ?? false,
        },
      });
    });
  const [sel, setSel] = useState<Ocorrencia | null>(null);
  // Etapa 070: a ficha da ocorrencia mora na URL (/ocorrencias/:id), entao o
  // link pode ser colado no chat e o Voltar fecha a ficha.
  const { id: idOcorrencia } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  // Etapa 076: Esc e clique fora só abandonam a ocorrência depois de confirmar.
  const { confirm } = useConfirm();
  const { user, isAdmin } = useAuth();
  const excluirMut = useExcluirOcorrencia();
  const formSujo = JSON.stringify(form) !== JSON.stringify(emptyForm);
  const guardNovo = useDirtyDialogGuard({
    isDirty: formSujo && dlgCreate,
    confirm,
    onConfirmClose: () => dlgNovo.close(),
  });
  const guardEditar = useDirtyDialogGuard({
    isDirty: formSujo && dlgEdit,
    confirm,
    onConfirmClose: () => dlgEditar.close(),
  });
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [tipoFilter, setTipoFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [somenteMinhas, setSomenteMinhas] = useState(false);
  const [alvoResponsavel, setAlvoResponsavel] = useState<Ocorrencia | null>(
    null,
  );

  // Link direto para /ocorrencias/:id: a ficha abre direto.
  useEffect(() => {
    if (!idOcorrencia || sel?.id === idOcorrencia) return;
    supabase
      .from("ocorrencias")
      .select(SELECT_OCORRENCIA)
      .eq("id", idOcorrencia)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSel(data as unknown as Ocorrencia);
      });
  }, [idOcorrencia, sel]);

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["ocorrencias"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ocorrencias")
        .select(SELECT_OCORRENCIA)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as Ocorrencia[];
    },
  });

  const { data: coletas = [] } = useQuery({
    queryKey: ["coletas-select"],
    queryFn: async () => {
      const { data } = await supabase
        .from("coletas")
        .select("id, numero_coleta")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
  });
  const { data: entregas = [] } = useQuery({
    queryKey: ["entregas-select"],
    queryFn: async () => {
      const { data } = await supabase
        .from("entregas")
        .select("id, numero_entrega")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
  });

  const responsavelDisponivel = list.some(temColunaResponsavel);
  const semColunaResponsavel = list.length > 0 && !responsavelDisponivel;
  const { nomes: nomesResponsaveis } = usePerfisResponsaveis(
    isAdmin && responsavelDisponivel,
  );

  // Apply filters manually
  const filteredByCustom = list.filter((o) => {
    if (tipoFilter && o.tipo_ocorrencia !== tipoFilter) return false;
    if (statusFilter === "pendente" && o.resolvida) return false;
    if (statusFilter === "resolvida" && !o.resolvida) return false;
    if (somenteMinhas && o.responsavel_id !== user?.id) return false;
    return true;
  });

  const { filteredData, filters, setSearch, clearFilters, hasActiveFilters } =
    useFiltersNaUrl(filteredByCustom, filterConfig);
  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    filteredData,
    { defaultKey: "created_at", defaultDirection: "desc" },
  );
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 10 });
  const linhasOcorrencias = useMemo(
    () => pagination.paginatedData.map((o) => [o] as const),
    [pagination.paginatedData],
  );
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);
  const {
    comments,
    newComment,
    setNewComment,
    addComment,
    deleteComment,
    isLoading: commentsLoading,
    isAdding,
    isDeleting,
  } = useComments({ entityType: "ocorrencia", entityId: sel?.id || "" });
  const { uploading } = useImageUpload("ocorrencias-fotos");
  const { history, isLoading: historyLoading } = useEntityHistory({
    entityType: "ocorrencia",
    entityId: sel?.id || "",
  });

  const createMut = useMutation({
    mutationFn: async (d: typeof emptyForm & { fotos_urls?: string[] }) => {
      const registro = {
        tipo_ocorrencia: d.tipo_ocorrencia,
        descricao: d.descricao || null,
        acao_tomada: d.acao_tomada || null,
        coleta_id: d.coleta_id || null,
        entrega_id: d.entrega_id || null,
        fotos_urls: d.fotos_urls || null,
        resolvida: false,
      };
      // Ocorrencia e registrada na rua: sem internet o texto vai para a fila
      // do aparelho e e reenviado ao reconectar (DrenarFilaOffline).
      if (!navigator.onLine) {
        enfileirar("create", "ocorrencias", registro);
        return { offline: true };
      }
      const { error } = await supabase.from("ocorrencias").insert(registro);
      if (error) throw error;
      return { offline: false };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["ocorrencias"] });
      dlgNovo.close();
      setForm(emptyForm);
      setUploadedPhotos([]);
      if (res?.offline) {
        toast.success(
          "Ocorrência salva no aparelho. Ela vai ao servidor quando a internet voltar.",
        );
      } else {
        toast.success("Ocorrência registrada!");
      }
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const updateMut = useMutation({
    mutationFn: async ({
      id,
      d,
    }: {
      id: string;
      d: typeof emptyForm & { resolvida?: boolean; fotos_urls?: string[] };
    }) => {
      const campos = {
        tipo_ocorrencia: d.tipo_ocorrencia,
        descricao: d.descricao || null,
        acao_tomada: d.acao_tomada || null,
        coleta_id: d.coleta_id || null,
        entrega_id: d.entrega_id || null,
        fotos_urls: d.fotos_urls || null,
        resolvida: d.resolvida,
        data_resolucao: d.resolvida ? new Date().toISOString() : null,
      };
      // Edicao feita na rua: sem internet a alteracao vai para a fila do
      // aparelho e e reenviada ao reconectar (DrenarFilaOffline).
      if (!navigator.onLine) {
        enfileirar("update", "ocorrencias", { id, ...campos });
        return { offline: true };
      }
      const { error, count } = await supabase
        .from("ocorrencias")
        .update(campos, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar a ocorrência");
      return { offline: false };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["ocorrencias"] });
      dlgEditar.close();
      setSel(null);
      toast.success(
        res?.offline
          ? "Alteração salva no aparelho. Ela vai ao servidor quando a internet voltar."
          : "Ocorrência atualizada!",
      );
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  const resolveMut = useMutation({
    mutationFn: async (id: string) => {
      const alteracao = {
        resolvida: true,
        data_resolucao: new Date().toISOString(),
      };
      // Resolver na rua sem internet: a fila guarda a alteracao por id.
      if (!navigator.onLine) {
        enfileirar("update", "ocorrencias", { id, ...alteracao });
        return { offline: true };
      }
      const { error, count } = await supabase
        .from("ocorrencias")
        .update(alteracao, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Resolver a ocorrência");
      return { offline: false };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["ocorrencias"] });
      toast.success(
        res?.offline
          ? "Resolução salva no aparelho. Ela vai ao servidor quando a internet voltar."
          : "Resolvida!",
      );
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });
  const bulkResolveMut = useMutation({
    mutationFn: async (ids: string[]) => {
      const alteracao = {
        resolvida: true,
        data_resolucao: new Date().toISOString(),
      };
      // O dreno reenvia update por id, entao cada ocorrencia vira uma operacao.
      if (!navigator.onLine) {
        ids.forEach((id) =>
          enfileirar("update", "ocorrencias", { id, ...alteracao }),
        );
        return { offline: true };
      }
      const { error, count } = await supabase
        .from("ocorrencias")
        .update(alteracao, { count: "exact" })
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Resolver as ocorrências");
      return { offline: false };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["ocorrencias"] });
      clearSelection();
      toast.success(
        res?.offline
          ? "Resoluções salvas no aparelho. Elas vão ao servidor quando a internet voltar."
          : `${selectedIds.length} resolvida(s)!`,
      );
    },
    onError: (e) => toast.error("Erro: " + e.message),
  });

  /**
   * Etapa 095: o proximo passo do tipo em 1 clique. As acoes que dependem de
   * outra tela (reagendar, confirmar endereco, reversa, rastreio) navegam para
   * ela; as que se resolvem na propria ocorrencia abrem a ficha.
   */
  const executarProximoPasso = (o: Ocorrencia) => {
    const passo = passoDaOcorrencia(o.tipo_ocorrencia);
    if (passo.acao === "tratar_manual" || passo.rota === null) {
      setSel(o);
      navigate(`/ocorrencias/${o.id}`);
      return;
    }
    navigate(passo.rota);
  };

  const openEdit = (o: Ocorrencia) => {
    setSel(o);
    setForm({
      tipo_ocorrencia: o.tipo_ocorrencia,
      descricao: o.descricao || "",
      acao_tomada: o.acao_tomada || "",
      coleta_id: o.coleta_id || "",
      entrega_id: o.entrega_id || "",
    });
    setUploadedPhotos(o.fotos_urls || []);
    dlgEditar.open();
  };

  const handleClearFilters = () => {
    clearFilters();
    setTipoFilter("");
    setStatusFilter("");
    setSomenteMinhas(false);
  };

  const handleAddComment = () => {
    if (newComment.trim()) {
      addComment();
    }
  };

  const stats = {
    total: list.length,
    pendentes: list.filter((o) => !o.resolvida).length,
    resolvidas: list.filter((o) => o.resolvida).length,
    hoje: list.filter(
      (o) =>
        format(new Date(o.created_at), "yyyy-MM-dd") ===
        format(new Date(), "yyyy-MM-dd"),
    ).length,
  };
  const getTipoInfo = (tipo: string) =>
    TIPOS.find((t) => t.value === tipo) || { label: tipo, icon: AlertTriangle };

  if (error)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar ocorrências"
          description={
            error?.message ||
            "Não foi possível carregar ocorrências. Tente novamente."
          }
          error={error}
          onRetry={() => refetch()}
        />
      </div>
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ocorrências"
        description="Registre e acompanhe ocorrências"
        icon={AlertTriangle}
        actions={
          <Button
            onClick={() => {
              setForm(emptyForm);
              setUploadedPhotos([]);
              dlgNovo.open();
            }}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            Nova
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <m.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-6 rounded-[2.5rem] bg-gradient-to-br from-destructive/10 to-destructive/5 border border-destructive/20 shadow-xl backdrop-blur-xl group hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-destructive/20">
              <AlertTriangle className="w-6 h-6 text-destructive animate-pulse" />
            </div>
            <Badge
              variant="outline"
              className="text-xs font-black uppercase tracking-widest text-destructive border-destructive/20 italic"
            >
              Ação Imediata
            </Badge>
          </div>
          <p className="text-4xl font-black tracking-tighter italic text-white">
            {stats.total}
          </p>
          <p className="text-xs font-black uppercase tracking-[0.3em] text-destructive/80">
            Total de Ocorrências
          </p>
        </m.div>

        <m.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="p-6 rounded-[2.5rem] bg-gradient-to-br from-amber-500/10 to-amber-500/5 border border-amber-500/20 shadow-xl backdrop-blur-xl group hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-amber-500/20">
              <Clock className="w-6 h-6 text-amber-500" />
            </div>
            <Badge
              variant="outline"
              className="text-xs font-black uppercase tracking-widest text-amber-500 border-amber-500/20 italic"
            >
              SLA em Risco
            </Badge>
          </div>
          <p className="text-4xl font-black tracking-tighter italic text-white">
            {stats.pendentes}
          </p>
          <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-500/80">
            Pendentes de Resolução
          </p>
        </m.div>

        <m.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="p-6 rounded-[2.5rem] bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border border-emerald-500/20 shadow-xl backdrop-blur-xl group hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-emerald-500/20">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
            <Badge
              variant="outline"
              className="text-xs font-black uppercase tracking-widest text-emerald-500 border-emerald-500/20 italic"
            >
              Eficiência
            </Badge>
          </div>
          <p className="text-4xl font-black tracking-tighter italic text-white">
            {stats.resolvidas}
          </p>
          <p className="text-xs font-black uppercase tracking-[0.3em] text-emerald-500/80">
            Ocorrências Sanadas
          </p>
        </m.div>

        <m.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="p-6 rounded-[2.5rem] bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 shadow-xl backdrop-blur-xl group hover:scale-[1.02] transition-all"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-primary/20">
              <Calendar className="w-6 h-6 text-primary" />
            </div>
            <Badge
              variant="outline"
              className="text-xs font-black uppercase tracking-widest text-primary border-primary/20 italic"
            >
              New Today
            </Badge>
          </div>
          <p className="text-4xl font-black tracking-tighter italic text-white">
            {stats.hoje}
          </p>
          <p className="text-xs font-black uppercase tracking-[0.3em] text-primary/80">
            Novos Registros
          </p>
        </m.div>
      </div>

      <FilterBar
        search={filters.search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar..."
        extraFilters={[
          {
            key: "tipo",
            label: "Tipo",
            value: tipoFilter,
            options: TIPOS.map((t) => ({ value: t.value, label: t.label })),
            onChange: (v) => setTipoFilter(v),
          },
          {
            key: "status",
            label: "Status",
            value: statusFilter,
            options: [
              { value: "pendente", label: "Pendentes" },
              { value: "resolvida", label: "Resolvidas" },
            ],
            onChange: (v) => setStatusFilter(v),
          },
        ]}
        onClearFilters={handleClearFilters}
        /* Etapa 166: ler o QR do romaneio/etiqueta cai direto na busca. */
        acoes={
          <ScannerButton
            size="sm"
            variant="ghost"
            showLabel={false}
            className="h-10 w-10 rounded-xl"
            onScan={(result) => setSearch(result.text.trim())}
          />
        }
        hasActiveFilters={
          hasActiveFilters || !!tipoFilter || !!statusFilter || somenteMinhas
        }
        totalFiltered={sortedData.length}
        totalOriginal={list.length}
      />

      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Ordenar:</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("created_at")}
          className="gap-1"
        >
          Data <SortIcon dir={getSortDirection("created_at")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("tipo_ocorrencia")}
          className="gap-1"
        >
          Tipo <SortIcon dir={getSortDirection("tipo_ocorrencia")} />
        </Button>
        {responsavelDisponivel && user && (
          <Button
            variant={somenteMinhas ? "default" : "outline"}
            size="sm"
            aria-pressed={somenteMinhas}
            onClick={() => setSomenteMinhas((v) => !v)}
            className="ml-auto gap-1"
          >
            <UserRound className="w-4 h-4" aria-hidden="true" />
            Minhas ocorrências
          </Button>
        )}
      </div>

      {semColunaResponsavel && (
        <p role="status" className="text-sm text-muted-foreground">
          Responsável por ocorrência indisponível: a atualização do banco de
          dados ainda não foi aplicada. O restante da tela funciona normalmente.
        </p>
      )}

      {selectedIds.length > 0 && (
        <BulkActions
          selectedIds={selectedIds}
          totalCount={pagination.paginatedData.length}
          onClearSelection={clearSelection}
          onSelectAll={selectAll}
          actions={[
            {
              id: "resolve",
              label: "Resolver",
              icon: CheckCircle2,
              onClick: (ids) => bulkResolveMut.mutate(ids),
            },
          ]}
        />
      )}

      {isLoading && (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border/50 bg-card">
              <ListItemSkeleton />
            </div>
          ))}
        </div>
      )}

      {!isLoading && (
        <VirtualizedList
          items={linhasOcorrencias}
          estimateSize={140}
          className="max-h-[70vh] rounded-xl pr-2"
          renderItem={(linha, i) => {
            const o = linha[0];
            const tipoInfo = getTipoInfo(o.tipo_ocorrencia);
            const TipoIcon = tipoInfo.icon;
            const passo = passoDaOcorrencia(o.tipo_ocorrencia);
            const sac = posicaoDoSac({
              tipo: o.tipo_ocorrencia,
              criadaEm: o.created_at,
              resolvidaEm: o.data_resolucao,
            });
            const responsavel = rotuloDoResponsavel(
              o.responsavel_id,
              user?.id,
              nomesResponsaveis,
            );
            return (
              <div className="pb-3">
                <div
                  key={o.id}
                  className={`card-interactive animate-fade-in ${isSelected(o.id) ? "ring-2 ring-primary" : ""}`}
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={isSelected(o.id)}
                      onCheckedChange={() => toggle(o.id)}
                      className="mt-1"
                    />
                    <div
                      className={cn(
                        "p-2 rounded-lg",
                        o.resolvida ? "bg-success/10" : "bg-warning/10",
                      )}
                    >
                      <TipoIcon
                        className={cn(
                          "w-5 h-5",
                          o.resolvida ? "text-success" : "text-warning",
                        )}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold">{tipoInfo.label}</p>
                        {ehCritica(o.acao_tomada) && !o.resolvida && (
                          <Badge variant="destructive" className="gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Crítico
                          </Badge>
                        )}
                        <Badge
                          variant={o.resolvida ? "default" : "secondary"}
                          className={
                            o.resolvida ? "bg-success/20 text-success" : ""
                          }
                        >
                          {o.resolvida ? "Resolvida" : "Pendente"}
                        </Badge>
                        {!o.resolvida && sac?.vencida && (
                          <Badge
                            variant="outline"
                            className="gap-1 border-destructive/40 text-destructive"
                            title="O prazo de resposta da transportadora venceu."
                          >
                            <Timer className="w-3 h-3" />
                            SAC vencido
                          </Badge>
                        )}
                        {o.resolvida &&
                          (o.acao_tomada ?? "").startsWith(
                            MARCA_FECHAMENTO,
                          ) && (
                            <Badge
                              variant="outline"
                              className="gap-1"
                              title="O frete voltou a andar e a ocorrência fechou sozinha."
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Fechada sozinha
                            </Badge>
                          )}
                        {o.fotos_urls && o.fotos_urls.length > 0 && (
                          <Badge variant="outline" className="gap-1">
                            <Camera className="w-3 h-3" />
                            {o.fotos_urls.length}
                          </Badge>
                        )}
                      </div>
                      {o.descricao && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {o.descricao}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span>
                          {format(new Date(o.created_at), "dd/MM/yy HH:mm", {
                            locale: ptBR,
                          })}
                        </span>
                        {o.coleta && (
                          <span className="flex items-center gap-1">
                            <Package className="w-3 h-3" />
                            {o.coleta.numero_coleta}
                          </span>
                        )}
                        {o.entrega && (
                          <span className="flex items-center gap-1">
                            <Send className="w-3 h-3" />
                            {o.entrega.numero_entrega}
                          </span>
                        )}
                        {responsavel && (
                          <span className="flex items-center gap-1">
                            <UserRound className="w-3 h-3" aria-hidden="true" />
                            Responsável: {responsavel}
                          </span>
                        )}
                      </div>
                    </div>
                    {!o.resolvida && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 shrink-0"
                        title={passo.motivo}
                        onClick={() => executarProximoPasso(o)}
                      >
                        {passo.rotulo}
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Ações da ocorrência"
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
                            setSel(o);
                            navigate(`/ocorrencias/${o.id}`);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Ver
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEdit(o)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Editar
                        </DropdownMenuItem>
                        {isAdmin && temColunaResponsavel(o) && (
                          <DropdownMenuItem
                            onClick={() => setAlvoResponsavel(o)}
                          >
                            <UserRound className="w-4 h-4 mr-2" />
                            {o.responsavel_id
                              ? "Trocar responsável"
                              : "Atribuir responsável"}
                          </DropdownMenuItem>
                        )}
                        {!o.resolvida && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => resolveMut.mutate(o.id)}
                            >
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Resolver
                            </DropdownMenuItem>
                          </>
                        )}
                        {isAdmin && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() =>
                                confirm({
                                  type: "danger",
                                  title: "Excluir ocorrência?",
                                  description:
                                    "Isto apaga a ocorrência, sem volta. Use só para registro feito por engano.",
                                  verb: "Excluir",
                                  onConfirm: async () => {
                                    await excluirMut
                                      .mutateAsync(o.id)
                                      .catch(() => undefined);
                                  },
                                })
                              }
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          }}
        />
      )}

      {!isLoading && sortedData.length === 0 && (
        <EmptyStateGuide
          icon={AlertTriangle}
          title={
            somenteMinhas ? "Nenhuma ocorrência sua" : "Nenhuma ocorrência"
          }
          description={
            somenteMinhas
              ? "Não há ocorrência com você como responsável nos filtros atuais."
              : "Nenhum problema registrado no período — é o resultado esperado. Acompanhe as entregas em risco na central de rastreamento."
          }
          link={{
            label: "Central de rastreamento",
            to: "/central-rastreamento",
          }}
        />
      )}

      {!isLoading && sortedData.length > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={sortedData.length}
          startIndex={(pagination.currentPage - 1) * pagination.pageSize + 1}
          endIndex={Math.min(
            pagination.currentPage * pagination.pageSize,
            sortedData.length,
          )}
          pageSizeOptions={[10, 25, 50]}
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

      <Dialog
        open={dlgCreate}
        onOpenChange={(v) => (v ? dlgNovo.open() : dlgNovo.close())}
      >
        <DialogContent
          id="form-nova-ocorrencia"
          className="max-w-lg max-h-[90vh] overflow-y-auto"
          {...guardNovo}
        >
          <DialogHeader>
            <DialogTitle>Nova Ocorrência</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de registrar"
          />
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-tipo">Tipo *</Label>
              <Select
                value={form.tipo_ocorrencia}
                onValueChange={(v) => setForm({ ...form, tipo_ocorrencia: v })}
              >
                <SelectTrigger id="ocorrencias-tipo">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-descricao">Descrição</Label>
              <Textarea
                id="ocorrencias-descricao"
                value={form.descricao}
                onChange={(e) =>
                  setForm({ ...form, descricao: e.target.value })
                }
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-acao-tomada">Ação Tomada</Label>
              <Textarea
                id="ocorrencias-acao-tomada"
                value={form.acao_tomada}
                onChange={(e) =>
                  setForm({ ...form, acao_tomada: e.target.value })
                }
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ocorrencias-coleta">Coleta</Label>
                <Select
                  value={form.coleta_id}
                  onValueChange={(v) => setForm({ ...form, coleta_id: v })}
                >
                  <SelectTrigger id="ocorrencias-coleta">
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    {coletas.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.numero_coleta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ocorrencias-entrega">Entrega</Label>
                <Select
                  value={form.entrega_id}
                  onValueChange={(v) => setForm({ ...form, entrega_id: v })}
                >
                  <SelectTrigger id="ocorrencias-entrega">
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    {entregas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.numero_entrega}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div
              className="grid gap-2"
              role="group"
              aria-labelledby="ocorrencias-fotos-1"
            >
              <span
                id="ocorrencias-fotos-1"
                className="text-sm font-medium leading-none"
              >
                Fotos
              </span>
              <ImageUploader
                images={uploadedPhotos}
                onImagesChange={setUploadedPhotos}
                maxImages={5}
                disabled={uploading}
                bucket="ocorrencias-fotos"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => dlgNovo.close()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarNovaOcorrencia}
              disabled={createMut.isPending}
            >
              {createMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={dlgEdit}
        onOpenChange={(v) => (v ? dlgEditar.open() : dlgEditar.close())}
      >
        <DialogContent
          id="form-editar-ocorrencia"
          className="max-w-lg max-h-[90vh] overflow-y-auto"
          {...guardEditar}
        >
          <DialogHeader>
            <DialogTitle>Editar Ocorrência</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de salvar"
          />
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-tipo-2">Tipo *</Label>
              <Select
                value={form.tipo_ocorrencia}
                onValueChange={(v) => setForm({ ...form, tipo_ocorrencia: v })}
              >
                <SelectTrigger id="ocorrencias-tipo-2">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-descricao-2">Descrição</Label>
              <Textarea
                id="ocorrencias-descricao-2"
                value={form.descricao}
                onChange={(e) =>
                  setForm({ ...form, descricao: e.target.value })
                }
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ocorrencias-acao-tomada-2">Ação Tomada</Label>
              <Textarea
                id="ocorrencias-acao-tomada-2"
                value={form.acao_tomada}
                onChange={(e) =>
                  setForm({ ...form, acao_tomada: e.target.value })
                }
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ocorrencias-coleta-2">Coleta</Label>
                <Select
                  value={form.coleta_id}
                  onValueChange={(v) => setForm({ ...form, coleta_id: v })}
                >
                  <SelectTrigger id="ocorrencias-coleta-2">
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    {coletas.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.numero_coleta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ocorrencias-entrega-2">Entrega</Label>
                <Select
                  value={form.entrega_id}
                  onValueChange={(v) => setForm({ ...form, entrega_id: v })}
                >
                  <SelectTrigger id="ocorrencias-entrega-2">
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    {entregas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.numero_entrega}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div
              className="grid gap-2"
              role="group"
              aria-labelledby="ocorrencias-fotos-2"
            >
              <span
                id="ocorrencias-fotos-2"
                className="text-sm font-medium leading-none"
              >
                Fotos
              </span>
              <ImageUploader
                images={uploadedPhotos}
                onImagesChange={setUploadedPhotos}
                maxImages={5}
                disabled={uploading}
                bucket="ocorrencias-fotos"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => dlgEditar.close()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarEdicaoOcorrencia}
              disabled={updateMut.isPending}
            >
              {updateMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DetailDialog
        open={!!idOcorrencia}
        onOpenChange={(aberto) => {
          if (!aberto) navigate("/ocorrencias");
        }}
        title={sel ? getTipoInfo(sel.tipo_ocorrencia).label : "Ocorrência"}
        headerExtra={
          sel && (
            <Badge
              variant={sel.resolvida ? "default" : "secondary"}
              className={sel.resolvida ? "bg-success/20 text-success" : ""}
            >
              {sel.resolvida ? "Resolvida" : "Pendente"}
            </Badge>
          )
        }
      >
        {sel && (
          <>
            <Tabs defaultValue="detalhes">
              <TabsList>
                <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
                <TabsTrigger value="comments">Comentários</TabsTrigger>
                <TabsTrigger value="historico">Histórico</TabsTrigger>
              </TabsList>
              <TabsContent value="detalhes" className="space-y-4">
                <div className="grid gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Criada em</p>
                      <p>
                        {format(new Date(sel.created_at), "dd/MM/yyyy HH:mm", {
                          locale: ptBR,
                        })}
                      </p>
                    </div>
                    {sel.data_resolucao && (
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Resolvida em
                        </p>
                        <p>
                          {format(
                            new Date(sel.data_resolucao),
                            "dd/MM/yyyy HH:mm",
                            { locale: ptBR },
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                  {temColunaResponsavel(sel) ? (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm text-muted-foreground">
                          Responsável
                        </p>
                        <p>
                          {rotuloDoResponsavel(
                            sel.responsavel_id,
                            user?.id,
                            nomesResponsaveis,
                          ) ?? "Sem responsável"}
                        </p>
                      </div>
                      {isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAlvoResponsavel(sel)}
                        >
                          {sel.responsavel_id
                            ? "Trocar responsável"
                            : "Atribuir responsável"}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Responsável indisponível até a atualização do banco de
                      dados ser aplicada.
                    </p>
                  )}
                  {sel.descricao && (
                    <div>
                      <p className="text-sm text-muted-foreground">Descrição</p>
                      <p className="whitespace-pre-wrap">{sel.descricao}</p>
                    </div>
                  )}
                  {sel.acao_tomada && (
                    <div>
                      <p className="text-sm text-muted-foreground">
                        Ação Tomada
                      </p>
                      <p className="whitespace-pre-wrap">{sel.acao_tomada}</p>
                    </div>
                  )}
                  {!sel.resolvida && <ProximoPasso ocorrencia={sel} />}
                  {sel.entrega && (
                    <AcoesDeContato
                      ocorrencia={sel}
                      whatsappTransportadora={
                        sel.entrega.transportadoras?.whatsapp_operacional ??
                        null
                      }
                      transportadoraId={sel.entrega.transportadora_id ?? null}
                    />
                  )}
                  <div className="flex gap-4">
                    {sel.coleta && (
                      <Badge variant="outline" className="gap-1">
                        <Package className="w-3 h-3" />
                        {sel.coleta.numero_coleta}
                      </Badge>
                    )}
                    {sel.entrega && (
                      <Badge variant="outline" className="gap-1">
                        <Send className="w-3 h-3" />
                        {sel.entrega.numero_entrega}
                      </Badge>
                    )}
                  </div>
                  {sel.fotos_urls && sel.fotos_urls.length > 0 && (
                    <div>
                      <p className="text-sm text-muted-foreground mb-2">
                        Fotos
                      </p>
                      <FotosDaOcorrencia fotos={sel.fotos_urls} />
                    </div>
                  )}
                </div>
              </TabsContent>
              <TabsContent value="comments">
                <CommentSection
                  comments={comments}
                  isLoading={commentsLoading}
                  newComment={newComment}
                  onNewCommentChange={setNewComment}
                  onSubmit={handleAddComment}
                  onDelete={(id) => deleteComment(id)}
                  isAdding={isAdding}
                  isDeleting={isDeleting}
                />
              </TabsContent>
              <TabsContent value="historico">
                {historyLoading && (
                  <p className="text-muted-foreground text-center py-4">
                    Carregando histórico...
                  </p>
                )}
                {!historyLoading && history.length > 0 && (
                  <Timeline events={history} />
                )}
                {!historyLoading && history.length === 0 && (
                  <p className="text-muted-foreground text-center py-4">
                    Nenhum histórico
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </DetailDialog>

      {alvoResponsavel && (
        <ResponsavelDialog
          key={alvoResponsavel.id}
          ocorrencia={alvoResponsavel}
          onClose={() => setAlvoResponsavel(null)}
          onDefinido={(id, responsavelId) =>
            setSel((s) =>
              s?.id === id ? { ...s, responsavel_id: responsavelId } : s,
            )
          }
        />
      )}
    </div>
  );
}
