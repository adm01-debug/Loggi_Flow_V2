/* eslint-disable max-lines */
import { useState, useEffect, useMemo, useCallback } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuthOpcional } from "@/hooks/auth/useAuth";
import { useRascunhoFluxo } from "@/hooks/common/useRascunhoFluxo";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/ui/use-toast";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import {
  Loader2,
  Package,
  Truck,
  Zap,
  Calendar,
  MapPin,
  Search,
  Plus,
  History as HistoryIcon,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Coleta as Pickup, ColetaStatus, ColetaTipo } from "./types";
import { Database } from "@/integrations/supabase/types";
import { assertAtualizou } from "@/lib/conflitoVersao";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { useRascunhoFluxo } from "@/hooks/common/useRascunhoFluxo";
import { RetomadaRascunho } from "@/components/common/RetomadaRascunho";

type ColetaInsert = Database["public"]["Tables"]["coletas"]["Insert"];
type ColetaUpdate = Database["public"]["Tables"]["coletas"]["Update"];

const PREFIXO_REVERSA = "[LOGÍSTICA_REVERSA]";

/** Nao duplica o prefixo ao reeditar e nao grava o literal "null". */
const comPrefixoReversa = (observacoes?: string | null) => {
  const texto = observacoes ?? "";
  return texto.startsWith(PREFIXO_REVERSA)
    ? texto
    : `${PREFIXO_REVERSA} ${texto}`.trimEnd();
};

interface Fornecedor {
  id: string;
  nome_fantasia: string | null;
  razao_social: string;
}

interface Transportadora {
  id: string;
  nome_fantasia: string;
}

/** Campos que o rascunho da coleta guarda (sem dado pessoal) — etapa 091. */
type RascunhoColeta = {
  fornecedor_id: string;
  endereco_coleta: string;
  tipo_coleta: ColetaTipo;
  transportadora_id: string;
  data_prevista_coleta: string;
  qtd_volumes: number;
  peso_estimado_kg: number;
  observacoes: string;
  custo_estimado: number;
  is_reverse: boolean;
  is_urgent: boolean;
};

interface PickupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  pickup?: Pickup | null;
}

// Etapa 091: campos que nunca entram no rascunho da coleta.
const CAMPOS_FORA_DO_RASCUNHO = ["documento", "telefone", "email", "contato"];

