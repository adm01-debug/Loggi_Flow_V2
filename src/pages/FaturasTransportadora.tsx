/* eslint-disable max-lines */
/**
 * Fase 8 do plano Braspress (etapas 117 a 125): conferencia das faturas da
 * transportadora. As tabelas `faturas_transportadora` e `itens_fatura` existiam
 * desde a migration `20261207220000` sem nenhuma tela — o valor cobrado nao
 * tinha onde ser comparado com o frete cotado. Esta tela fecha o ciclo: importa
 * os CT-es, vincula o frete cotado de `entregas.valor_frete`, aponta divergencia
 * de valor e de peso (`entregas.peso_kg`/`peso_cubado_kg`),
 * alerta vencimento e gera a contestacao para a transportadora.
 */
import { useMemo, useRef, useState } from "react";
import type { Database } from "@/integrations/supabase/types";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { EmptyState } from "@/components/common/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Mail,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { assertGravou } from "@/lib/conflitoVersao";
import { formatCurrency, parseLocaleNumber } from "@/lib/formatters";
import { readSheetRows } from "@/lib/conciliacaoImport";
import { baixarModeloItens } from "@/lib/faturas/planilhaImport";
import {
  ROTULO_STATUS_FATURA,
  STATUS_FATURA,
  alertaDeVencimento,
  classificarItem,
  excessoDePeso,
  itensDaPlanilha,
  montarEmailDeContestacao,
  pesoConhecido,
  quilos,
  resumoDaConferencia,
  type ItemImportado,
  type StatusFatura,
  type StatusItem,
} from "@/lib/faturas/fatura";
import { cn } from "@/lib/utils";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

interface ItemFatura {
  id: string;
  numero_cte: string | null;
  chave_cte: string | null;
  chave_nfe: string | null;
  valor_cobrado: number;
  valor_cotado: number | null;
  peso_cobrado_kg: number | null;
  peso_conhecido_kg: number | null;
  status: StatusItem;
  motivo_divergencia: string | null;
  entrega_valor_frete: number | null;
  entrega_id: string | null;
  numero_entrega: string | number | null;
}

interface Fatura {
  id: string;
  transportadora_id: string;
  numero: string;
  serie: string | null;
  emissao: string | null;
  vencimento: string | null;
  valor_total: number | null;
  boleto_url: string | null;
  linha_digitavel: string | null;
  status: StatusFatura;
  motivo_cancelamento: string | null;
  observacoes: string | null;
  transportadoras: {
    nome_fantasia: string | null;
    razao_social: string;
  } | null;
  itens_fatura: ItemFatura[];
}

interface FormularioFatura {
  id: string | null;
  transportadora_id: string;
  numero: string;
  serie: string;
  emissao: string;
  vencimento: string;
  valor_total: string;
  linha_digitavel: string;
  boleto_url: string;
  observacoes: string;
}

const FORMULARIO_VAZIO: FormularioFatura = {
  id: null,
  transportadora_id: "",
  numero: "",
  serie: "",
  emissao: "",
  vencimento: "",
  valor_total: "",
  linha_digitavel: "",
  boleto_url: "",
  observacoes: "",
};

/** Cotado que vale na conferencia: o do item e, na falta dele, o da entrega casada. */
const cotadoDoItem = (item: ItemFatura): number | null =>
  item.valor_cotado ?? item.entrega_valor_frete ?? null;

const varianteDoStatus = (status: StatusItem) => {
  if (status === "divergente") return "destructive" as const;
  if (status === "conciliado") return "secondary" as const;
  return "outline" as const;
};

const descricaoVazia = (admin: boolean) =>
  admin
    ? "Cadastre a fatura que a transportadora enviou e importe os CT-es para conferir o frete."
    : "Assim que o financeiro cadastrar uma fatura, ela aparece aqui.";

const pesoOuTraco = (peso: number | null) =>
  peso === null ? "-" : quilos(peso);

const dataBr = (iso?: string | null) => {
  if (!iso) return "-";
  const partes = String(iso).slice(0, 10).split("-");
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : iso;
};

const nomeDaTransportadora = (fatura: Fatura) =>
  fatura.transportadoras?.nome_fantasia ||
  fatura.transportadoras?.razao_social ||
  "Transportadora";

const SELECAO_FATURA = `
  id, transportadora_id, numero, serie, emissao, vencimento, valor_total,
  boleto_url, linha_digitavel, status, observacoes, motivo_cancelamento,
  transportadoras ( nome_fantasia, razao_social ),
  itens_fatura (
    id, numero_cte, chave_cte, chave_nfe, valor_cobrado, valor_cotado,
    peso_cobrado_kg, status, motivo_divergencia, entrega_id,
    entregas ( valor_frete, numero_entrega, peso_kg, peso_cubado_kg )
  )
`;

