/* eslint-disable max-lines */
import { useState, useEffect, useCallback } from "react";
import { ColetaStatus } from "./types";
import { toast } from "sonner";
import { buildZappConversaUrl } from "@/lib/zappWeb";
import { formatCurrency } from "@/lib/formatters";
import { lerFreteEmReais } from "@/hooks/logistics/useApurarFreteFinal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ItensDoRegistro } from "@/components/itens/ItensDoRegistro";
import { TrilhaDaColeta } from "@/components/coletas/TrilhaDaColeta";
import { PedidoDeColeta } from "@/components/coletas/PedidoDeColeta";
import {
  Truck,
  Package,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  History,
  Info,
  Zap,
  MessageSquare,
  Phone,
  FileText,
  ExternalLink,
  CreditCard,
  DollarSign,
  Navigation,
  Pencil,
  UserCheck,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import { Database } from "@/integrations/supabase/types";
import { Coleta as Pickup } from "./types";
import { assertAtualizou } from "@/lib/conflitoVersao";
import { PickupConference } from "./PickupConference";
import { PickupReceiptUpload } from "./PickupReceiptUpload";
import { RTEPickupActions } from "@/components/rodonaves/RTEPickupActions";
import { m, AnimatePresence } from "framer-motion";
import { textoDeFalha } from "@/lib/mensagensErro";

interface TimelineEvent {
  id: string;
  action: string;
  created_at: string;
  new_data?: {
    status?: string;
    qtd_recebida?: number;
    peso_efetivo?: number;
    responsavel_recebimento?: string | null;
  };
}

interface PickupDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pickup: Pickup | null;
  statusConfig: Record<
    string,
    {
      label: string;
      color: string;
      icon: React.ComponentType<{ className?: string }>;
    }
  >;
  /**
   * Releitura da coleta aberta pelo dono do estado (Coletas.tsx). Pode devolver
   * promessa: esta tela espera por ela antes de liberar a próxima escrita, para
   * que o travamento otimista seja aplicado sobre a versão que o banco tem
   * agora, e não sobre o snapshot com que a ficha foi aberta.
   */
  onStatusUpdate: () => void | Promise<void>;
  /** Etapa 063: callback para abrir o formulário de edição. Opcional para manter compatibilidade. */
  onEdit?: (pickup: Pickup) => void;
}

