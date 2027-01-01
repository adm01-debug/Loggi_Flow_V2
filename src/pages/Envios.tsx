/* Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   que o jsx-a11y nao consegue provar; o comportamento existe e esta testado. */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable max-lines */
import { useState, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DetailDialog } from "@/components/common/DetailDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { useDialogQueryParam } from "@/hooks/common/useDialogQueryParam";
import { useFocoPrimeiraFalha } from "@/hooks/common/useFocoPrimeiraFalha";
import { useDebounce } from "@/hooks/common/useDebounce";
import { statusEntregaSchema } from "@/lib/schemas/common";
import { useUrlState } from "@/hooks/common/useUrlState";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import {
  entregaSchema,
  validateForm,
  mensagemDeValidacao,
  ariaDoCampoInvalido,
  type ErroDeValidacao,
} from "@/lib/validations";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { SortIcon } from "@/components/common/SortIcon";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  dispararWebhooksFrete,
  EVENTO_ENTREGA_CRIADA,
} from "@/lib/webhooksFrete";
import type { Database } from "@/integrations/supabase/types";
import {
  Send,
  Plus,
  MapPin,
  Clock,
  Package,
  MoreVertical,
  Eye,
  Trash2,
  User,
  CheckCircle2,
  Truck,
  AlertTriangle,
  FileText,
  DollarSign,
  Calendar,
  Loader2,
  LucideIcon,
  FileDown,
  RefreshCw,
  QrCode,
  Copy,
  Printer,
  XCircle,
} from "lucide-react";
import {
  MaterialLabelPrinter,
  LabelPreview,
  type LabelData,
} from "@/components/labels";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { assertGravou } from "@/lib/conflitoVersao";
import { mensagemRecusaTransicao } from "@/lib/statusTransitions";
import { AvisarClienteWhatsApp } from "@/components/envios/AvisarClienteWhatsApp";
import { ScannerButton } from "@/components/scanner/ScannerButton";
import { DocumentUploadField } from "@/components/common/DocumentUploadField";
import { ScanResult } from "@/hooks/ui/useQRScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { camposBaixaEntrega } from "@/lib/entregaRecebedor";
import { RecebedorBaixaDialog } from "@/components/shipping/RecebedorBaixaDialog";
import { RTERetiradaUnidade } from "@/components/rodonaves/RTERetiradaUnidade";
import { format, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";

import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import { LazyConfetti } from "@/components/common/LazyConfetti";
import { useWindowSize } from "react-use";

// Novos hooks e componentes
import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { useAcoesDeListagem } from "@/hooks/ui/useAcoesDeListagem";
import { BulkActions } from "@/components/common/BulkActions";
import { LixeiraEnvios } from "@/components/entregas/LixeiraEnvios";
import { useSelection } from "@/hooks/common/useSelection";
import { OnboardingTooltip } from "@/components/onboarding/OnboardingTooltip";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { useRealtime } from "@/hooks/data/useRealtime";
import { VirtualizedList } from "@/components/common/VirtualizedList";
import { Skeleton, SkeletonTable } from "@/components/ui/skeleton";
import { EmptyStateGuide } from "@/components/common/EmptyStateGuide";
import { descreverFalha } from "@/lib/mensagensErro";
import { pesoCubadoDaEmbalagem } from "@/lib/custosFrete";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";
import { DataExporter } from "@/components/common/DataExporter";

type EntregaStatus =
  | "aguardando_producao"
  | "pronto_despacho"
  | "cotacao_frete"
  | "nf_emitida"
  | "despachado"
  | "em_transito"
  | "saiu_entrega"
  | "entregue"
  | "ocorrencia"
  | "finalizado"
  | "cancelada";
type FreteType = "cif" | "fob" | "cortesia";
type EntregasInsert = Database["public"]["Tables"]["entregas"]["Insert"];

interface Entrega {
  id: string;
  numero_entrega: string;
  endereco_entrega: string;
  contato_cliente: string | null;
  status: EntregaStatus;
  codigo_rastreamento: string | null;
  previsao_entrega: string | null;
  data_entrega_efetiva: string | null;
  tipo_frete: FreteType | null;
  valor_frete: number | null;
  nf_remessa: string | null;
  nf_remessa_url: string | null;
  comprovante_entrega_url: string | null;
  observacoes: string | null;
  created_at: string;
  cliente: {
    id: string;
    razao_social: string;
    nome_fantasia: string | null;
  } | null;
  transportadora: { id: string; nome_fantasia: string } | null;
}

const statusConfig: Record<
  EntregaStatus,
  { label: string; color: string; icon: LucideIcon }
> = {
  aguardando_producao: {
    label: "Aguard. Produção",
    color: "bg-muted text-muted-foreground",
    icon: Clock,
  },
  pronto_despacho: {
    label: "Pronto Despacho",
    color: "bg-primary/15 text-primary",
    icon: Package,
  },
  cotacao_frete: {
    label: "Cotação Frete",
    color: "bg-accent text-accent-foreground",
    icon: DollarSign,
  },
  nf_emitida: {
    label: "NF Emitida",
    color: "bg-primary/20 text-primary",
    icon: FileText,
  },
  despachado: {
    label: "Despachado",
    color: "bg-primary/10 text-primary",
    icon: Send,
  },
  em_transito: {
    label: "Em Trânsito",
    color: "bg-warning/15 text-warning",
    icon: Truck,
  },
  saiu_entrega: {
    label: "Saiu p/ Entrega",
    color: "bg-warning/20 text-warning",
    icon: Truck,
  },
  entregue: {
    label: "Entregue",
    color: "bg-success/15 text-success",
    icon: CheckCircle2,
  },
  ocorrencia: {
    label: "Ocorrência",
    color: "bg-destructive/15 text-destructive",
    icon: AlertTriangle,
  },
  finalizado: {
    label: "Finalizado",
    color: "bg-success/20 text-success",
    icon: CheckCircle2,
  },
  cancelada: {
    label: "Cancelada",
    color: "bg-destructive/10 text-destructive",
    icon: XCircle,
  },
};

// Rodonaves integration actions for entrega detail
function RodonavesActions({ entrega }: { entrega: Entrega }) {
  const {
    track,
    isTracking,
    trackingResult,
    getDeliveryProof,
    isLoadingProof,
    deliveryProof,
  } = useRodonavesTracking();

  const isRodonaves =
    entrega.transportadora?.nome_fantasia
      ?.toLowerCase()
      .includes("rodonaves") ||
    entrega.transportadora?.nome_fantasia?.toLowerCase().includes("rte");

  if (!isRodonaves || !entrega.nf_remessa) return null;

  const cnpjRemetente = ""; // Will use env var in edge function

  return (
    <div className="border-t pt-4 space-y-3">
      <p className="text-sm font-semibold flex items-center gap-2">
        <Truck className="w-4 h-4 text-primary" />
        Rodonaves RTE
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            track({ nfNumero: entrega.nf_remessa!, cnpjRemetente })
          }
          disabled={isTracking}
        >
          {isTracking ? (
            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-1" />
          )}
          Atualizar Rastreio
        </Button>
        {(entrega.status === "entregue" || entrega.status === "finalizado") && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              getDeliveryProof({ nfNumero: entrega.nf_remessa!, cnpjRemetente })
            }
            disabled={isLoadingProof}
          >
            {isLoadingProof ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4 mr-1" />
            )}
            Comprovante
          </Button>
        )}
      </div>
      {entrega.status === "ocorrencia" && (
        <RTERetiradaUnidade
          entregaId={entrega.id}
          enderecoEntrega={entrega.endereco_entrega}
          numeroEntrega={entrega.numero_entrega}
          contatoCliente={entrega.contato_cliente}
        />
      )}
      {trackingResult?.data?.Tracking &&
        trackingResult.data.Tracking.length > 0 && (
          <div className="text-xs space-y-1 max-h-40 overflow-y-auto bg-muted/50 rounded-lg p-3">
            {trackingResult.data.Tracking.map(
              (
                evt: {
                  DataOcorrencia: string;
                  HoraOcorrencia: string;
                  DescricaoOcorrencia: string;
                  Cidade: string;
                  UF: string;
                },
                i: number,
              ) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-muted-foreground shrink-0">
                    {evt.DataOcorrencia} {evt.HoraOcorrencia}
                  </span>
                  <span>
                    {evt.DescricaoOcorrencia} — {evt.Cidade}/{evt.UF}
                  </span>
                </div>
              ),
            )}
          </div>
        )}
      {deliveryProof?.data && (
        <div className="text-xs bg-muted/50 rounded-lg p-3">
          {/* A RTE devolve `image` (base64, data URI ou URL) e, sem ela, `message`. */}
          {deliveryProof.data.image ? (
            <>
              <p className="font-medium mb-1">Comprovante disponível</p>
              <a
                href={
                  /^(data:|https?:)/i.test(deliveryProof.data.image)
                    ? deliveryProof.data.image
                    : `data:image/jpeg;base64,${deliveryProof.data.image}`
                }
                download="comprovante.jpg"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                Baixar comprovante
              </a>
            </>
          ) : (
            <p>{deliveryProof.data.message || "Comprovante sem imagem"}</p>
          )}
        </div>
      )}
    </div>
  );
}