export function PickupDialog({
  open,
  onOpenChange,
  onSuccess,
  pickup,
}: PickupDialogProps) {
  const { toast } = useToast();
  const { onStatusChange } = useRuleTriggers();
  const [loading, setLoading] = useState(false);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [transportadoras, setTransportadoras] = useState<Transportadora[]>([]);
  const [isReverse, setIsReverse] = useState(pickup?.is_reverse || false);
  const [isUrgent, setIsUrgent] = useState(pickup?.is_urgent || false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { isDirty },
  } = useForm({
    defaultValues: pickup || {
      fornecedor_id: "",
      endereco_coleta: "",
      tipo_coleta: "transportadora",
      transportadora_id: "",
      data_prevista_coleta: "",
      qtd_volumes: 0,
      peso_estimado_kg: 0,
      status: "aguardando_liberacao",
      observacoes: "",
      is_reverse: false,
      is_urgent: false,
      custo_estimado: 0,
    },
  });

  // Etapa 091: só a coleta nova vira rascunho, e nunca com dado pessoal.
  const valoresDoFormulario = useWatch({ control }) ?? {};
  const chaveDosValores = JSON.stringify(valoresDoFormulario);
  const dadosDoRascunho = useMemo(() => {
    const lidos = JSON.parse(chaveDosValores) as Record<string, unknown>;
    const limpos: Record<string, unknown> = {};
    for (const [campo, valor] of Object.entries(lidos)) {
      if (CAMPOS_FORA_DO_RASCUNHO.includes(campo)) continue;
      limpos[campo] = valor;
    }
    return { ...limpos, isReverse, isUrgent };
  }, [chaveDosValores, isReverse, isUrgent]);
  const temDadosDeColeta = useCallback(
    (d: Record<string, unknown>) =>
      String(d.endereco_coleta ?? "").trim() !== "" ||
      Number(d.qtd_volumes ?? 0) > 0 ||
      Number(d.peso_estimado_kg ?? 0) > 0,
    [],
  );
  const retomarRascunho = useCallback(
    (d: Record<string, unknown>) => {
      reset(d as Partial<Pickup>);
      setIsReverse(Boolean(d.isReverse));
      setIsUrgent(Boolean(d.isUrgent));
    },
    [reset],
  );
  const {
    pendente: rascunhoPendente,
    continuar: continuarRascunho,
    comecarDeNovo: recomecarRascunho,
    concluir: concluirRascunho,
  } = useRascunhoFluxo({
    fluxo: "coleta-nova",
    dados: dadosDoRascunho,
    temConteudo: temDadosDeColeta,
    aoRetomar: retomarRascunho,
    ativo: open && !pickup?.id,
  });

  // Etapa 076: Esc e clique fora só abandonam a coleta depois de confirmar.
  const { confirm } = useConfirm();
  const guard = useDirtyDialogGuard({
    isDirty,
    confirm,
    onConfirmClose: () => onOpenChange(false),
  });

  // Etapa 091: a coleta em andamento sobrevive ao fechamento da aba, guardada
  // por usuario. Nenhum campo deste formulario e documento ou telefone, entao
  // o rascunho nao leva dado pessoal para o navegador.
  const usuarioAtual = useAuthOpcional()?.user;
  const rascunho = useRascunhoFluxo<RascunhoColeta>({
    chave: "coleta-nova",
    usuarioId: usuarioAtual?.id,
  });
  const salvarRascunhoColeta = rascunho.salvar;
  const descartarRascunhoColeta = rascunho.descartar;

  useEffect(() => {
    if (!open || pickup) return;
    // eslint-disable-next-line react-hooks/incompatible-library
    const inscricao = watch((values) => {
      if (!values.endereco_coleta && !values.fornecedor_id) return;
      salvarRascunhoColeta({
        fornecedor_id: values.fornecedor_id ?? "",
        endereco_coleta: values.endereco_coleta ?? "",
        tipo_coleta: values.tipo_coleta ?? "transportadora",
        transportadora_id: values.transportadora_id ?? "",
        data_prevista_coleta: values.data_prevista_coleta ?? "",
        qtd_volumes: values.qtd_volumes ?? 0,
        peso_estimado_kg: values.peso_estimado_kg ?? 0,
        observacoes: values.observacoes ?? "",
        custo_estimado: values.custo_estimado ?? 0,
        is_reverse: isReverse,
        is_urgent: isUrgent,
      });
    });
    return () => inscricao.unsubscribe();
  }, [
    open,
    pickup,
    watch,
    salvarRascunhoColeta,
    isReverse,
    isUrgent,
  ]);

  const retomarColetaRascunho = () => {
    const dados = rascunho.pendente?.dados;
    if (!dados) return;
    reset(dados);
    setIsReverse(Boolean(dados.is_reverse));
    setIsUrgent(Boolean(dados.is_urgent));
    rascunho.continuar();
    toast({
      title: "Coleta retomada",
      description: "Os dados guardados voltaram para o formulário.",
    });
  };

  const descartarColetaRascunho = () => {
    rascunho.comecarDeNovo();
  };

  useEffect(() => {
    if (open) {
      fetchDropdowns();
      if (pickup) {
        const date = pickup.data_prevista_coleta
          ? new Date(pickup.data_prevista_coleta).toISOString().split("T")[0]
          : "";
        reset({ ...pickup, data_prevista_coleta: date });
        // Etapa 064: resincroniza estados fora do react-hook-form ao trocar de coleta
        setIsReverse(pickup.is_reverse ?? false);
        setIsUrgent(pickup.is_urgent ?? false);
      } else {
        reset({
          fornecedor_id: "",
          endereco_coleta: "",
          tipo_coleta: "transportadora",
          transportadora_id: "",
          data_prevista_coleta: "",
          qtd_volumes: 0,
          peso_estimado_kg: 0,
          status: "aguardando_liberacao",
          observacoes: "",
        });
        setIsReverse(false);
        setIsUrgent(false);
      }
    }
  }, [open, pickup, reset]);

  const fetchDropdowns = async () => {
    const { data: forn } = await supabase
      .from("fornecedores")
      .select("id, nome_fantasia, razao_social")
      .is("deleted_at", null)
      .limit(500);
    const { data: trans } = await supabase
      .from("transportadoras")
      .select("id, nome_fantasia")
      .is("deleted_at", null)
      .limit(200);
    if (forn) setFornecedores(forn);
    if (trans) setTransportadoras(trans);
  };

  const onSubmit = async (values: Partial<Pickup>) => {
    setLoading(true);
    try {
      // O corpo da escrita sai de uma lista explicita das colunas que esta tela
      // edita. Espalhar `values` levava tudo o que o `reset` da linha 101
      // carregou do registro lido: as relacoes da query (`fornecedores`,
      // `transportadoras`, que nao sao colunas de `coletas` e fazem o PostgREST
      // recusar o PATCH com PGRST204) e as colunas de sistema (`id`,
      // `created_at`, `version`). Resultado: a edicao nunca salvava.
      const payload: ColetaUpdate = {
        status: values.status,
        tipo_coleta: values.tipo_coleta,
        endereco_coleta: values.endereco_coleta,
        qtd_volumes: Number(values.qtd_volumes),
        peso_estimado_kg: Number(values.peso_estimado_kg),
        custo_estimado: Number(values.custo_estimado || 0),
        fornecedor_id: values.fornecedor_id || null,
        transportadora_id: values.transportadora_id || null,
        data_prevista_coleta: values.data_prevista_coleta || null,
        is_reverse: isReverse,
        is_urgent: isUrgent,
        observacoes: isReverse
          ? comPrefixoReversa(values.observacoes)
          : values.observacoes,
      };

      let error;
      let updatedStatus: string | null = null;
      if (pickup?.id) {
        // Travamento otimista (ficha 01-05): este formulário reescreve o
        // registro inteiro, então salvar sem conferir a versão apagava em
        // silêncio a edição de outro usuário. `version` nula (linha anterior à
        // coluna) cai no caminho sem filtro, para não travar o salvamento.
        const consulta = supabase
          .from("coletas")
          .update(payload, { count: "exact" })
          .eq("id", pickup.id);
        const { error: err, count } =
          pickup.version == null
            ? await consulta
            : await consulta.eq("version", pickup.version);
        error = err;
        if (!err) {
          assertAtualizou(count);
          if (payload.status) {
            updatedStatus = payload.status as string;
          }
        }
      } else {
        // Criacao sem numero_coleta: o DEFAULT da coluna
        // (proximo_numero_coleta) numera COL-<ano>-<seq> a partir de
        // coleta_seq. Mandar um valor gerado no cliente furava a sequencia e
        // podia colidir com o UNIQUE da coluna.
        // O campo existe no formulario so' para leitura e comeca vazio: se a
        // chave viajasse como "", o DEFAULT nao seria acionado e o trigger
        // de regras de negocio quebraria ao ler o numero como inteiro.
        const { error: err } = await supabase.from("coletas").insert({
          ...payload,
          numero_coleta: null,
        } as unknown as ColetaInsert);
        error = err;
      }

      if (error) throw error;

      if (updatedStatus && pickup?.id) {
        await onStatusChange("coleta", pickup.id, {
          status: updatedStatus,
          ...payload,
        });
      }

      // Coleta gravada: o rascunho cumpriu o papel.
      descartarRascunhoColeta();
      toast({
        title: pickup ? "Injeção Atualizada" : "Protocolo Injetado",
        description: "O fluxo de coleta foi sincronizado na rede Nexus.",
      });
      concluirRascunho();
      setIsReverse(false);
      setIsUrgent(false);
      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      const error = err as Error;
      toast({
        title: "Falha Crítica_NODE",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // `watch()` do react-hook-form nao pode ser memoizado pelo React Compiler
  // (retorna funcao fechada sobre o store interno do form). O valor e lido a
  // cada render normalmente; o componente apenas fica fora da otimizacao.
  const tipoColeta = watch("tipo_coleta");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        {...guard}
        className="sm:max-w-[700px] max-h-[95vh] overflow-y-auto bg-black/95 border-white/10 backdrop-blur-2xl rounded-[2.5rem] p-8 scrollbar-none shadow-2xl"
      >
        <DialogHeader className="mb-8">
          <div className="flex items-center justify-between">
            <DialogTitle className="font-black text-3xl tracking-tighter uppercase italic text-white flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/20">
                {pickup ? (
                  <Zap className="w-6 h-6 text-primary" />
                ) : (
                  <Plus className="w-6 h-6 text-primary" />
                )}
              </div>
              {pickup ? "Editar Protocolo" : "Injetar Coleta_Grid"}
            </DialogTitle>
            <div className="flex items-center gap-2 bg-white/5 p-1 rounded-full border border-white/10">
              <Button
                type="button"
                variant={!isReverse ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setIsReverse(false)}
                className="h-8 px-4 rounded-full text-[9px] font-black uppercase tracking-widest"
              >
                Inbound
              </Button>
              <Button
                type="button"
                variant={isReverse ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setIsReverse(true)}
                className="h-8 px-4 rounded-full text-[9px] font-black uppercase tracking-widest gap-2"
              >
                <HistoryIcon className="w-3 h-3" /> Reversa
              </Button>
              <Button
                type="button"
                variant={isUrgent ? "destructive" : "ghost"}
                size="sm"
                onClick={() => setIsUrgent(!isUrgent)}
                className={cn(
                  "h-8 px-4 rounded-full text-[9px] font-black uppercase tracking-widest gap-2",
                  isUrgent &&
                    "bg-orange-500 text-white hover:bg-orange-600 border-none",
                )}
              >
                <Zap className="w-3 h-3" /> Urgente
              </Button>
            </div>
          </div>
        </DialogHeader>

        {!pickup?.id && rascunhoPendente && (
          <RetomadaRascunho
            fluxo="coleta"
            salvoEm={rascunhoPendente.salvoEm}
            onContinuar={continuarRascunho}
            onComecarDeNovo={recomecarRascunho}
          />
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {rascunho.pendente && !isDirty && !pickup && (
            <Alert className="border-primary/40 bg-primary/5">
              <AlertDescription className="text-xs text-white/70 space-y-3">
                <p className="flex items-center gap-2 font-bold uppercase tracking-wider text-primary">
                  <HistoryIcon className="w-4 h-4" />
                  Coleta começada
                </p>
                <p>
                  {rascunho.pendente.dados.endereco_coleta ||
                    "Endereço ainda não informado"}
                  {rascunho.pendente.dados.data_prevista_coleta
                    ? ` · ${rascunho.pendente.dados.data_prevista_coleta}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={retomarColetaRascunho}
                    className="gap-2"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Continuar de onde parei
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={descartarColetaRascunho}
                    className="gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Começar do zero
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label
                htmlFor="numero_coleta"
                className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
              >
                Manifesto_ID
              </Label>
              <div className="relative group">
                <div className="absolute inset-0 bg-primary/10 rounded-xl blur-lg opacity-0 group-focus-within:opacity-100 transition-opacity" />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                <Input
                  id="numero_coleta"
                  {...register("numero_coleta")}
                  readOnly={!pickup?.id}
                  placeholder={
                    pickup?.id ? undefined : "Automático (COL-AAAA-NNNN)"
                  }
                  className="h-14 pl-12 rounded-2xl bg-white/5 border-white/10 font-black uppercase tracking-widest text-sm focus:border-primary/50 transition-all"
                />
                {!pickup?.id && (
                  <p className="text-[10px] text-white/40 mt-1">
                    Gerado pelo banco na criação, pela sequência oficial de
                    coletas.
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <Label
                htmlFor="status"
                className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
              >
                Status Inicial
              </Label>
              <Select
                value={watch("status")}
                onValueChange={(val: ColetaStatus) => setValue("status", val)}
              >
                <SelectTrigger className="h-14 rounded-2xl bg-white/5 border-white/10 font-black uppercase tracking-widest text-[10px]">
                  <SelectValue placeholder="Selecione o status" />
                </SelectTrigger>
                <SelectContent className="bg-black border-white/10 backdrop-blur-xl">
                  <SelectItem value="aguardando_liberacao">
                    Aguardando_Node
                  </SelectItem>
                  <SelectItem value="solicitada">Solicitada_Queue</SelectItem>
                  <SelectItem value="em_transito">Em_Transito_Live</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">
              Fornecedor_Target
            </Label>
            <Select
              value={watch("fornecedor_id") || ""}
              onValueChange={(val) => setValue("fornecedor_id", val)}
            >
              <SelectTrigger className="h-14 rounded-2xl bg-white/5 border-white/10 font-bold uppercase tracking-widest text-xs">
                <SelectValue placeholder="Selecione o fornecedor na rede" />
              </SelectTrigger>
              <SelectContent>
                {fornecedores.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.nome_fantasia || f.razao_social}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <Label
              htmlFor="endereco_coleta"
              className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
            >
              Endereço de Origem
            </Label>
            <div className="relative group">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
              <Input
                id="endereco_coleta"
                {...register("endereco_coleta", { required: true })}
                placeholder="Rua, Número, Bairro, Cidade - UF"
                className="h-14 pl-12 rounded-2xl bg-white/5 border-white/10 italic"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">
                Protocolo de Transporte
              </Label>
              <Select
                value={watch("tipo_coleta")}
                onValueChange={(val: ColetaTipo) =>
                  setValue("tipo_coleta", val)
                }
              >
                <SelectTrigger className="h-14 rounded-2xl bg-white/5 border-white/10 font-black uppercase tracking-widest text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="transportadora">
                    Logística Tradicional
                  </SelectItem>
                  <SelectItem value="lalamove">
                    Lalamove (Uber_Carga)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {tipoColeta === "transportadora" && (
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40">
                  Transportadora_Node
                </Label>
                <Select
                  value={watch("transportadora_id") || ""}
                  onValueChange={(val) => setValue("transportadora_id", val)}
                >
                  <SelectTrigger className="h-14 rounded-2xl bg-white/5 border-white/10 font-black uppercase tracking-widest text-[10px]">
                    <SelectValue placeholder="Selecione a transportadora" />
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
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-white/[0.02] p-6 rounded-[2rem] border border-white/5">
            <div className="space-y-3">
              <Label
                htmlFor="data_prevista_coleta"
                className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
              >
                Data_SLA
              </Label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                <Input
                  id="data_prevista_coleta"
                  type="date"
                  {...register("data_prevista_coleta")}
                  className="h-14 pl-12 rounded-2xl bg-black/40 border-white/10 text-white font-black uppercase text-[11px]"
                />
              </div>
            </div>
            <div className="space-y-3">
              <Label
                htmlFor="qtd_volumes"
                className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
              >
                Volumes
              </Label>
              <div className="relative">
                <Package className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                <Input
                  id="qtd_volumes"
                  type="number"
                  {...register("qtd_volumes")}
                  className="h-14 pl-12 rounded-2xl bg-black/40 border-white/10 font-black text-2xl italic tracking-tighter"
                />
              </div>
            </div>
            <div className="space-y-3">
              <Label
                htmlFor="peso_estimado_kg"
                className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
              >
                Peso Est. (KG)
              </Label>
              <div className="relative">
                <Truck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
                <Input
                  id="peso_estimado_kg"
                  type="number"
                  step="0.01"
                  {...register("peso_estimado_kg")}
                  className="h-14 pl-12 rounded-2xl bg-black/40 border-white/10 font-black text-2xl italic tracking-tighter"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Label
              htmlFor="observacoes"
              className="text-[10px] font-black uppercase tracking-[0.4em] text-white/40"
            >
              Logs_Node Observações
            </Label>
            <Textarea
              id="observacoes"
              {...register("observacoes")}
              placeholder="Informações adicionais para a rede de coleta..."
              className="min-h-[120px] rounded-[1.5rem] bg-white/5 border-white/10 italic text-sm p-6"
            />
          </div>

          <DialogFooter className="pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-14 px-8 rounded-2xl font-black uppercase tracking-widest text-[10px] border-2"
            >
              CANCELAR_LOG
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="h-14 px-12 rounded-2xl font-black uppercase tracking-widest text-[10px] bg-primary text-white shadow-2xl shadow-primary/20 hover:scale-[1.02] transition-all group"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 mr-3 animate-spin" />
              ) : (
                <Zap className="w-5 h-5 mr-3 animate-pulse group-hover:scale-125 transition-transform" />
              )}
              {pickup ? "AUTORIZAR_ATUALIZAÇÃO" : "INJETAR_COLETA_REDE"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