export function PickupDetailsDialog({
  open,
  onOpenChange,
  pickup,
  statusConfig,
  onStatusUpdate,
  onEdit,
}: PickupDetailsDialogProps) {
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [activeTab, setActiveTab] = useState("detalhes");
  // `coletas.custo_real` ja era exibido nesta ficha (aba Custos_Fin) e nenhuma
  // tela gravava: ficava sempre vazio e nao havia como comparar o frete orcado
  // com o pago. O texto digitado fica guardado junto da coleta e do valor que o
  // banco tinha quando a edicao comecou: quando o banco muda, o que foi
  // digitado e descartado e o campo volta ao valor gravado, sem efeito
  // colateral em `useEffect`.
  const [custoEditado, setCustoEditado] = useState<{
    chave: string;
    texto: string;
  } | null>(null);
  const [salvandoCusto, setSalvandoCusto] = useState(false);
  const { playSuccess, playWhoosh, playAction } = useAudioFeedback();
  const { onStatusChange } = useRuleTriggers();

  const chaveCusto = `${pickup?.id ?? ""}:${pickup?.custo_real ?? ""}`;
  const custoGravado =
    pickup?.custo_real == null ? "" : String(pickup.custo_real);
  const custoRealTexto =
    custoEditado?.chave === chaveCusto ? custoEditado.texto : custoGravado;

  const fetchTimeline = useCallback(async () => {
    if (!pickup) return;
    setLoadingTimeline(true);
    const { data } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("record_id", pickup.id)
      .eq("table_name", "coletas")
      .order("created_at", { ascending: false });

    if (data) setTimeline(data as TimelineEvent[]);
    setLoadingTimeline(false);
  }, [pickup]);

  // O efeito so agenda a chamada; o fetch roda depois do render (sem setState
  // sincrono dentro do efeito).
  useEffect(() => {
    if (!open || !pickup) return;
    const timer = setTimeout(fetchTimeline, 0);
    return () => clearTimeout(timer);
  }, [open, pickup, fetchTimeline]);

  if (!pickup) return null;

  const updateStatus = async (newStatus: ColetaStatus, motivo?: string) => {
    if (!pickup) return;

    // Manda so o que muda: regravar `data_efetiva_coleta` com o valor que esta
    // tela leu desfazia em silencio a correcao feita em outra sessao.
    const patch: Database["public"]["Tables"]["coletas"]["Update"] = {
      status: newStatus as Database["public"]["Enums"]["coleta_status"],
    };
    if (newStatus === "em_transito") {
      patch.data_efetiva_coleta = new Date().toISOString();
    }
    if (newStatus === "cancelada" && motivo) {
      // motivo_cancelamento existe na main (e na migration 20261230121500);
      // o types candidato do banco ainda nao o traz ate o apply. O objeto e
      // montado no tipo do patch da tela, que segue o `Update` real.
      (patch as { motivo_cancelamento?: string }).motivo_cancelamento = motivo;
    }

    // Travamento otimista (ficha 01-05), mesmo padrao de PickupDialog: este e o
    // caminho mais usado do dia a dia e estava fora da conferencia de versao.
    const consulta = supabase
      .from("coletas")
      .update(patch, { count: "exact" })
      .eq("id", pickup.id);
    const { error, count } =
      pickup.version == null
        ? await consulta
        : await consulta.eq("version", pickup.version);

    if (error) {
      toast.error(textoDeFalha("atualizar o status", error.message));
      return;
    }
    try {
      assertAtualizou(count);
    } catch (conflito) {
      toast.error((conflito as Error).message);
      // Conflito significa que a versao desta tela esta velha — e e exatamente nessa
      // hora que o snapshot PRECISA ser relido. Sem isto, o 2o clique conflita com a
      // mesma versao velha e a ficha trava para sempre: o operador recebe "alguem
      // alterou junto" sem ninguem ter alterado, e a unica saida e fechar e reabrir.
      await onStatusUpdate();
      return;
    }

    playSuccess();
    fetchTimeline();
    toast.success(`Status atualizado para: ${statusConfig[newStatus]?.label}`);
    await onStatusChange("coleta", pickup.id, patch);
    // Por último, e esperando: a engine de regras acima pode gravar na mesma
    // linha (ação `change_status`, sem filtro de versão) e o trigger
    // `tr_increment_coletas_version` bumpa `version` em toda escrita. Reler
    // antes dela deixaria o snapshot uma versão atrás e a escrita seguinte
    // desta mesma ficha acusaria conflito sem ninguém ter mexido junto.
    await onStatusUpdate();
  };

  // E365: cancelar exige motivo. Sem ele o historico diz que cancelou, nao por que.
  const cancelarColeta = async () => {
    const motivo = window.prompt("Motivo do cancelamento desta coleta:");
    if (motivo === null) return;
    const limpo = motivo.trim();
    if (!limpo) {
      toast.error("Informe o motivo do cancelamento.");
      return;
    }
    await updateStatus("cancelada", limpo);
  };

  /**
   * Grava `coletas.custo_real` — o valor realmente pago pela coleta, que entra
   * na comparacao com `custo_estimado`. Mesmo travamento otimista do status:
   * duas sessoes lancando custo na mesma coleta nao se sobrescrevem em silencio.
   */
  const salvarCustoReal = async () => {
    if (!pickup) return;

    const texto = custoRealTexto.trim();
    // Vazio apaga o lancamento: a ficha volta a mostrar o estimado.
    const lido = texto === "" ? null : lerFreteEmReais(texto);
    if (lido && !lido.ok) {
      toast.error("Informe o custo real em reais, por exemplo 1234,56");
      return;
    }
    const emReais = lido === null ? null : lido.valor;

    setSalvandoCusto(true);
    const consulta = supabase
      .from("coletas")
      .update({ custo_real: emReais }, { count: "exact" })
      .eq("id", pickup.id);
    const { error, count } =
      pickup.version == null
        ? await consulta
        : await consulta.eq("version", pickup.version);
    setSalvandoCusto(false);

    if (error) {
      toast.error(textoDeFalha("salvar o custo real", error.message));
      return;
    }
    try {
      assertAtualizou(count);
    } catch (conflito) {
      toast.error((conflito as Error).message);
      await onStatusUpdate();
      return;
    }

    playSuccess();
    fetchTimeline();
    toast.success(
      emReais === null
        ? "Custo real apagado: a ficha volta a mostrar o estimado."
        : `Custo real salvo: ${formatCurrency(emReais)}`,
    );
    await onStatusUpdate();
  };

  const handleTabChange = (value: string) => {
    playWhoosh();
    setActiveTab(value);
  };

  // Zapp Web V2 e o canal oficial: a conversa abre la dentro, com o telefone
  // operacional da transportadora e o numero da coleta como referencia.
  const zappUrl = buildZappConversaUrl(
    pickup.transportadoras?.whatsapp_operacional,
    {
      ref: pickup.transportadora_id,
      texto: `Olá, gostaria de tratar sobre a coleta ${pickup.numero_coleta}.`,
    },
  );

  const contactProvider = (method: "whatsapp" | "email") => {
    playAction();
    const message = `Olá, gostaria de tratar sobre a coleta ${pickup.numero_coleta}.`;
    if (method === "whatsapp") {
      if (!zappUrl) {
        toast.error(
          "A transportadora não tem WhatsApp operacional cadastrado.",
        );
        return;
      }
      window.open(zappUrl, "_blank", "noopener,noreferrer");
    } else {
      window.location.href = `mailto:?subject=Coleta ${pickup.numero_coleta}&body=${encodeURIComponent(message)}`;
    }
  };

  const generateManifestoPDF = async () => {
    playSuccess();
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const doc = new jsPDF();

    // Header
    doc.setFillColor(31, 41, 55);
    doc.rect(0, 0, 210, 40, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text("MANIFESTO DE COLETA NEXUS", 20, 25);
    doc.setFontSize(10);
    doc.text(`ID DO PROTOCOLO: ${pickup.numero_coleta}`, 20, 33);

    // Body
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.text("DADOS DA OPERAÇÃO", 20, 55);

    autoTable(doc, {
      startY: 60,
      head: [["Campo", "Informação"]],
      body: [
        [
          "Fornecedor",
          pickup.fornecedores?.nome_fantasia ||
            pickup.fornecedores?.razao_social ||
            "N/A",
        ],
        ["Endereço", pickup.endereco_coleta],
        [
          "Data Prevista",
          pickup.data_prevista_coleta
            ? format(new Date(pickup.data_prevista_coleta), "dd/MM/yyyy")
            : "N/A",
        ],
        ["Volumes", pickup.qtd_volumes?.toString() || "0"],
        ["Peso Estimado", `${pickup.peso_estimado_kg} KG`],
        [
          "Transporte",
          pickup.tipo_coleta === "lalamove"
            ? "Lalamove"
            : pickup.transportadoras?.nome_fantasia || "Frota Terceirizada",
        ],
        ["Status Atual", statusConfig[pickup.status]?.label || pickup.status],
      ],
      theme: "striped",
      headStyles: { fillColor: [31, 41, 55] },
    });

    doc.setFontSize(14);
    doc.text(
      "NOTAS E OBSERVAÇÕES",
      20,
      (doc as InstanceType<typeof jsPDF> & { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 20,
    );
    doc.setFontSize(10);
    doc.text(
      pickup.observacoes || "Nenhuma observação registrada.",
      20,
      (doc as InstanceType<typeof jsPDF> & { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 30,
      { maxWidth: 170 },
    );

    // Footer
    doc.text(`Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 20, 280);
    doc.text(
      "Protocolo Digital Nexus Logistics - Autenticação por Hash",
      120,
      280,
    );

    doc.save(`Manifesto_${pickup.numero_coleta}.pdf`);
    toast.success("Manifesto de Coleta gerado com sucesso!");
  };

  // Custos reais persistidos na coleta (sem fórmula simulada)
  const custoEstimado = pickup.custo_estimado ?? null;
  // Ficha 05-03: `RTEPickupActions` (consulta, datas, reagendamento e
  // cancelamento de coleta RTE) existia no repositorio sem nenhuma tela. A
  // coleta so entra na RTE quando a transportadora vinculada e a Rodonaves.
  const ehRodonaves = /rodonaves|\brte\b/i.test(
    pickup.transportadoras?.nome_fantasia ?? "",
  );
  const custoReal = pickup.custo_real ?? null;
  const custoExibido = custoReal ?? custoEstimado;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[95vh] overflow-hidden flex flex-col p-0 bg-black/95 border-white/10 backdrop-blur-2xl rounded-none max-sm:max-h-none sm:rounded-[2.5rem] shadow-2xl">
        <DialogHeader className="p-8 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <m.div
                whileHover={{ rotate: 5, scale: 1.05 }}
                className="p-4 rounded-[1.5rem] bg-primary/10 border border-primary/20 shadow-inner"
              >
                <Package className="w-10 h-10 text-primary animate-pulse" />
              </m.div>
              <div>
                <DialogTitle className="text-3xl font-black italic tracking-tighter uppercase text-white flex items-center gap-3">
                  {pickup.numero_coleta}
                  {pickup.tipo_coleta === "lalamove" && (
                    <Badge className="bg-[#f38230] text-white text-xs">
                      LALAMOVE_ACTIVE
                    </Badge>
                  )}
                </DialogTitle>
                <div className="flex items-center gap-3 mt-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-success animate-ping" />
                    <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                      SYNC_NODE_ACTIVE
                    </p>
                  </div>
                  {pickup.status === "em_transito" && (
                    <Badge
                      variant="outline"
                      className="h-5 px-2 border-primary/30 text-primary bg-primary/5 text-xs animate-pulse"
                    >
                      <Navigation className="w-3 h-3 mr-1" /> TRACKING_LIVE
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    "px-6 py-2.5 font-black uppercase tracking-widest text-xs rounded-full border-2 shadow-xl",
                    statusConfig[pickup.status]?.color,
                  )}
                >
                  {statusConfig[pickup.status]?.label}
                </Badge>
                {/* Etapa 063: botão Editar dentro dos detalhes */}
                {onEdit && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Editar coleta"
                    className="h-9 w-9 rounded-xl text-white/60 hover:text-white hover:bg-white/10"
                    onClick={() => {
                      onOpenChange(false);
                      onEdit(pickup);
                    }}
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.2em]">
                Hash_ID: {pickup.id.substring(0, 8)}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="px-8 flex-1 overflow-y-auto scrollbar-none pb-8">
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="w-full"
          >
            <TabsList
              className={cn(
                "flex w-full justify-start overflow-x-auto sm:grid h-auto p-1.5 bg-sidebar-accent/50 rounded-2xl border border-white/5 mb-8",
                ehRodonaves ? "sm:grid-cols-6" : "sm:grid-cols-5",
              )}
            >
              <TabsTrigger
                value="detalhes"
                className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
              >
                Detalhes
              </TabsTrigger>
              <TabsTrigger
                value="conferencia"
                className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
              >
                Conferência
              </TabsTrigger>
              <TabsTrigger
                value="itens"
                className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
              >
                Itens
              </TabsTrigger>
              <TabsTrigger
                value="custos"
                className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
              >
                Custos_Fin
              </TabsTrigger>
              <TabsTrigger
                value="historico"
                className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
              >
                Timeline
              </TabsTrigger>
              {ehRodonaves && (
                <TabsTrigger
                  value="rte"
                  className="rounded-xl py-3 data-[state=active]:bg-primary data-[state=active]:text-white font-black uppercase tracking-widest text-xs gap-2 transition-all shrink-0 max-sm:min-h-[44px] max-sm:px-3"
                >
                  RTE
                </TabsTrigger>
              )}
            </TabsList>

            <AnimatePresence mode="wait">
              <TabsContent value="detalhes" className="space-y-6">
                {pickup.tipo_coleta === "transportadora" && (
                  <PedidoDeColeta coleta={pickup} />
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="group relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-white/5 to-white/[0.02] border-white/10 shadow-2xl">
                    <CardContent className="p-6">
                      <h3 className="text-xs font-black uppercase tracking-[0.3em] text-primary flex items-center gap-2 mb-4">
                        <Info className="w-4 h-4" /> Origem_Node
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <p className="font-black text-xl tracking-tighter uppercase italic text-white truncate">
                            {pickup.fornecedores?.nome_fantasia ||
                              pickup.fornecedores?.razao_social ||
                              "Não informado"}
                          </p>
                          <p className="text-xs font-bold text-white/50 uppercase tracking-tight flex items-start gap-2 mt-2 leading-relaxed">
                            <MapPin className="w-4 h-4 text-primary shrink-0" />{" "}
                            {pickup.endereco_coleta}
                          </p>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-9 px-4 rounded-xl text-xs font-black uppercase tracking-widest gap-2 bg-success/20 text-success hover:bg-success/30 border-none"
                            onClick={() => contactProvider("whatsapp")}
                          >
                            <Phone className="w-3.5 h-3.5" /> WhatsApp
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-9 px-4 rounded-xl text-xs font-black uppercase tracking-widest gap-2 bg-primary/20 text-primary hover:bg-primary/30 border-none"
                            onClick={() => contactProvider("email")}
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Email
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="group relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-white/5 to-white/[0.02] border-white/10 shadow-2xl">
                    <CardContent className="p-6">
                      <h3 className="text-xs font-black uppercase tracking-[0.3em] text-primary flex items-center gap-2 mb-4">
                        <Truck className="w-4 h-4" /> Transporte_Grid
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <p className="font-black text-xl tracking-tighter uppercase italic text-white truncate">
                            {pickup.tipo_coleta === "lalamove"
                              ? "Lalamove Protocol"
                              : pickup.transportadoras?.nome_fantasia ||
                                "Frota Terceirizada"}
                          </p>
                          <div className="flex items-center gap-3 mt-3">
                            <Badge
                              variant="outline"
                              className="bg-primary/5 text-primary border-primary/20 text-xs font-black uppercase tracking-widest px-3"
                            >
                              {pickup.tipo_coleta}
                            </Badge>
                            {pickup.codigo_rastreamento && (
                              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                                <Zap className="w-3 h-3 text-warning" />{" "}
                                {pickup.codigo_rastreamento}
                              </p>
                            )}
                          </div>
                        </div>
                        {pickup.status === "em_transito" && (
                          <div className="bg-primary/10 rounded-2xl p-4 border border-primary/20 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Navigation className="w-5 h-5 text-primary animate-pulse" />
                              <div className="flex flex-col">
                                <span className="text-xs font-black text-primary uppercase tracking-widest">
                                  Localização Atual
                                </span>
                                <span className="text-xs text-white/70 font-bold italic">
                                  Em deslocamento_Rua A...
                                </span>
                              </div>
                            </div>
                            <ExternalLink className="w-4 h-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white/[0.02] p-6 rounded-[2rem] border border-white/5 backdrop-blur-sm">
                  <div className="space-y-2">
                    <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                      Janela de Coleta
                    </p>
                    <p className="text-sm font-black italic tracking-tighter uppercase text-white flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                        <Calendar className="w-4 h-4 text-primary" />
                      </div>
                      {pickup.data_prevista_coleta
                        ? format(
                            new Date(pickup.data_prevista_coleta),
                            "dd MMM yyyy",
                            { locale: ptBR },
                          )
                        : "-"}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                      Volumes Totais
                    </p>
                    <p className="text-sm font-black italic tracking-tighter uppercase text-white flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                        <Package className="w-4 h-4 text-primary" />
                      </div>
                      {pickup.qtd_volumes}{" "}
                      <span className="text-xs text-muted-foreground ml-1">
                        UNIDADES
                      </span>
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                      Métrica de Peso
                    </p>
                    <p className="text-sm font-black italic tracking-tighter uppercase text-white flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                        <Truck className="w-4 h-4 text-primary" />
                      </div>
                      {pickup.peso_estimado_kg}{" "}
                      <span className="text-xs text-muted-foreground ml-1">
                        KILOGRAMAS
                      </span>
                    </p>
                  </div>
                  {pickup.nf_fornecedor && (
                    <div className="space-y-2">
                      <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                        NF do Fornecedor
                      </p>
                      <p className="text-sm font-black italic tracking-tighter uppercase text-white flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                          <FileText className="w-4 h-4 text-primary" />
                        </div>
                        {pickup.nf_fornecedor}
                      </p>
                    </div>
                  )}
                  {pickup.nf_anexo_url && (
                    <div className="space-y-2">
                      <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                        Arquivo da NF
                      </p>
                      <a
                        href={pickup.nf_anexo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-black italic tracking-tighter uppercase text-primary flex items-center gap-2 hover:underline"
                      >
                        <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                          <FileText className="w-4 h-4 text-primary" />
                        </div>
                        Abrir NF anexada
                      </a>
                    </div>
                  )}
                  {pickup.responsavel_recebimento && (
                    <div className="space-y-2">
                      <p className="text-xs font-black text-muted-foreground uppercase tracking-[0.4em]">
                        Recebido Por
                      </p>
                      <p className="text-sm font-black italic tracking-tighter uppercase text-white flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-black/40 shadow-inner border border-white/5">
                          <UserCheck className="w-4 h-4 text-primary" />
                        </div>
                        {pickup.responsavel_recebimento}
                      </p>
                    </div>
                  )}
                </div>

                <div className="bg-white/[0.01] p-6 rounded-[2rem] border border-white/5 backdrop-blur-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-[0.3em] text-primary flex items-center gap-2">
                      <FileText className="w-4 h-4" /> GED_Nexus Documentos
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-black/40 border border-dashed border-white/10">
                    <div className="p-2 rounded-lg bg-white/5 text-muted-foreground">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                      Nenhum documento anexado a esta coleta
                    </p>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/5 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-[0.4em] text-primary flex items-center gap-3">
                      <Zap className="w-5 h-5 animate-pulse" /> Ações de
                      Protocolo
                    </h3>
                    <Button
                      variant="ghost"
                      className="h-8 px-3 rounded-lg text-xs font-black uppercase tracking-widest text-muted-foreground hover:text-primary"
                      onClick={generateManifestoPDF}
                    >
                      <FileText className="w-3.5 h-3.5 mr-2" /> Gerar
                      Manifesto_PDF
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {pickup.status === "aguardando_liberacao" && (
                      <Button
                        onClick={() => updateStatus("solicitada")}
                        className="h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-xs bg-primary text-white hover:scale-[1.03] transition-all shadow-xl shadow-primary/20"
                      >
                        <Calendar className="w-4.5 h-4.5 mr-2" /> Agendar_Fluxo
                      </Button>
                    )}
                    {pickup.status === "solicitada" && (
                      <Button
                        onClick={() => updateStatus("em_transito")}
                        className="h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-xs bg-warning text-warning-foreground hover:scale-[1.03] transition-all shadow-xl shadow-warning/20"
                      >
                        <Truck className="w-4.5 h-4.5 mr-2" /> Iniciar Trânsito
                      </Button>
                    )}
                    {pickup.status === "em_transito" && (
                      <Button
                        onClick={() => updateStatus("chegou_expedicao")}
                        variant="outline"
                        className="h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-xs border-2 border-primary/30 text-primary hover:bg-primary/5"
                      >
                        <History className="w-4.5 h-4.5 mr-2" /> Registrar
                        Chegada
                      </Button>
                    )}
                    {(pickup.status === "chegou_expedicao" ||
                      pickup.status === "divergencia") && (
                      <Button
                        onClick={() => handleTabChange("conferencia")}
                        className="h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-xs bg-success text-white hover:scale-[1.03] transition-all shadow-xl shadow-success/20"
                      >
                        <CheckCircle2 className="w-4.5 h-4.5 mr-2" /> Abrir
                        Conferência Blindada
                      </Button>
                    )}
                    {pickup.status !== "finalizada" &&
                      pickup.status !== "cancelada" && (
                        <Button
                          onClick={cancelarColeta}
                          variant="outline"
                          className="h-12 px-8 rounded-2xl font-black uppercase tracking-widest text-xs border-2 border-destructive/30 text-destructive hover:bg-destructive/5"
                        >
                          <XCircle className="w-4.5 h-4.5 mr-2" /> Cancelar
                          Coleta
                        </Button>
                      )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="conferencia" className="pb-4 space-y-6">
                <PickupConference
                  pickup={pickup}
                  onSuccess={async () => {
                    await onStatusUpdate();
                    handleTabChange("detalhes");
                  }}
                />
                <PickupReceiptUpload
                  coletaId={pickup.id}
                  currentUrl={pickup.comprovante_coleta_url}
                  onUploadSuccess={onStatusUpdate}
                />
              </TabsContent>

              <TabsContent value="itens" className="pb-4">
                <ItensDoRegistro tabela="coleta_itens" paiId={pickup.id} />
              </TabsContent>

              <TabsContent value="custos" className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="group relative overflow-hidden rounded-[2rem] bg-black/40 border-white/5 backdrop-blur-xl p-8">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="p-3 rounded-2xl bg-success/10 text-success">
                        <DollarSign className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                          Custo {custoReal != null ? "Real" : "Estimado"}
                        </p>
                        <p className="text-3xl font-black italic tracking-tighter text-white">
                          {custoExibido != null
                            ? formatCurrency(custoExibido)
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-white/5 pb-2">
                        <span>Custo Estimado</span>
                        <span className="text-white">
                          {custoEstimado != null
                            ? formatCurrency(custoEstimado)
                            : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-muted-foreground border-b border-white/5 pb-2">
                        <span>Custo Real</span>
                        <span className="text-white">
                          {custoReal != null
                            ? formatCurrency(custoReal)
                            : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs font-black uppercase tracking-[0.2em] pt-2 text-primary">
                        <span>TOTAL</span>
                        <span>
                          {custoExibido != null
                            ? formatCurrency(custoExibido)
                            : "—"}
                        </span>
                      </div>

                      <div className="space-y-2 pt-4 border-t border-white/5">
                        <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                          Lançar custo real
                        </p>
                        <div className="flex gap-2">
                          <Input
                            // `type="number"` descarta o que o operador
                            // brasileiro digita: o navegador zera o valor
                            // quando ele tem virgula. Texto com teclado
                            // decimal aceita 1234,56, e a validacao do valor
                            // fica em `salvarCustoReal`.
                            type="text"
                            inputMode="decimal"
                            aria-label="Custo real da coleta em reais"
                            value={custoRealTexto}
                            onChange={(e) =>
                              setCustoEditado({
                                chave: chaveCusto,
                                texto: e.target.value,
                              })
                            }
                            placeholder={
                              custoEstimado != null
                                ? custoEstimado.toFixed(2)
                                : "0.00"
                            }
                            className="bg-black/40 border-white/10 text-white"
                          />
                          <Button
                            onClick={salvarCustoReal}
                            disabled={salvandoCusto}
                            className="shrink-0"
                          >
                            {salvandoCusto ? "Salvando..." : "Salvar"}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          O valor pago de verdade pela coleta. Em branco apaga o
                          lançamento e a ficha volta a mostrar o estimado.
                        </p>
                      </div>
                    </div>
                  </Card>

                  <Card className="group relative overflow-hidden rounded-[2rem] bg-black/40 border-white/5 backdrop-blur-xl p-8 flex flex-col justify-center items-center text-center gap-4">
                    <div className="p-4 rounded-full bg-primary/10">
                      <CreditCard className="w-10 h-10 text-primary" />
                    </div>
                    <div>
                      <p className="font-black text-lg italic tracking-tighter uppercase text-white">
                        Gestão Financeira_Node
                      </p>
                      <p className="text-xs text-muted-foreground font-medium max-w-[200px] mt-1">
                        Este custo será provisionado automaticamente no módulo
                        de auditoria de fretes.
                      </p>
                    </div>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="rte" className="pb-6">
                <div className="rounded-[2rem] bg-white/5 border border-white/10 p-6">
                  <RTEPickupActions
                    coletaId={pickup.id}
                    protocoloInicial={pickup.protocolo_cotacao ?? null}
                    pickupIdInicial={pickup.id_coleta_transportadora ?? null}
                    onActionComplete={onStatusUpdate}
                  />
                </div>
              </TabsContent>

              <TabsContent value="historico" className="pb-6">
                <div className="space-y-8">
                  <TrilhaDaColeta coletaId={pickup.id} />
                </div>
                <div className="mt-8 space-y-4">
                  {loadingTimeline && (
                    <div className="flex justify-center py-12">
                      <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                    </div>
                  )}

                  {!loadingTimeline && timeline.length > 0 && (
                    <div className="relative pl-8 space-y-8 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-1 before:bg-gradient-to-b before:from-primary/40 before:to-transparent">
                      {timeline.map((event, idx) => (
                        <m.div
                          key={event.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="relative"
                        >
                          <div className="absolute -left-8 top-1.5 w-6 h-6 rounded-full bg-black border-2 border-primary flex items-center justify-center shadow-lg shadow-primary/20">
                            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                          </div>
                          <div className="bg-white/5 p-4 rounded-2xl border border-white/5 backdrop-blur-sm">
                            <p className="text-xs font-black uppercase tracking-widest text-white/80">
                              {event.action === "UPDATE"
                                ? "Atualização de Sistema"
                                : "Injeção de Rede"}
                            </p>
                            <div className="text-xs font-bold text-muted-foreground mt-2 space-y-1.5 uppercase tracking-tighter">
                              {event.new_data?.status && (
                                <p className="flex items-center gap-2">
                                  Status Alterado:{" "}
                                  <Badge className="bg-primary/20 text-primary text-xs h-4">
                                    {statusConfig[event.new_data.status]
                                      ?.label || event.new_data.status}
                                  </Badge>
                                </p>
                              )}
                              {event.new_data?.qtd_recebida !== undefined && (
                                <p>
                                  Volumes Conferidos:{" "}
                                  <span className="text-success">
                                    {event.new_data.qtd_recebida} UNIDADES
                                  </span>
                                </p>
                              )}
                              {event.new_data?.peso_efetivo !== undefined && (
                                <p>
                                  Peso Aferido:{" "}
                                  <span className="text-success">
                                    {event.new_data.peso_efetivo} KG
                                  </span>
                                </p>
                              )}
                              <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                                <Clock className="w-3 h-3" />{" "}
                                {format(
                                  new Date(event.created_at),
                                  "dd/MM/yyyy HH:mm:ss",
                                  { locale: ptBR },
                                )}
                              </p>
                            </div>
                          </div>
                        </m.div>
                      ))}
                    </div>
                  )}

                  {!loadingTimeline && timeline.length === 0 && (
                    <div className="text-center py-16 bg-white/5 rounded-[2rem] border border-dashed border-white/10">
                      <Clock className="w-12 h-12 text-white/10 mx-auto mb-4" />
                      <p className="text-muted-foreground font-black uppercase tracking-widest text-xs">
                        Sequência de histórico não encontrada_NODE
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>
            </AnimatePresence>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