const normalizarFatura = (linha: Record<string, unknown>): Fatura => {
  const itens = Array.isArray(linha.itens_fatura) ? linha.itens_fatura : [];
  return {
    ...(linha as unknown as Fatura),
    itens_fatura: itens.map((item) => {
      const bruto = item as Record<string, unknown> & {
        entregas?: {
          valor_frete: number | null;
          numero_entrega: number | null;
          peso_kg: number | null;
          peso_cubado_kg: number | null;
        } | null;
      };
      return {
        ...(bruto as unknown as ItemFatura),
        entrega_valor_frete: bruto.entregas?.valor_frete ?? null,
        entrega_id: (bruto.entrega_id as string | null) ?? null,
        numero_entrega: bruto.entregas?.numero_entrega ?? null,
        peso_conhecido_kg: pesoConhecido(
          bruto.entregas?.peso_kg,
          bruto.entregas?.peso_cubado_kg,
        ),
      };
    }),
  };
};

/** Cotado de lastro: primeiro o valor que veio na planilha, depois o frete da
 * entrega casada pelo CT-e (via `envios_transportadora`) e, por ultimo, pela
 * chave da NF-e. A entrega e procurada mesmo quando a planilha traz o cotado,
 * porque e dela que sai o peso conhecido. */
type CotadoResolvido = { valor: number | null; entregaId: string | null };

const SEM_COTADO: CotadoResolvido = { valor: null, entregaId: null };

/** O numero do CT-e e sequencia de cada transportadora: so vale dentro da dona
 * da fatura. A chave de acesso ja e unica. */
async function cotadoPorCte(
  item: ItemImportado,
  transportadoraId: string,
): Promise<CotadoResolvido> {
  if (!item.chave_cte && !item.numero_cte) return SEM_COTADO;

  let consulta = supabase
    .from("envios_transportadora")
    .select("entrega_id")
    .is("deleted_at", null)
    .limit(1);
  consulta = item.chave_cte
    ? consulta.eq("chave_cte", item.chave_cte)
    : consulta
        .eq("numero_cte", item.numero_cte as string)
        .eq("transportadora_id", transportadoraId);
  const { data: envios, error } = await consulta;
  if (error) throw error;

  const entregaId = envios?.[0]?.entrega_id ?? null;
  if (!entregaId) return SEM_COTADO;

  const { data: entrega, error: erroEntrega } = await supabase
    .from("entregas")
    .select("valor_frete")
    .eq("id", entregaId)
    .maybeSingle();
  if (erroEntrega) throw erroEntrega;

  return {
    valor:
      typeof entrega?.valor_frete === "number" ? entrega.valor_frete : null,
    entregaId,
  };
}

async function cotadoPorNfe(chaveNfe: string | null): Promise<CotadoResolvido> {
  if (!chaveNfe) return SEM_COTADO;

  const { data: entrega, error } = await supabase
    .from("entregas")
    .select("id, valor_frete")
    .eq("chave_nfe", chaveNfe)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!entrega) return SEM_COTADO;

  return {
    valor: typeof entrega.valor_frete === "number" ? entrega.valor_frete : null,
    entregaId: entrega.id,
  };
}

async function resolverCotado(
  item: ItemImportado,
  transportadoraId: string,
): Promise<CotadoResolvido> {
  const porCte = await cotadoPorCte(item, transportadoraId);
  const casada =
    porCte.valor !== null ? porCte : await cotadoPorNfe(item.chave_nfe);
  return {
    valor: item.valor_cotado ?? casada.valor,
    entregaId:
      casada.valor !== null
        ? casada.entregaId
        : (porCte.entregaId ?? casada.entregaId),
  };
}