const filterConfig: FilterConfig<Entrega> = {
  search: {
    fields: [
      "numero_entrega",
      "endereco_entrega",
      "nf_remessa",
      "codigo_rastreamento",
    ],
    placeholder: "Buscar entregas...",
  },
  status: {
    field: "status",
    options: Object.entries(statusConfig).map(([k, v]) => ({
      value: k,
      label: v.label,
    })),
  },
};

const emptyForm = {
  cliente_id: "",
  endereco_entrega: "",
  contato_cliente: "",
  tipo_frete: "cif" as FreteType,
  transportadora_id: "",
  previsao_entrega: "",
  observacoes: "",
  peso_kg: "",
  volumes: "",
  comprimento_cm: "",
  largura_cm: "",
  altura_cm: "",
  nf_remessa: "",
};

/**
 * Dimensoes para `entregas.dimensoes` (etapa 013). So grava quando as tres
 * medidas vieram: uma embalagem com duas medidas nao calcula cubagem e faria
 * `pesoCubadoDaEmbalagem` devolver null de qualquer jeito.
 */
const dimensoesDoForm = (f: typeof emptyForm) => {
  const medidas = [f.comprimento_cm, f.largura_cm, f.altura_cm].map((v) =>
    Number(v),
  );
  if (medidas.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  return {
    comprimento: medidas[0],
    largura: medidas[1],
    altura: medidas[2],
  };
};

// Os selects de cliente e transportadora guardam "" enquanto ninguem escolhe, e
// cliente e transportadora sao opcionais no envio. O schema espera ausencia, nao
// string vazia, entao "" vira `undefined` antes da conferencia.
const semSelecaoVazia = (f: typeof emptyForm) => ({
  ...f,
  cliente_id: f.cliente_id || undefined,
  transportadora_id: f.transportadora_id || undefined,
});

export default function Envios() {
  const qc = useQueryClient();
  const { onStatusChange } = useRuleTriggers();
  // Etapa 038: o formulario de envio mora na URL (?envio=novo), entao salvar
  // troca a entrada e o Voltar nao reabre o formulario ja enviado.
  const {
    isOpen: dlgCreate,
    open: abrirEnvio,
    close: fecharEnvio,
  } = useDialogQueryParam("envio");
  const [showLabels, setShowLabels] = useState(false);
  const [lixeiraAberta, setLixeiraAberta] = useState(false);
  const [dlgDel, setDlgDel] = useState(false);
  const [baixaId, setBaixaId] = useState<string | null>(null);
  const [baixaLote, setBaixaLote] = useState<string[] | null>(null);
  const [baixaLoteLoading, setBaixaLoteLoading] = useState(false);
  const [sel, setSel] = useState<Entrega | null>(null);
  // Etapa 068: o detalhe da entrega mora na URL (/envios/:id), entao o link
  // pode ser mandado para o cliente e o Voltar do navegador fecha a ficha.
  const { id: idSelecionada } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [previewLabel, setPreviewLabel] = useState<LabelData | null>(null);
  const [printMode, setPrintMode] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const { width, height } = useWindowSize();
  const [form, setForm] = useState(emptyForm);
  useAcoesDeListagem({
    novo: () => {
      setForm(emptyForm);
      abrirEnvio("novo");
    },
  });
  // Etapa 076: Esc e clique fora só abandonam o envio depois de confirmar.
  const { confirm } = useConfirm();
  const guardEnvio = useDirtyDialogGuard({
    isDirty: dlgCreate && JSON.stringify(form) !== JSON.stringify(emptyForm),
    confirm,
    onConfirmClose: fecharEnvio,
  });
  const { playSuccess, playError, playWhoosh } = useAudioFeedback();

  // `entregaSchema` existe em src/lib/validations.ts e nenhuma tela o chamava:
  // endereco de 3 letras entrava no envio e so aparecia para o motorista. Agora
  // o envio passa por ele antes de gravar.
  const focarPrimeiraFalha = useFocoPrimeiraFalha();
  const [erroValidacao, setErroValidacao] = useState<ErroDeValidacao | null>(
    null,
  );
  const [camposInvalidos, setCamposInvalidos] = useState<
    Record<string, string>
  >({});

  const salvarNovoEnvio = () => {
    const conferido = validateForm(entregaSchema, semSelecaoVazia(form));
    if (!conferido.success) {
      setErroValidacao({ message: mensagemDeValidacao(conferido.errors) });
      setCamposInvalidos(conferido.errors);
      const caixa = document.getElementById("form-novo-envio");
      if (!focarPrimeiraFalha(caixa)) caixa?.querySelector("textarea")?.focus();
      return;
    }
    setErroValidacao(null);
    setCamposInvalidos({});
    createMut.mutate(form);
  };

  // Mesma fonte que o `useFiltersNaUrl` usa depois (`q` e `status` na URL):
  // o valor digitado é o que consulta o banco. O atraso evita uma consulta
  // por tecla.
  const [buscaNaUrl] = useUrlState("q", "", { modo: "replace" });
  const [statusNaUrl] = useUrlState("status", "all");
  const buscaDaUrl = useDebounce(buscaNaUrl, 350);
  const statusDaUrl = statusNaUrl;

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    // Busca e status vão para o servidor: antes a tela baixava os 500 mais
    // recentes e filtrava em memória, então uma entrega mais antiga que isso
    // era invisível para a busca (só achava o que estava na página carregada).
    queryKey: ["entregas", buscaDaUrl, statusDaUrl],
    queryFn: async () => {
      let consulta = supabase
        .from("entregas")
        .select(
          `id, numero_entrega, endereco_entrega, contato_cliente, status,
           codigo_rastreamento, previsao_entrega, data_entrega_efetiva,
           tipo_frete, valor_frete, nf_remessa, nf_remessa_url,
           comprovante_entrega_url, observacoes, created_at,
           cliente:clientes(id, razao_social, nome_fantasia),
           transportadora:transportadoras(id, nome_fantasia)`,
        )
        .is("deleted_at", null);

      const termo = buscaDaUrl.trim();
      if (termo) {
        // Vírgula e parêntese quebram o `.or()` do PostgREST: sem limpar, a
        // busca do operador virava erro de sintaxe em vez de lista vazia.
        const limpo = termo.replace(/[,()%]/g, " ").trim();
        if (limpo) {
          consulta = consulta.or(
            filterConfig.search!.fields
              .map((campo) => `${campo}.ilike.%${limpo}%`)
              .join(","),
          );
        }
      }
      if (statusDaUrl && statusDaUrl !== "all") {
        const statusValido = statusEntregaSchema.safeParse(statusDaUrl);
        if (!statusValido.success) throw new Error("Status de entrega inválido");
        consulta = consulta.eq("status", statusValido.data);
      }

      const { data, error } = await consulta
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as Entrega[];
    },
  });
  // A lista já vem filtrada pelo banco; o limite é de leitura, não de filtro.
  const listTruncada = list.length === 500;

  // A ficha le o envio pelo id da URL: `sel` se perdia na troca de rota e o
  // link direto abria vazio. Fora dos 500 da lista, busca o registro sozinho.
  const naLista = idSelecionada
    ? list.find((e) => e.id === idSelecionada)
    : undefined;
  const { data: avulso, isLoading: carregandoAvulso } = useQuery({
    queryKey: ["entregas", "detalhe", idSelecionada],
    enabled: !!idSelecionada && !isLoading && !naLista,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `id, numero_entrega, endereco_entrega, contato_cliente, status,
           codigo_rastreamento, previsao_entrega, data_entrega_efetiva,
           tipo_frete, valor_frete, nf_remessa, nf_remessa_url,
           comprovante_entrega_url, observacoes, created_at,
           cliente:clientes(id, razao_social, nome_fantasia),
           transportadora:transportadoras(id, nome_fantasia)`,
        )
        .eq("id", idSelecionada!)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return data as Entrega | null;
    },
  });
  const detalhe = naLista ?? avulso ?? null;
  const carregandoDetalhe = !detalhe && (isLoading || carregandoAvulso);

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes-select"],
    queryFn: async () => {
      const { data } = await supabase
        .from("clientes")
        .select(
          "id, razao_social, nome_fantasia, endereco_completo, contato_telefone",
        )
        .is("deleted_at", null)
        .order("razao_social")
        .limit(500);
      return data || [];
    },
  });
  const { data: transportadoras = [] } = useQuery({
    queryKey: ["transportadoras-select"],
    queryFn: async () => {
      const { data } = await supabase
        .from("transportadoras_publicas")
        .select("id, nome_fantasia")
        .is("deleted_at", null)
        .order("nome_fantasia")
        .limit(200);
      return (data ?? []).flatMap((t) =>
        t.id != null && t.nome_fantasia != null
          ? [{ id: t.id, nome_fantasia: t.nome_fantasia }]
          : [],
      );
    },
  });

  // Hooks integrados
  const {
    filteredData,
    filters,
    setSearch,
    setStatus,
    clearFilters,
    hasActiveFilters,
    totalFiltered,
    totalOriginal,
  } = useFiltersNaUrl(list, filterConfig);

  // A lista já vem filtrada do banco (busca e status na consulta). Refiltrar
  // em memória desfaria o ganho: um termo que o banco casou por ILIKE em
  // `codigo_rastreamento` sumiria se a comparação local fosse mais estreita.
  const dadosDaTela = useMemo(() => {
    if (!buscaDaUrl.trim() && (statusDaUrl === "all" || !statusDaUrl)) {
      return filteredData;
    }
    return list;
  }, [filteredData, list, buscaDaUrl, statusDaUrl]);

  const handleClearFilters = () => {
    playWhoosh();
    clearFilters();
  };
  const { sortedData, toggleSort, getSortDirection } = useOrdenacaoNaUrl(
    dadosDaTela,
    { defaultKey: "created_at", defaultDirection: "desc" },
  );
  // Colunas planas: o CSV/Excel nao tem como representar o objeto aninhado
  // `cliente`/`transportadora`, e e isso que a tela mostra.
  const dadosParaExportar = sortedData.map((e) => ({
    numero_entrega: e.numero_entrega,
    cliente: e.cliente?.razao_social ?? e.cliente?.nome_fantasia ?? "",
    transportadora: e.transportadora?.nome_fantasia ?? "",
    status: e.status,
    destino: e.endereco_entrega,
    contato: e.contato_cliente,
    rastreio: e.codigo_rastreamento,
    previsao: e.previsao_entrega,
    entregue_em: e.data_entrega_efetiva,
    tipo_frete: e.tipo_frete,
    valor_frete: e.valor_frete,
    nf_remessa: e.nf_remessa,
  }));
  const pagination = usePaginacaoNaUrl(sortedData, { initialPageSize: 10 });
  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(pagination.paginatedData);

  // Realtime — referencias estaveis: arrow inline reassina o canal a cada render
  // (contrato em src/hooks/data/useRealtime.tsx).
  const onEntregaRealtime = useCallback(() => {
    refetch();
  }, [refetch]);

  useRealtime({
    table: "entregas",
    onInsert: onEntregaRealtime,
    onUpdate: onEntregaRealtime,
    onDelete: onEntregaRealtime,
  });

  const createMut = useMutation({
    mutationFn: async (d: typeof emptyForm) => {
      // numero_entrega fica de fora: o DEFAULT da coluna
      // (proximo_numero_entrega) numera ENT-<ano>-<seq> a partir de
      // entrega_seq. O valor gerado no cliente (ENT-<timestamp>) furava a
      // sequencia e podia colidir com o UNIQUE da coluna.
      // O tipo gerado exige numero_entrega (NOT NULL), mas a coluna tem
      // DEFAULT: `null` explicito entrega a numeracao ao banco. `""` nao
      // serve (desliga o DEFAULT) e omitir a chave nao serve (a trigger de
      // numeracao sobrescreve o DEFAULT e as regras de negocio quebram ao ler
      // a string vazia como inteiro — verificado no banco).
      const corpo: Omit<EntregasInsert, "numero_entrega"> & {
        numero_entrega: null;
      } = {
        cliente_id: d.cliente_id || null,
        endereco_entrega: d.endereco_entrega,
        contato_cliente: d.contato_cliente || null,
        tipo_frete: d.tipo_frete,
        transportadora_id: d.transportadora_id || null,
        previsao_entrega: d.previsao_entrega || null,
        observacoes: d.observacoes || null,
        status: "aguardando_producao",
        numero_entrega: null,
        peso_kg: Number(d.peso_kg) > 0 ? Number(d.peso_kg) : null,
        volumes: Number(d.volumes) > 0 ? Math.trunc(Number(d.volumes)) : null,
        dimensoes: dimensoesDoForm(d),
        peso_cubado_kg: pesoCubadoDaEmbalagem(
          dimensoesDoForm(d),
          Number(d.volumes),
        ),
        nf_remessa: d.nf_remessa.trim() || null,
      };
      const { data: criadas, error } = await supabase
        .from("entregas")
        .insert(corpo as unknown as EntregasInsert)
        .select("id, numero_entrega, transportadora_id")
        .limit(1);
      if (error) throw error;

      // Webhook `entrega.criada` da transportadora (aba Webhooks do cadastro).
      for (const criada of criadas ?? []) {
        void dispararWebhooksFrete(
          EVENTO_ENTREGA_CRIADA,
          {
            entrega_id: criada.id,
            numero_entrega: criada.numero_entrega,
            status: "aguardando_producao",
          },
          criada.transportadora_id,
        );
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["entregas"] });
      fecharEnvio();
      setForm(emptyForm);
      playSuccess();
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 5000);
      toast.success("Entrega criada!");
    },
    onError: (e) => {
      playError();
      toast.error("Erro: " + e.message);
    },
  });

  const updateStatusMut = useMutation({
    mutationFn: async ({
      id,
      status,
      recebedor,
    }: {
      id: string;
      status: EntregaStatus;
      recebedor?: string;
    }) => {
      // `statusEntregaSchema` acompanha o enum do banco por tipo: status
      // novo em `entrega_status` quebra o typecheck em `schemas/common.ts`
      // em vez de a tela mandar valor que o banco recusa em silencio.
      const conferido = statusEntregaSchema.safeParse(status);
      if (!conferido.success) {
        throw new Error(`Status de entrega inválido: ${String(status)}`);
      }
      const update: Database["public"]["Tables"]["entregas"]["Update"] = {
        status: conferido.data,
      };
      if (status === "entregue")
        Object.assign(update, camposBaixaEntrega(recebedor));
      const { error, count } = await supabase
        .from("entregas")
        .update(update, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar o status da entrega");

      await onStatusChange("entrega", id, { status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["entregas"] });
      setBaixaId(null);
      playSuccess();
      toast.success("Status atualizado!");
    },
    onError: (e) => {
      playError();
      toast.error(
        mensagemRecusaTransicao(e, "entrega") ?? "Erro: " + e.message,
      );
    },
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("entregas")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id)
        .select("id")
        .limit(1);
      if (error) throw error;
      assertGravou(count, "Excluir o envio");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["entregas"] });
      setDlgDel(false);
      setSel(null);
      toast.success("Excluído!");
    },
    onError: (e) =>
      toast.error("Erro: " + descreverFalha(e, "excluir o envio")),
  });

  // Baixa em lote tambem pede quem recebeu: `camposBaixaEntrega` lanca se o
  // nome faltar, entao o lote nunca grava `entregue` sem recebedor.
  const bulkBaixaEntregue = async (ids: string[], recebedor: string) => {
    setBaixaLoteLoading(true);
    try {
      const { error, count } = await supabase
        .from("entregas")
        .update(
          { status: "entregue", ...camposBaixaEntrega(recebedor) },
          { count: "exact" },
        )
        .in("id", ids);
      if (error) throw error;
      assertGravou(count, "Marcar as entregas como entregues");
      qc.invalidateQueries({ queryKey: ["entregas"] });
      clearSelection();
      setBaixaLote(null);
      const feitas = count ?? ids.length;
      if (feitas < ids.length)
        toast.warning(
          `${feitas} de ${ids.length} entrega(s) atualizada(s). As demais nao puderam ser alteradas.`,
        );
      else toast.success(`${ids.length} entrega(s) atualizada(s)!`);
      for (const id of ids) {
        await onStatusChange("entrega", id, { status: "entregue" });
      }
    } catch (err) {
      toast.error(
        mensagemRecusaTransicao(err, "entrega") ??
          (err instanceof Error ? err.message : "Erro ao atualizar entregas"),
      );
    } finally {
      setBaixaLoteLoading(false);
    }
  };

  const handleClienteChange = (id: string) => {
    const cliente = clientes.find((c) => c.id === id);
    if (cliente)
      setForm({
        ...form,
        cliente_id: id,
        endereco_entrega: cliente.endereco_completo || "",
        contato_cliente: cliente.contato_telefone || "",
      });
  };

  const handlePrintLabel = (e: Entrega) => {
    const labelData: LabelData = {
      id: e.id,
      codigo: e.numero_entrega,
      descricao: e.nf_remessa ? `NF ${e.nf_remessa}` : e.numero_entrega,
      nfRemessa: e.nf_remessa || undefined,
      cliente: e.cliente?.nome_fantasia || e.cliente?.razao_social || undefined,
      destino: e.endereco_entrega,
      dataDespacho: e.created_at,
      transportadora: e.transportadora?.nome_fantasia || undefined,
      status: e.status,
    };
    setPreviewLabel(labelData);
  };

  const handleConfirmPrint = () => {
    setPrintMode(true);
    setTimeout(() => {
      window.print();
      setPrintMode(false);
    }, 500);
  };

  const stats = {
    total: list.length,
    transito: list.filter((e) =>
      ["em_transito", "saiu_entrega"].includes(e.status),
    ).length,
    entregues: list.filter((e) => e.status === "entregue").length,
    ocorrencias: list.filter((e) => e.status === "ocorrencia").length,
  };

  if (error)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar entregas"
          description={
            error?.message ||
            "Não foi possível carregar entregas. Tente novamente."
          }
          error={error}
          onRetry={() => refetch()}
        />
      </div>
    );

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto pb-12">
      {showConfetti && (
        <LazyConfetti
          width={width}
          height={height}
          recycle={false}
          numberOfPieces={200}
          gravity={0.3}
        />
      )}
      <div className="space-y-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                  <Send className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="drop-shadow-2xl">Envios de Elite</span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                      Last_Mile_Command
                    </span>
                  </div>
                  <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                    SMART EXPEDITION • NEXUS FLOW
                  </span>
                </div>
              </div>
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Exporta o que esta na tela: mesma lista, mesma ordem. */}
            {sortedData.length > 0 && (
              <DataExporter data={dadosParaExportar} filename="envios" />
            )}
            <Button
              variant={showLabels ? "default" : "outline"}
              size="lg"
              onClick={() => setShowLabels(!showLabels)}
              className="h-14 px-8 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs gap-3 hover:bg-white/5 transition-all"
            >
              <QrCode className="w-4 h-4 text-primary" />
              Etiquetas
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setLixeiraAberta(true)}
              title="Envios excluídos que ainda podem ser restaurados"
              className="h-14 px-8 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs gap-3 hover:bg-white/5 transition-all"
            >
              <Trash2 className="w-4 h-4 text-primary" />
              Lixeira
            </Button>
            <ScannerButton
              onScan={(result: ScanResult) => {
                const entrega = list.find(
                  (e) =>
                    e.codigo_rastreamento === result.text ||
                    e.numero_entrega === result.text,
                );
                if (entrega) {
                  navigate(`/envios/${entrega.id}`);
                } else {
                  toast.error(`Código não encontrado: ${result.text}`);
                }
              }}
              variant="outline"
              className="h-14 w-14 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl transition-all hover:bg-white/5"
            />
            <Button
              size="lg"
              onClick={() => {
                setForm(emptyForm);
                abrirEnvio("novo");
              }}
            >
              <Plus className="w-5 h-5" /> Novo envio
            </Button>
          </div>
        </div>
      </div>

      {showLabels && <MaterialLabelPrinter />}

      <OnboardingTooltip
        id="envios-stats"
        title="Estatísticas de Envios"
        description="Acompanhe o resumo das suas entregas: total, em trânsito, entregues e ocorrências. Clique nos cards para filtrar."
        position="bottom"
        delay={1500}
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 animate-in fade-in duration-1000 delay-200">
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-primary/10 text-primary group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <Send className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums">
                {stats.total}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Total Geral
            </p>
          </div>
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-warning/10 text-warning group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <Truck className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums text-warning">
                {stats.transito}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Em Trânsito
            </p>
          </div>
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-success/10 text-success group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums text-success">
                {stats.entregues}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Entregues_OK
            </p>
          </div>
          <div className="group relative overflow-hidden p-6 rounded-3xl bg-gradient-to-br from-card to-card/90 shadow-xl border-none transition-all hover:-translate-y-1">
            <div className="flex items-center justify-between mb-2">
              <div className="p-3 rounded-2xl bg-destructive/10 text-destructive group-hover:rotate-12 transition-transform duration-500 shadow-inner">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <p className="text-3xl font-black tracking-tighter tabular-nums text-destructive">
                {stats.ocorrencias}
              </p>
            </div>
            <p className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
              Ocorrências_Delta
            </p>
          </div>
        </div>
      </OnboardingTooltip>

      <FilterBar
        search={filters.search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar entregas..."
        status={filters.status}
        onStatusChange={setStatus}
        statusOptions={filterConfig.status?.options}
        acoes={
          // Sem este aviso o operador acha que o sistema tem 500 entregas:
          // o corte e de leitura e nao aparece em contagem nenhuma.
          listTruncada ? (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              Mostrando as 500 mais recentes — use a busca para achar as
              anteriores
            </span>
          ) : undefined
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
        totalFiltered={totalFiltered}
        totalOriginal={totalOriginal}
      />

      <div className="flex items-center gap-2 text-sm overflow-x-auto pb-1 scrollbar-none">
        <span className="text-muted-foreground shrink-0">Ordenar:</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("created_at")}
          className="gap-1 shrink-0"
        >
          Data <SortIcon dir={getSortDirection("created_at")} />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSort("status")}
          className="gap-1 shrink-0"
        >
          Status <SortIcon dir={getSortDirection("status")} />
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
              id: "entregue",
              label: "Marcar Entregue",
              icon: CheckCircle2,
              onClick: (ids) => setBaixaLote(ids),
            },
          ]}
        />
      )}

      {isLoading && <SkeletonTable rows={5} cols={5} />}

      {!isLoading && (
        <VirtualizedList
          items={pagination.paginatedData}
          estimateSize={180}
          className="max-h-[70vh] rounded-xl pr-2"
          renderItem={(e, i) => {
            const config = statusConfig[e.status];
            const StatusIcon = config.icon;
            return (
              <div className="pb-4">
                <div
                  key={e.id}
                  data-envio-id={e.id}
                  className={cn(
                    "group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-card to-card/95 border-none shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 animate-in fade-in slide-in-from-bottom-4",
                    isSelected(e.id) ? "ring-2 ring-primary bg-primary/5" : "",
                  )}
                  style={{ animationDelay: `${i * 30}ms` }}
                >
                  <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-start gap-5 flex-1">
                      <Checkbox
                        checked={isSelected(e.id)}
                        onCheckedChange={() => toggle(e.id)}
                        aria-label={`Selecionar entrega ${e.numero_entrega}`}
                        className="mt-4 rounded-md h-5 w-5 border-2"
                      />
                      <div
                        className={cn(
                          "p-4 rounded-2xl transition-all shadow-inner group-hover:scale-110 duration-500",
                          config.color,
                        )}
                      >
                        <StatusIcon className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3 mb-1.5">
                          // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                          <span
                            className="font-black text-xl tracking-tighter uppercase italic cursor-pointer hover:text-primary transition-colors flex items-center gap-2 group/code"
                            onClick={() => {
                              navigator.clipboard.writeText(e.numero_entrega);
                              toast.success(`Copiado: ${e.numero_entrega}`);
                            }}
                            {...ACIONAVEL}
                            aria-label={`Copiar número da entrega ${e.numero_entrega}`}
                            onKeyDown={onKeyDownAcionavel(() => {
                              navigator.clipboard.writeText(e.numero_entrega);
                              toast.success(`Copiado: ${e.numero_entrega}`);
                            })}
                          >
                            {e.numero_entrega}
                            <Copy className="w-4 h-4 opacity-0 group-hover/code:opacity-100 transition-opacity" />
                          </span>
                          <Badge
                            className={cn(
                              "px-4 py-1.5 font-black uppercase tracking-widest text-xs rounded-xl shadow-sm",
                              config.color,
                            )}
                          >
                            {config.label}
                          </Badge>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {e.cliente && (
                            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-tight text-foreground/80">
                              <User className="w-4 h-4 text-primary" />
                              {e.cliente.nome_fantasia ||
                                e.cliente.razao_social}
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-tight">
                            <MapPin className="w-4 h-4 text-primary/60" />
                            <span className="truncate max-w-[250px]">
                              {e.endereco_entrega}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center gap-6 lg:gap-10 flex-[1.5] bg-sidebar-accent/30 p-4 rounded-2xl border border-border/50 backdrop-blur-sm">
                      <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                        <div className="p-2 rounded-lg bg-background shadow-sm">
                          <Calendar className="w-4 h-4 text-primary" />
                        </div>
                        <span className="uppercase text-xs tracking-tight">
                          {e.previsao_entrega &&
                          isValid(new Date(e.previsao_entrega))
                            ? format(new Date(e.previsao_entrega), "dd MMM", {
                                locale: ptBR,
                              })
                            : "S/ PREVISÃO"}
                        </span>
                      </div>
                      {e.transportadora && (
                        <div className="flex items-center gap-3 text-sm font-bold text-muted-foreground/80">
                          <div className="p-2 rounded-lg bg-background shadow-sm">
                            <Truck className="w-4 h-4 text-primary" />
                          </div>
                          <span className="uppercase text-xs tracking-tight truncate max-w-[120px]">
                            {e.transportadora.nome_fantasia}
                          </span>
                        </div>
                      )}
                      {e.nf_remessa && (
                        // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
                        <div
                          className="flex items-center gap-3 text-sm font-bold text-primary cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => {
                            navigator.clipboard.writeText(e.nf_remessa!);
                            toast.success(`NF ${e.nf_remessa} copiada`);
                          }}
                          {...ACIONAVEL}
                          aria-label={`Copiar NF de remessa ${e.nf_remessa}`}
                          onKeyDown={onKeyDownAcionavel(() => {
                            navigator.clipboard.writeText(e.nf_remessa!);
                            toast.success(`NF ${e.nf_remessa} copiada`);
                          })}
                        >
                          <div className="p-2 rounded-lg bg-primary/10 shadow-sm">
                            <FileText className="w-4 h-4" />
                          </div>
                          <span className="uppercase text-xs font-black tracking-widest">
                            NF {e.nf_remessa}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ações da entrega ${e.numero_entrega}`}
                            className="h-12 w-12 rounded-xl hover:bg-white/5"
                          >
                            <MoreVertical className="w-5 h-5 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-56 p-2 rounded-2xl border-2 border-primary/5 shadow-2xl"
                        >
                          <DropdownMenuItem
                            className="rounded-xl h-11 font-bold gap-2"
                            onClick={() => navigate(`/envios/${e.id}`)}
                          >
                            <Eye className="w-4 h-4 text-primary" /> Ver
                            Detalhes
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="rounded-xl h-11 font-bold gap-2"
                            onClick={() => handlePrintLabel(e)}
                          >
                            <Printer className="w-4 h-4 text-primary" />{" "}
                            Imprimir Etiqueta
                          </DropdownMenuItem>
                          <AvisarClienteWhatsApp
                            entregaId={e.id}
                            telefone={e.contato_cliente}
                            status={e.status}
                          />
                          <DropdownMenuSeparator className="my-2" />
                          {e.status === "aguardando_producao" && (
                            <DropdownMenuItem
                              className="rounded-xl h-11 font-bold bg-primary/5 text-primary"
                              onClick={() =>
                                updateStatusMut.mutate({
                                  id: e.id,
                                  status: "pronto_despacho",
                                })
                              }
                            >
                              Pronto Despacho
                            </DropdownMenuItem>
                          )}
                          {e.status === "despachado" && (
                            <DropdownMenuItem
                              className="rounded-xl h-11 font-bold bg-warning/5 text-warning"
                              onClick={() =>
                                updateStatusMut.mutate({
                                  id: e.id,
                                  status: "em_transito",
                                })
                              }
                            >
                              Em Trânsito
                            </DropdownMenuItem>
                          )}
                          {e.status === "em_transito" && (
                            <DropdownMenuItem
                              className="rounded-xl h-11 font-bold bg-success/5 text-success"
                              onClick={() => setBaixaId(e.id)}
                            >
                              Confirmar Entrega
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator className="my-2" />
                          <DropdownMenuItem
                            className="rounded-xl h-11 font-bold text-destructive hover:bg-destructive/5"
                            onClick={() => {
                              setSel(e);
                              setDlgDel(true);
                            }}
                          >
                            <Trash2 className="w-4 h-4 mr-2" /> Excluir Registro
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              </div>
            );
          }}
        />
      )}

      {!isLoading && sortedData.length === 0 && (
        <EmptyStateGuide
          icon={Send}
          title="Nenhuma entrega"
          description="As entregas chegam pelas importações e pelas coletas despachadas. Cadastre a origem ou importe a planilha."
          link={{ label: "Importar em massa", to: "/importacao-massa" }}
        />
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
        onOpenChange={(open) => (open ? abrirEnvio() : fecharEnvio())}
      >
        <DialogContent
          id="form-novo-envio"
          className="max-w-lg max-h-[90vh] overflow-y-auto"
          {...guardEnvio}
        >
          <DialogHeader>
            <DialogTitle>Nova Entrega</DialogTitle>
          </DialogHeader>
          <FormErrorAlert
            error={erroValidacao}
            title="Corrija os campos antes de criar a entrega"
          />
          <FormErrorAlert
            error={createMut.error}
            title="Não foi possível criar a entrega"
            onRetry={() => createMut.mutate(form)}
            retrying={createMut.isPending}
          />
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="envios-cliente">Cliente</Label>
              <Select
                value={form.cliente_id}
                onValueChange={handleClienteChange}
              >
                <SelectTrigger id="envios-cliente">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome_fantasia || c.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="envios-endereco">Endereço *</Label>
              <Textarea
                id="envios-endereco"
                value={form.endereco_entrega}
                {...ariaDoCampoInvalido(camposInvalidos, "endereco_entrega")}
                onChange={(e) =>
                  setForm({ ...form, endereco_entrega: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="envios-contato">Contato</Label>
                <Input
                  id="envios-contato"
                  value={form.contato_cliente}
                  onChange={(e) =>
                    setForm({ ...form, contato_cliente: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="envios-tipo-frete">Tipo Frete</Label>
                <Select
                  value={form.tipo_frete}
                  onValueChange={(v: FreteType) =>
                    setForm({ ...form, tipo_frete: v })
                  }
                >
                  <SelectTrigger id="envios-tipo-frete">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cif">CIF</SelectItem>
                    <SelectItem value="fob">FOB</SelectItem>
                    <SelectItem value="cortesia">Cortesia</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="envios-transportadora">Transportadora</Label>
                <Select
                  value={form.transportadora_id}
                  onValueChange={(v) =>
                    setForm({ ...form, transportadora_id: v })
                  }
                >
                  <SelectTrigger id="envios-transportadora">
                    <SelectValue placeholder="Opcional" />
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
              <div className="grid gap-2">
                <Label htmlFor="envios-previsao">Previsão</Label>
                <Input
                  id="envios-previsao"
                  type="date"
                  value={form.previsao_entrega}
                  onChange={(e) =>
                    setForm({ ...form, previsao_entrega: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="envios-peso">Peso real (kg)</Label>
                <Input
                  id="envios-peso"
                  type="number"
                  min="0"
                  step="0.001"
                  placeholder="Opcional"
                  value={form.peso_kg}
                  onChange={(e) =>
                    setForm({ ...form, peso_kg: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="envios-volumes">Volumes</Label>
                <Input
                  id="envios-volumes"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="1"
                  value={form.volumes}
                  onChange={(e) =>
                    setForm({ ...form, volumes: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="envios-comprimento">Comprimento (cm)</Label>
                <Input
                  id="envios-comprimento"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="Opcional"
                  value={form.comprimento_cm}
                  onChange={(e) =>
                    setForm({ ...form, comprimento_cm: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="envios-largura">Largura (cm)</Label>
                <Input
                  id="envios-largura"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="Opcional"
                  value={form.largura_cm}
                  onChange={(e) =>
                    setForm({ ...form, largura_cm: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="envios-altura">Altura (cm)</Label>
                <Input
                  id="envios-altura"
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="Opcional"
                  value={form.altura_cm}
                  onChange={(e) =>
                    setForm({ ...form, altura_cm: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="envios-nf">N de NF</Label>
                <Input
                  id="envios-nf"
                  placeholder="Opcional"
                  value={form.nf_remessa}
                  onChange={(e) =>
                    setForm({ ...form, nf_remessa: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="envios-observacoes">Observações</Label>
              <Textarea
                id="envios-observacoes"
                value={form.observacoes}
                onChange={(e) =>
                  setForm({ ...form, observacoes: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => fecharEnvio()}>
              Cancelar
            </Button>
            <Button
              onClick={salvarNovoEnvio}
              disabled={!form.endereco_entrega || createMut.isPending}
            >
              {createMut.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DetailDialog
        open={!!idSelecionada}
        onOpenChange={(aberto) => {
          if (!aberto) navigate("/envios");
        }}
        title={detalhe?.numero_entrega ?? "Envio"}
      >
        <>
          {carregandoDetalhe && (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          )}
          {!carregandoDetalhe && !detalhe && (
            <div className="space-y-4 py-6 text-center">
              <p className="text-muted-foreground">Envio não encontrado</p>
              <Button variant="outline" onClick={() => navigate("/envios")}>
                Voltar para Envios
              </Button>
            </div>
          )}
          {detalhe && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge className={statusConfig[detalhe.status].color}>
                  {statusConfig[detalhe.status].label}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p>
                    {detalhe.cliente?.nome_fantasia ||
                      detalhe.cliente?.razao_social ||
                      "-"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Transportadora
                  </p>
                  <p>{detalhe.transportadora?.nome_fantasia || "-"}</p>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Endereço</p>
                <p>{detalhe.endereco_entrega}</p>
              </div>
              {detalhe.observacoes && (
                <div>
                  <p className="text-sm text-muted-foreground">Observações</p>
                  <p>{detalhe.observacoes}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <DocumentUploadField
                  value={detalhe.comprovante_entrega_url}
                  onChange={async (url) => {
                    const { error, count } = await supabase
                      .from("entregas")
                      .update(
                        { comprovante_entrega_url: url },
                        { count: "exact" },
                      )
                      .eq("id", detalhe.id);
                    if (error) throw error;
                    assertGravou(count, "Salvar o comprovante de entrega");
                    qc.invalidateQueries({ queryKey: ["entregas"] });
                  }}
                  folder={`entregas/${detalhe.id}/comprovantes`}
                  label="Comprovante de Entrega"
                />
                <DocumentUploadField
                  value={detalhe.nf_remessa_url}
                  onChange={async (url) => {
                    const { error, count } = await supabase
                      .from("entregas")
                      .update({ nf_remessa_url: url }, { count: "exact" })
                      .eq("id", detalhe.id);
                    if (error) throw error;
                    assertGravou(count, "Salvar a NF de remessa");
                    qc.invalidateQueries({ queryKey: ["entregas"] });
                  }}
                  folder={`entregas/${detalhe.id}/nf`}
                  label="NF Remessa"
                />
              </div>
              <RodonavesActions entrega={detalhe} />
            </div>
          )}
        </>
      </DetailDialog>

      <RecebedorBaixaDialog
        open={!!baixaId || !!baixaLote}
        onOpenChange={(o) => {
          if (!o) {
            setBaixaId(null);
            setBaixaLote(null);
          }
        }}
        isLoading={updateStatusMut.isPending || baixaLoteLoading}
        onConfirm={(recebedor) => {
          if (baixaLote) {
            void bulkBaixaEntregue(baixaLote, recebedor);
            return;
          }
          if (baixaId)
            updateStatusMut.mutate({
              id: baixaId,
              status: "entregue",
              recebedor,
            });
        }}
      />

      <AlertDialog open={dlgDel} onOpenChange={setDlgDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir entrega?</AlertDialogTitle>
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

      <LixeiraEnvios open={lixeiraAberta} onOpenChange={setLixeiraAberta} />

      {/* Modal de Impressão de Etiqueta Individual */}
      <Dialog open={!!previewLabel} onOpenChange={() => setPreviewLabel(null)}>
        <DialogContent className="max-w-fit">
          <DialogHeader>
            <DialogTitle>Imprimir Etiqueta — 10×15cm</DialogTitle>
          </DialogHeader>
          <div className="flex justify-center py-4">
            {previewLabel && <LabelPreview data={previewLabel} />}
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setPreviewLabel(null)}>
              Fechar
            </Button>
            <Button onClick={handleConfirmPrint}>
              <Printer className="w-4 h-4 mr-1" /> Imprimir
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Estilo e Conteúdo para Impressão */}
      {printMode && previewLabel && (
        <div className="fixed inset-0 z-[9999] bg-white">
          <LabelPreview data={previewLabel} showBorder={false} />
        </div>
      )}
    </div>
  );
}