export default function FaturasTransportadora() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const inputArquivoRef = useRef<HTMLInputElement | null>(null);

  const [filtroStatus, setFiltroStatus] = useState<string>("todas");
  const [formulario, setFormulario] = useState<FormularioFatura | null>(null);
  const [faturaAberta, setFaturaAberta] = useState<string | null>(null);
  const [importandoNaFatura, setImportandoNaFatura] = useState<string | null>(
    null,
  );
  const [previaImportacao, setPreviaImportacao] = useState<{
    faturaId: string;
    itens: ItemImportado[];
    ignoradas: number;
    ilegiveis: number;
  } | null>(null);
  const [contestacao, setContestacao] = useState<{
    assunto: string;
    corpo: string;
  } | null>(null);
  const [emailTransportadora, setEmailTransportadora] = useState("");

  const {
    data: faturas = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["faturas-transportadora"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("faturas_transportadora")
        .select(SELECAO_FATURA)
        .is("deleted_at", null)
        .order("vencimento", { ascending: true, nullsFirst: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []).map((linha) =>
        normalizarFatura(linha as unknown as Record<string, unknown>),
      );
    },
  });

  const { data: transportadoras = [] } = useQuery({
    queryKey: ["faturas-transportadoras-lista"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transportadoras_publicas")
        .select("id, nome_fantasia, razao_social")
        .is("deleted_at", null)
        .order("nome_fantasia", { ascending: true });
      if (error) throw error;
      return (data ?? []).flatMap((t) =>
        t.id != null && t.razao_social != null
          ? [{ id: t.id, nome_fantasia: t.nome_fantasia, razao_social: t.razao_social }]
          : [],
      );
    },
  });

  const salvarFatura = useMutation({
    mutationFn: async (dados: FormularioFatura) => {
      const corpo = {
        transportadora_id: dados.transportadora_id,
        numero: dados.numero.trim(),
        serie: dados.serie.trim() || null,
        emissao: dados.emissao || null,
        vencimento: dados.vencimento || null,
        valor_total: parseLocaleNumber(dados.valor_total),
        linha_digitavel: dados.linha_digitavel.trim() || null,
        boleto_url: dados.boleto_url.trim() || null,
        observacoes: dados.observacoes.trim() || null,
      };
      if (dados.id) {
        const { error } = await supabase
          .from("faturas_transportadora")
          .update(corpo)
          .eq("id", dados.id);
        if (error) throw error;
        return dados.id;
      }
      const { data, error } = await supabase
        .from("faturas_transportadora")
        .insert(corpo)
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      toast.success("Fatura salva");
      setFormulario(null);
      setFaturaAberta(id);
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) =>
      toast.error(`Nao foi possivel salvar: ${erro.message}`),
  });

  const excluirFatura = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("faturas_transportadora")
        .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover a fatura");
    },
    onSuccess: () => {
      toast.success("Fatura removida");
      setFaturaAberta(null);
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) =>
      toast.error(`Nao foi possivel remover: ${erro.message}`),
  });

  const alterarStatusFatura = useMutation({
    mutationFn: async ({
      id,
      status,
      motivo,
    }: {
      id: string;
      status: StatusFatura;
      motivo?: string;
    }) => {
      // E365: cancelar exige motivo — o banco recusa fatura cancelada sem ele.
      const alteracao: Database["public"]["Tables"]["faturas_transportadora"]["Update"] = {
        status: status as Database["public"]["Enums"]["fatura_status"],
      };
      if (status === "cancelada") {
        // motivo_cancelamento vem da migration 20261230121500; o types
        // candidato do banco so o traz depois do apply.
        (alteracao as { motivo_cancelamento?: string | null }).motivo_cancelamento =
          motivo ?? null;
      }
      const { error, count } = await supabase
        .from("faturas_transportadora")
        .update(alteracao, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Mudar o status da fatura");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) =>
      toast.error(`Nao foi possivel mudar o status: ${erro.message}`),
  });

  // E365: cancelar exige motivo. Fatura cancelada sem porquê não se explica depois.
  const cancelarFatura = (fatura: Fatura) => {
    const motivo = window.prompt(
      `Motivo do cancelamento da fatura ${fatura.numero}:`,
    );
    if (motivo === null) return;
    const limpo = motivo.trim();
    if (!limpo) {
      toast.error("Informe o motivo do cancelamento.");
      return;
    }
    alterarStatusFatura.mutate(
      { id: fatura.id, status: "cancelada", motivo: limpo },
      {
        onSuccess: () => {
          toast.success("Fatura cancelada");
          setFaturaAberta(null);
        },
      },
    );
  };

  const importarItens = useMutation({
    mutationFn: async ({
      faturaId,
      itens,
    }: {
      faturaId: string;
      itens: ItemImportado[];
    }) => {
      const fatura = faturas.find((atual) => atual.id === faturaId);
      if (!fatura) throw new Error("Fatura nao encontrada");
      const resolvidos = await Promise.all(
        itens.map(async (item) => {
          const cotado = await resolverCotado(item, fatura.transportadora_id);
          return {
            fatura_id: faturaId,
            numero_cte: item.numero_cte,
            chave_cte: item.chave_cte,
            chave_nfe: item.chave_nfe,
            valor_cobrado: item.valor_cobrado,
            valor_cotado: cotado.valor,
            peso_cobrado_kg: item.peso_cobrado_kg,
            entrega_id: cotado.entregaId,
            status: "pendente" as StatusItem,
          };
        }),
      );

      const { error } = await supabase.from("itens_fatura").insert(resolvidos);
      if (error) throw error;

      const { error: erroStatus, count } = await supabase
        .from("faturas_transportadora")
        .update({ status: "em_conferencia" }, { count: "exact" })
        .eq("id", faturaId)
        .in("status", ["recebida", "em_conferencia"]);
      if (erroStatus) throw erroStatus;
      assertGravou(count, "Importar os CT-es da fatura");

      return resolvidos.length;
    },
    onSuccess: (quantidade) => {
      toast.success(`${quantidade} CT-e(s) importado(s)`);
      setPreviaImportacao(null);
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) => toast.error(`Falha ao importar: ${erro.message}`),
  });

  const aplicarConferencia = useMutation({
    mutationFn: async ({ fatura }: { fatura: Fatura }) => {
      const atualizacoes = fatura.itens_fatura.map((item) => {
        const conferido = classificarItem({
          ...item,
          valor_cotado: cotadoDoItem(item),
        });
        return {
          id: item.id,
          fatura_id: fatura.id,
          numero_cte: item.numero_cte,
          chave_cte: item.chave_cte,
          chave_nfe: item.chave_nfe,
          valor_cobrado: item.valor_cobrado,
          valor_cotado: cotadoDoItem(item),
          peso_cobrado_kg: item.peso_cobrado_kg,
          entrega_id: item.entrega_id,
          status: conferido.status,
          motivo_divergencia: conferido.motivo,
        };
      });
      if (atualizacoes.length === 0) return;
      const { error } = await supabase
        .from("itens_fatura")
        .upsert(atualizacoes);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Conferencia aplicada");
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) =>
      toast.error(`Falha na conferencia: ${erro.message}`),
  });

  const marcarItem = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: StatusItem }) => {
      const { error, count } = await supabase
        .from("itens_fatura")
        .update({ status }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Marcar o CT-e");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["faturas-transportadora"] });
    },
    onError: (erro: Error) =>
      toast.error(`Nao foi possivel marcar o CT-e: ${erro.message}`),
  });

  const faturasFiltradas = useMemo(
    () =>
      filtroStatus === "todas"
        ? faturas
        : faturas.filter((fatura) => fatura.status === filtroStatus),
    [faturas, filtroStatus],
  );

  const indicadores = useMemo(() => {
    let vencidas = 0;
    let proximas = 0;
    let divergentes = 0;
    let emAberto = 0;
    for (const fatura of faturas) {
      const alerta = alertaDeVencimento(fatura);
      if (alerta.nivel === "vencida") vencidas += 1;
      if (alerta.nivel === "proxima" || alerta.nivel === "vence_hoje")
        proximas += 1;
      if (fatura.status !== "paga" && fatura.status !== "cancelada")
        emAberto += 1;
      divergentes += resumoDaConferencia(
        fatura.itens_fatura.map((item) => ({
          ...item,
          valor_cotado: cotadoDoItem(item),
        })),
      ).divergentes;
    }
    return { vencidas, proximas, divergentes, emAberto };
  }, [faturas]);

  const resumoDe = (fatura: Fatura) =>
    resumoDaConferencia(
      fatura.itens_fatura.map((item) => ({
        ...item,
        valor_cotado: cotadoDoItem(item),
      })),
    );

  const faturaSelecionada =
    faturas.find((fatura) => fatura.id === faturaAberta) ?? null;

  const abrirNova = () =>
    setFormulario({
      ...FORMULARIO_VAZIO,
      transportadora_id: transportadoras[0]?.id ?? "",
    });

  const abrirEdicao = (fatura: Fatura) =>
    setFormulario({
      id: fatura.id,
      transportadora_id: fatura.transportadora_id,
      numero: fatura.numero,
      serie: fatura.serie ?? "",
      emissao: fatura.emissao?.slice(0, 10) ?? "",
      vencimento: fatura.vencimento?.slice(0, 10) ?? "",
      valor_total:
        fatura.valor_total === null ? "" : String(fatura.valor_total),
      linha_digitavel: fatura.linha_digitavel ?? "",
      boleto_url: fatura.boleto_url ?? "",
      observacoes: fatura.observacoes ?? "",
    });

  const abrirImportacao = (faturaId: string) => {
    setImportandoNaFatura(faturaId);
    inputArquivoRef.current?.click();
  };

  const lerPlanilha = async (arquivo: File) => {
    const faturaId = importandoNaFatura;
    if (!faturaId) return;
    try {
      const linhas = await readSheetRows(arquivo);
      const resultado = itensDaPlanilha(linhas);
      if (resultado.itens.length === 0) {
        toast.error(
          `Nenhum CT-e valido na planilha (${resultado.ignoradas} linha(s) sem identificacao, ${resultado.ilegiveis} sem valor legivel)`,
        );
        return;
      }
      setPreviaImportacao({ faturaId, ...resultado });
    } catch (erro) {
      toast.error(
        `Nao foi possivel ler a planilha: ${erro instanceof Error ? erro.message : "arquivo invalido"}`,
      );
    } finally {
      setImportandoNaFatura(null);
      if (inputArquivoRef.current) inputArquivoRef.current.value = "";
    }
  };

  const prepararContestacao = (fatura: Fatura) => {
    const email = montarEmailDeContestacao({
      numero: fatura.numero,
      transportadora: nomeDaTransportadora(fatura),
      emissao: fatura.emissao,
      vencimento: fatura.vencimento,
      itens: fatura.itens_fatura.map((item) => ({
        numero_cte: item.numero_cte,
        chave_cte: item.chave_cte,
        chave_nfe: item.chave_nfe,
        valor_cobrado: item.valor_cobrado,
        valor_cotado: cotadoDoItem(item),
        motivo: item.motivo_divergencia,
        peso_cobrado_kg: item.peso_cobrado_kg,
        peso_conhecido_kg: item.peso_conhecido_kg,
      })),
    });
    setEmailTransportadora("");
    setContestacao(email);
  };

  const enviarContestacao = () => {
    if (!contestacao) return;
    const destino = emailTransportadora.trim();
    if (!destino) {
      toast.error(
        "Informe o e-mail da transportadora para enviar a contestacao",
      );
      return;
    }
    const link = `mailto:${encodeURIComponent(destino)}?subject=${encodeURIComponent(
      contestacao.assunto,
    )}&body=${encodeURIComponent(contestacao.corpo)}`;
    window.open(link, "_self");

    if (faturaSelecionada) {
      alterarStatusFatura.mutate({
        id: faturaSelecionada.id,
        status: "contestada",
      });
      const divergentes = faturaSelecionada.itens_fatura.filter(
        (item) =>
          classificarItem({ ...item, valor_cotado: cotadoDoItem(item) })
            .status === "divergente",
      );
      for (const item of divergentes) {
        marcarItem.mutate({ id: item.id, status: "contestado" });
      }
    }
    setContestacao(null);
  };

  if (isError) {
    return (
      <ErrorState
        title="Nao foi possivel carregar as faturas"
        description="Tente novamente em instantes."
      />
    );
  }

  const conteudoDaLista = () => {
    if (isLoading)
      return (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Carregando faturas...
          </CardContent>
        </Card>
      );
    if (faturasFiltradas.length === 0)
      return (
        <EmptyState
          icon={FileSpreadsheet}
          title="Nenhuma fatura encontrada"
          description={descricaoVazia(isAdmin)}
        />
      );
    return (
      <div className="space-y-3">
        {faturasFiltradas.map((fatura) => {
          const alerta = alertaDeVencimento(fatura);
          const resumo = resumoDe(fatura);
          return (
            <Card
              key={fatura.id}
              className={cn(
                "cursor-pointer transition-colors hover:bg-muted/40",
                alerta.nivel === "vencida" && "border-destructive/60",
              )}
              onClick={() => setFaturaAberta(fatura.id)}
              {...ACIONAVEL}
              aria-label={`Abrir fatura ${fatura.numero}`}
              onKeyDown={onKeyDownAcionavel(() => setFaturaAberta(fatura.id))}
            >
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-[220px] space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{fatura.numero}</span>
                    <Badge variant="secondary">
                      {ROTULO_STATUS_FATURA[fatura.status]}
                    </Badge>
                    {alerta.nivel === "vencida" && (
                      <Badge variant="destructive">
                        Vencida ha {alerta.dias}d
                      </Badge>
                    )}
                    {(alerta.nivel === "proxima" ||
                      alerta.nivel === "vence_hoje") && (
                      <Badge className="bg-amber-500 text-white hover:bg-amber-500">
                        {alerta.nivel === "vence_hoje"
                          ? "Vence hoje"
                          : `Vence em ${alerta.dias}d`}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {`${nomeDaTransportadora(fatura)} · vencimento ${dataBr(fatura.vencimento)}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <div>
                    <p className="text-muted-foreground">Fatura</p>
                    <p className="font-medium">
                      {formatCurrency(fatura.valor_total)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">CT-es</p>
                    <p className="font-medium">{resumo.total}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Divergentes</p>
                    <p
                      className={cn(
                        "font-medium",
                        resumo.divergentes > 0 && "text-amber-600",
                      )}
                    >
                      {resumo.divergentes}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Diferenca</p>
                    <p
                      className={cn(
                        "font-medium",
                        resumo.divergentes > 0 && "text-amber-600",
                      )}
                    >
                      {formatCurrency(resumo.diferencaTotal)}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrirImportacao(fatura.id);
                      }}
                    >
                      <Upload className="mr-1 h-4 w-4" />
                      CT-es
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Editar fatura ${fatura.numero}`}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrirEdicao(fatura);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Faturas das Transportadoras"
          description="Conferencia de frete cotado x cobrado, vencimento e contestacao"
          icon={FileText}
          actions={
            isAdmin ? (
              <>
                <Button variant="outline" onClick={baixarModeloItens}>
                  <Download className="mr-2 h-4 w-4" />
                  Modelo de CT-es
                </Button>
                <Button onClick={abrirNova}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nova fatura
                </Button>
              </>
            ) : null
          }
        />

        <input
          ref={inputArquivoRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(evento) => {
            const arquivo = evento.target.files?.[0];
            if (arquivo) void lerPlanilha(arquivo);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Wallet className="h-4 w-4" /> Faturas em aberto
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {indicadores.emAberto}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <AlertTriangle className="h-4 w-4" /> Vencidas
              </CardTitle>
            </CardHeader>
            <CardContent
              className={cn(
                "text-2xl font-semibold",
                indicadores.vencidas > 0 && "text-destructive",
              )}
            >
              {indicadores.vencidas}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <CalendarClock className="h-4 w-4" /> Vencem em 7 dias
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold">
              {indicadores.proximas}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <AlertTriangle className="h-4 w-4" /> CT-es divergentes
              </CardTitle>
            </CardHeader>
            <CardContent
              className={cn(
                "text-2xl font-semibold",
                indicadores.divergentes > 0 && "text-amber-600",
              )}
            >
              {indicadores.divergentes}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select value={filtroStatus} onValueChange={setFiltroStatus}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todos os status</SelectItem>
              {STATUS_FATURA.map((status) => (
                <SelectItem key={status} value={status}>
                  {ROTULO_STATUS_FATURA[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {conteudoDaLista()}
      </div>

      <Dialog
        open={formulario !== null}
        onOpenChange={(aberto) => !aberto && setFormulario(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {formulario?.id ? "Editar fatura" : "Nova fatura"}
            </DialogTitle>
            <DialogDescription>
              Cabecalho da fatura recebida da transportadora.
            </DialogDescription>
          </DialogHeader>
          {formulario && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="fatura-transportadora">Transportadora</Label>
                <Select
                  value={formulario.transportadora_id}
                  onValueChange={(valor) =>
                    setFormulario({ ...formulario, transportadora_id: valor })
                  }
                >
                  <SelectTrigger id="fatura-transportadora">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {transportadoras.map((transportadora) => (
                      <SelectItem
                        key={transportadora.id}
                        value={transportadora.id}
                      >
                        {transportadora.nome_fantasia ||
                          transportadora.razao_social}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-numero">Numero</Label>
                <Input
                  id="fatura-numero"
                  value={formulario.numero}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      numero: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-serie">Serie</Label>
                <Input
                  id="fatura-serie"
                  value={formulario.serie}
                  onChange={(evento) =>
                    setFormulario({ ...formulario, serie: evento.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-emissao">Emissao</Label>
                <Input
                  id="fatura-emissao"
                  type="date"
                  value={formulario.emissao}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      emissao: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-vencimento">Vencimento</Label>
                <Input
                  id="fatura-vencimento"
                  type="date"
                  value={formulario.vencimento}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      vencimento: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-valor">Valor total (R$)</Label>
                <Input
                  id="fatura-valor"
                  inputMode="decimal"
                  value={formulario.valor_total}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      valor_total: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fatura-linha">Linha digitavel</Label>
                <Input
                  id="fatura-linha"
                  value={formulario.linha_digitavel}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      linha_digitavel: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="fatura-boleto">Link do boleto</Label>
                <Input
                  id="fatura-boleto"
                  value={formulario.boleto_url}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      boleto_url: evento.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="fatura-observacoes">Observacoes</Label>
                <Textarea
                  id="fatura-observacoes"
                  rows={2}
                  value={formulario.observacoes}
                  onChange={(evento) =>
                    setFormulario({
                      ...formulario,
                      observacoes: evento.target.value,
                    })
                  }
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormulario(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => formulario && salvarFatura.mutate(formulario)}
              disabled={
                !formulario ||
                salvarFatura.isPending ||
                !formulario.numero.trim() ||
                !formulario.transportadora_id
              }
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={previaImportacao !== null}
        onOpenChange={(aberto) => !aberto && setPreviaImportacao(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Conferir importacao dos CT-es</DialogTitle>
            <DialogDescription>
              {previaImportacao
                ? `${previaImportacao.itens.length} CT-e(s) prontos; ${previaImportacao.ignoradas} linha(s) sem identificacao e ${previaImportacao.ilegiveis} sem valor legivel ficaram de fora.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CT-e</TableHead>
                  <TableHead>NF-e</TableHead>
                  <TableHead className="text-right">Cobrado</TableHead>
                  <TableHead className="text-right">Cotado</TableHead>
                  <TableHead className="text-right">Peso cobrado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previaImportacao?.itens.map((item, indice) => (
                  <TableRow
                    key={`${item.numero_cte ?? item.chave_cte ?? indice}`}
                  >
                    <TableCell>
                      {item.numero_cte ?? item.chave_cte ?? "-"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.chave_nfe ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(item.valor_cobrado)}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.valor_cotado === null
                        ? "-"
                        : formatCurrency(item.valor_cotado)}
                    </TableCell>
                    <TableCell className="text-right">
                      {pesoOuTraco(item.peso_cobrado_kg)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviaImportacao(null)}>
              Cancelar
            </Button>
            <Button
              disabled={importarItens.isPending}
              onClick={() =>
                previaImportacao &&
                importarItens.mutate({
                  faturaId: previaImportacao.faturaId,
                  itens: previaImportacao.itens,
                })
              }
            >
              Importar {previaImportacao?.itens.length ?? 0} CT-e(s)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={faturaSelecionada !== null}
        onOpenChange={(aberto) => !aberto && setFaturaAberta(null)}
      >
        <DialogContent className="max-w-5xl">
          {faturaSelecionada && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  Fatura {faturaSelecionada.numero}
                  <Badge variant="secondary">
                    {ROTULO_STATUS_FATURA[faturaSelecionada.status]}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {nomeDaTransportadora(faturaSelecionada)} · emissao{" "}
                  {dataBr(faturaSelecionada.emissao)} · vencimento{" "}
                  {dataBr(faturaSelecionada.vencimento)} ·{" "}
                  {formatCurrency(faturaSelecionada.valor_total)}
                </DialogDescription>
                {faturaSelecionada.status === "cancelada" &&
                  faturaSelecionada.motivo_cancelamento && (
                    <p className="text-sm text-destructive">
                      Cancelada: {faturaSelecionada.motivo_cancelamento}
                    </p>
                  )}
              </DialogHeader>

              {(() => {
                const itens = faturaSelecionada.itens_fatura.map((item) => ({
                  ...item,
                  valor_cotado: cotadoDoItem(item),
                }));
                const resumo = resumoDaConferencia(itens);
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 text-sm">
                      <Badge variant="outline">{resumo.total} CT-es</Badge>
                      <Badge variant="outline" className="text-emerald-600">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        {resumo.conciliados} conciliados
                      </Badge>
                      <Badge variant="outline" className="text-amber-600">
                        <AlertTriangle className="mr-1 h-3 w-3" />
                        {resumo.divergentes} divergentes
                      </Badge>
                      <Badge variant="outline">
                        {resumo.semCotacao} sem cotacao
                      </Badge>
                      <Badge variant="outline">
                        {resumo.pesoAcima} com peso a mais
                      </Badge>
                      <Badge variant="outline">
                        diferenca {formatCurrency(resumo.diferencaTotal)}
                      </Badge>
                    </div>

                    <div className="max-h-[45vh] overflow-auto rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>CT-e</TableHead>
                            <TableHead>Entrega</TableHead>
                            <TableHead className="text-right">
                              Cobrado
                            </TableHead>
                            <TableHead className="text-right">Cotado</TableHead>
                            <TableHead className="text-right">
                              Diferenca
                            </TableHead>
                            <TableHead className="text-right">
                              Peso cobrado
                            </TableHead>
                            <TableHead className="text-right">
                              Peso conhecido
                            </TableHead>
                            <TableHead>Situacao</TableHead>
                            {isAdmin && (
                              <TableHead className="text-right">
                                Acoes
                              </TableHead>
                            )}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {itens.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={isAdmin ? 9 : 8}
                                className="py-8 text-center text-muted-foreground"
                              >
                                Nenhum CT-e importado nesta fatura.
                              </TableCell>
                            </TableRow>
                          ) : (
                            itens.map((item) => {
                              const conferido = classificarItem(item);
                              return (
                                <TableRow key={item.id}>
                                  <TableCell>
                                    {item.numero_cte ?? "-"}
                                  </TableCell>
                                  <TableCell className="text-muted-foreground">
                                    {item.numero_entrega ??
                                      item.chave_nfe ??
                                      "-"}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {formatCurrency(item.valor_cobrado)}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {item.valor_cotado === null
                                      ? "-"
                                      : formatCurrency(item.valor_cotado)}
                                  </TableCell>
                                  <TableCell
                                    className={cn(
                                      "text-right",
                                      conferido.status === "divergente" &&
                                        "font-medium text-amber-600",
                                    )}
                                  >
                                    {formatCurrency(conferido.diferenca)}
                                  </TableCell>
                                  <TableCell
                                    className={cn(
                                      "text-right",
                                      excessoDePeso(item) !== null &&
                                        "font-medium text-amber-600",
                                    )}
                                  >
                                    {pesoOuTraco(item.peso_cobrado_kg)}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {pesoOuTraco(item.peso_conhecido_kg)}
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant={varianteDoStatus(
                                        conferido.status,
                                      )}
                                    >
                                      {conferido.status}
                                      {conferido.motivo
                                        ? ` · ${conferido.motivo}`
                                        : ""}
                                    </Badge>
                                  </TableCell>
                                  {isAdmin && (
                                    <TableCell className="text-right">
                                      <div className="flex justify-end gap-1">
                                        {conferido.status === "divergente" && (
                                          <>
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() =>
                                                marcarItem.mutate({
                                                  id: item.id,
                                                  status: "aceito",
                                                })
                                              }
                                            >
                                              Aceitar
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() =>
                                                marcarItem.mutate({
                                                  id: item.id,
                                                  status: "contestado",
                                                })
                                              }
                                            >
                                              Contestar
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </TableCell>
                                  )}
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                );
              })()}

              {isAdmin && (
                <DialogFooter className="flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => abrirImportacao(faturaSelecionada.id)}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Importar CT-es
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      aplicarConferencia.mutate({ fatura: faturaSelecionada })
                    }
                    disabled={
                      aplicarConferencia.isPending ||
                      faturaSelecionada.itens_fatura.length === 0
                    }
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Aplicar conferencia
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => prepararContestacao(faturaSelecionada)}
                  >
                    <Mail className="mr-2 h-4 w-4" />
                    Contestar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      alterarStatusFatura.mutate({
                        id: faturaSelecionada.id,
                        status: "conciliada",
                      })
                    }
                  >
                    Marcar conciliada
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      alterarStatusFatura.mutate({
                        id: faturaSelecionada.id,
                        status: "paga",
                      })
                    }
                  >
                    Marcar paga
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => cancelarFatura(faturaSelecionada)}
                    disabled={
                      faturaSelecionada.status === "cancelada" ||
                      alterarStatusFatura.isPending
                    }
                  >
                    <Ban className="mr-2 h-4 w-4" />
                    Cancelar fatura
                  </Button>
                  <Button
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => excluirFatura.mutate(faturaSelecionada.id)}
                    disabled={excluirFatura.isPending}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remover
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={contestacao !== null}
        onOpenChange={(aberto) => !aberto && setContestacao(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Contestacao de frete</DialogTitle>
            <DialogDescription>
              Revise o texto e informe o e-mail da transportadora; o envio abre
              no seu cliente de e-mail e a fatura passa a "Contestada".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="contestacao-email">
                E-mail da transportadora
              </Label>
              <Input
                id="contestacao-email"
                type="email"
                placeholder="faturamento@transportadora.com.br"
                value={emailTransportadora}
                onChange={(evento) =>
                  setEmailTransportadora(evento.target.value)
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contestacao-assunto">Assunto</Label>
              <Input
                id="contestacao-assunto"
                value={contestacao?.assunto ?? ""}
                readOnly
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contestacao-corpo">Mensagem</Label>
              <Textarea
                id="contestacao-corpo"
                rows={12}
                className="font-mono text-xs"
                value={contestacao?.corpo ?? ""}
                onChange={(evento) =>
                  setContestacao(
                    contestacao
                      ? { ...contestacao, corpo: evento.target.value }
                      : null,
                  )
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContestacao(null)}>
              Cancelar
            </Button>
            <Button onClick={enviarContestacao}>
              <Mail className="mr-2 h-4 w-4" />
              Abrir e-mail e contestar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
