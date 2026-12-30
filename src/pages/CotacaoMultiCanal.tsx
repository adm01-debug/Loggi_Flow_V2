/* eslint-disable max-lines */
import { useState, useMemo, useRef, useEffect } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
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
import { StepProgress } from "@/components/common/StepProgress";
import {
  Zap,
  CheckCircle2,
  TrendingDown,
  Rocket,
  ShieldCheck,
  Timer,
  Award,
  Map,
  AlertTriangle,
  MessageCircle,
  History,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { useTransportadoraRotas } from "@/hooks/logistics/useTransportadoraRotas";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import {
  useCotacoesMulticanal,
  type CotacaoMulticanal,
} from "@/hooks/logistics/useCotacoesMulticanal";
import { useLalamoveOrders } from "@/hooks/logistics/useLalamoveOrders";
import { useEvolutionWhatsApp } from "@/hooks/integrations/useEvolutionWhatsApp";
import { useCotacaoEmail } from "@/hooks/integrations/useCotacaoEmail";
import { useGeocoding } from "@/hooks/integrations/useGeocoding";
import { paraWhatsappE164 } from "@/lib/telefoneWhatsapp";
import { formatCurrency } from "@/lib/formatters";
import { buildZappConversaUrl, zappBaseUrl } from "@/lib/zappWeb";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import {
  isFlagDisabled,
  isFlagEnabled,
  type FeatureFlagRow,
} from "@/lib/featureFlagValue";
import { toast } from "sonner";
import { m, AnimatePresence } from "framer-motion";
import { CotacaoSearchForm } from "./cotacao-multicanal/CotacaoSearchForm";
import { CotacaoCarrierList } from "./cotacao-multicanal/CotacaoCarrierList";
import { CotacaoResultsTable } from "./cotacao-multicanal/CotacaoResultsTable";
import { NegotiationAssistant } from "@/components/freight";
import { Progress } from "@/components/ui/progress";
import { SkeletonTable } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useConfirmExit } from "@/hooks/common/useConfirmExit";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useRascunhoFluxo } from "@/hooks/common/useRascunhoFluxo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { TransportadoraComCanal } from "./cotacao-multicanal/types";
import { bloqueioDaCotacao } from "@/lib/rodonaves/coberturaEstados";
import { origemCompleta } from "@/lib/rodonaves/origens";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import {
  dispararWebhooksFrete,
  EVENTO_COTACAO_SOLICITADA,
} from "@/lib/webhooksFrete";
import { invokeEdge } from "@/lib/edgeClient";
import {
  FATOR_CUBAGEM_POR_MODAL,
  montarPayloadCotacao,
  normalizarRespostaCotacao,
  origemDaCotacao,
  pesoTaxavel,
  validadeEmIso,
  type ModalBraspress,
  type TipoFreteBraspress,
  type MedidasVolumes,
} from "@/lib/braspress/cotacaoBraspress";

import { NexusCoverageMap } from "@/components/freight/NexusCoverageMap";
import { log } from "@/utils/logSeguro";

function nomeTransportadora(cotacao: CotacaoMulticanal) {
  return (
    cotacao.transportadora?.nome_fantasia ||
    cotacao.transportadora?.razao_social ||
    "Transportadora não identificada"
  );
}

// Etapas 095/096 do plano de UX: as cotações automáticas (Rodonaves, Melhor
// Envio e Lalamove) são disparadas em paralelo ao Nexus Blast. Nomear os canais
// permite mostrar o andamento real e repetir só o que falhou.
type CanalAutomatico = "Rodonaves" | "Melhor Envio" | "Lalamove" | "Braspress";
const CANAIS_AUTOMATICOS: CanalAutomatico[] = [
  "Rodonaves",
  "Melhor Envio",
  "Lalamove",
  // Etapa 041 do plano Braspress: a cotação pela API oficial entra ao lado das
  // outras. Enquanto o secret da edge não estiver cadastrado, o canal falha com
  // "credencial ausente" na lista de falhas — sem travar os demais canais.
  "Braspress",
];

// Ficha UI-CotacaoMultiCanal-01: só estes quatro provedores têm integração
// automática de preço. Preço de tabela (taxa fixa + valor por kg) não é resposta
// de transportadora e não pode ser gravado como cotação de API.
const PROVEDORES_INTEGRADOS: { provedor: CanalAutomatico; trecho: string }[] = [
  { provedor: "Rodonaves", trecho: "rodonaves" },
  { provedor: "Melhor Envio", trecho: "melhor envio" },
  { provedor: "Lalamove", trecho: "lalamove" },
  { provedor: "Braspress", trecho: "braspress" },
];

function provedorDaTransportadora(
  carrier: TransportadoraComCanal,
): CanalAutomatico | null {
  const nomes = [
    carrier.transportadora?.nome_fantasia,
    carrier.transportadora?.razao_social,
  ]
    .filter((n): n is string => typeof n === "string" && n.length > 0)
    .map((n) => n.toLowerCase());
  const achado = PROVEDORES_INTEGRADOS.find((p) =>
    nomes.some((n) => n.includes(p.trecho)),
  );
  return achado?.provedor ?? null;
}

/** Um serviço devolvido pelo Melhor Envio (contrato da API). */
type CotacaoMelhorEnvio = {
  name?: string;
  price?: string | number;
  delivery_range?: { max?: number };
  delivery_time?: number;
  error?: unknown;
};

/** O que o Blast conseguiu de cada transportadora: preço real ou só pedido. */
type ResultadoCotacaoBlast = { id?: string; respondido: boolean };

type StatusCanal = "aguardando" | "andamento" | "ok" | "falha";

// Ficha UI-CotacaoMultiCanal-03: registro criado não é resposta recebida. O
// resumo separa quem mandou preço de quem só recebeu o pedido de cotação.
function notificarFimDoBlast(
  respondidas: number,
  pendentes: number,
  total: number,
  falhas: number,
) {
  const aguardando =
    pendentes > 0 ? ` ${pendentes} aguardam resposta por WhatsApp/e-mail.` : "";
  if (falhas === 0 && respondidas + pendentes === total) {
    toast.success(
      `Nexus Blast concluído: ${respondidas} de ${total} transportadora(s) responderam com preço.${aguardando}`,
    );
  } else if (respondidas === 0 && pendentes === 0) {
    toast.error(
      `Nexus Blast sem nenhuma cotação obtida: ${falhas} de ${total} transportadora(s) falharam.`,
    );
  } else {
    toast.warning(
      `Nexus Blast concluído: ${respondidas} de ${total} responderam com preço, ${falhas} falharam.${aguardando}`,
    );
  }
}

/** Campos que sobrevivem ao fechamento da aba (etapa 090). */
type DadosRascunhoCotacao = {
  origemEstado: string;
  destinoEstado: string;
  origemCidade: string;
  destinoCidade: string;
  origemCep: string;
  destinoCep: string;
  pesoKg: string;
  volumes: string;
  valorMercadoria: string;
  destinatarioDoc: string;
  tipoFrete: string;
  modal: string;
  medidasCm: { comprimento: string; largura: string; altura: string };
};

/** So ha o que retomar com destino ou peso informado (etapa 090). */
function temConteudoDeCotacao(d: DadosRascunhoCotacao): boolean {
  return (
    Boolean(d.origemCidade || d.destinoCidade || d.origemCep || d.destinoCep) ||
    Boolean(d.pesoKg || d.valorMercadoria)
  );
}
export default function CotacaoMultiCanal() {
  const { searchRoutes } = useTransportadoraRotas();
  const {
    cotacoes,
    isLoading,
    error,
    refetch: refetchCotacoes,
    createCotacao,
    updateCotacao,
    selectCotacao,
  } = useCotacoesMulticanal();
  const rodonaves = useRodonavesTracking();
  const melhorEnvio = useMelhorEnvio();
  const lalamove = useLalamoveOrders();
  // Sem isto a tela chamava a Lalamove em toda cotacao, mesmo com
  // `lalamove_enabled` desligada no banco — e o hook agora recusa, o que so
  // trocaria a chamada por um toast de erro a cada busca.
  const { flags } = useFeatureFlags();
  const lalamoveAtiva = !isFlagDisabled(
    flags as FeatureFlagRow[],
    "lalamove_enabled",
  );
  // `NegotiationAssistant` anuncia "IA Ativa" mas renderizava sempre, mesmo com
  // `carrier-negotiation-ai` desligada no banco — a flag existia e nada a lia.
  const negociacaoIaAtiva = isFlagEnabled(
    flags as FeatureFlagRow[],
    "carrier-negotiation-ai",
  );

  // `evolution-whatsapp` envia a cotacao pela conexao WhatsApp da empresa, e
  // nenhuma tela o chamava: `cotarOuRegistrar` registrava a cotacao de WhatsApp
  // como pendente "sem instancia configurada no front". `list_instances` diz
  // quais conexoes existem, e agora o envio sai daqui.
  const { sendCotacao, instancias } = useEvolutionWhatsApp();
  const { sendCotacaoEmail } = useCotacaoEmail();
  const { geocodeAddress } = useGeocoding();
  const [instanciaWhatsapp, setInstanciaWhatsapp] = useState("");
  const conexoesWhatsapp = instancias.data ?? [];
  // Com uma conexao so, escolher nao e decisao: e clique a mais.
  const conexaoEscolhida =
    instanciaWhatsapp ||
    (conexoesWhatsapp.length === 1 ? conexoesWhatsapp[0] : "");

  // Etapa 089: os campos do trecho vivem num estado de fluxo unico em vez de
  // 12 useState soltos — voltar uma etapa nao desmonta nem perde nada, e o
  // rascunho (etapa 090) le exatamente este objeto.
  const [trecho, setTrecho] = useState<DadosRascunhoCotacao>({
    origemEstado: "",
    destinoEstado: "",
    origemCidade: "",
    destinoCidade: "",
    origemCep: "",
    destinoCep: "",
    pesoKg: "",
    volumes: "1",
    valorMercadoria: "",
    destinatarioDoc: "",
    tipoFrete: "1",
    modal: "R",
    medidasCm: { comprimento: "", largura: "", altura: "" },
  });
  const {
    origemEstado,
    destinoEstado,
    origemCidade,
    destinoCidade,
    origemCep,
    destinoCep,
    pesoKg,
    volumes,
    valorMercadoria,
    destinatarioDoc,
    medidasCm,
  } = trecho;
  // Etapa 041/045/046/047/048: nome que o resto da tela ja usa.
  const tipoFreteBraspress = trecho.tipoFrete;
  const modalBraspress = trecho.modal;

  const setCampoTrecho = <K extends keyof DadosRascunhoCotacao>(
    campo: K,
    valor: DadosRascunhoCotacao[K],
  ) => setTrecho((atual) => ({ ...atual, [campo]: valor }));

  const setOrigemEstado = (v: string) => setCampoTrecho("origemEstado", v);
  const setDestinoEstado = (v: string) => setCampoTrecho("destinoEstado", v);
  const setOrigemCidade = (v: string) => setCampoTrecho("origemCidade", v);
  const setDestinoCidade = (v: string) => setCampoTrecho("destinoCidade", v);
  const setOrigemCep = (v: string) => setCampoTrecho("origemCep", v);
  const setDestinoCep = (v: string) => setCampoTrecho("destinoCep", v);
  const setPesoKg = (v: string) => setCampoTrecho("pesoKg", v);
  const setVolumes = (v: string) => setCampoTrecho("volumes", v);
  const setValorMercadoria = (v: string) =>
    setCampoTrecho("valorMercadoria", v);
  const setDestinatarioDoc = (v: string) =>
    setCampoTrecho("destinatarioDoc", v);
  const setTipoFreteBraspress = (v: string) => setCampoTrecho("tipoFrete", v);
  const setModalBraspress = (v: string) => setCampoTrecho("modal", v);
  // Sobre o estado anterior: a caixa padrão grava as três medidas de uma vez.
  const setMedidaCm = (
    campo: "comprimento" | "largura" | "altura",
    valor: string,
  ) =>
    setTrecho((atual) => ({
      ...atual,
      medidasCm: { ...atual.medidasCm, [campo]: valor },
    }));
  const { origens } = useOrigensDespacho();
  // Etapa 041: a cotação Braspress exige origem cadastrada (CEP/CNPJ), documento
  // do destinatário e medidas. Sem isso o canal é pulado em vez de virar card
  // vermelho em toda busca — o bloco "Dados exigidos pelas cotações com API"
  // no formulário explica o que falta.
  const braspressPronta = useMemo(() => {
    const origem = origemDaCotacao(origemEstado, origens, origemCep);
    const medidas = [
      medidasCm.comprimento,
      medidasCm.largura,
      medidasCm.altura,
    ];
    return Boolean(
      origem &&
      origemCompleta(origem) &&
      destinatarioDoc.replace(/\D/g, "").length >= 11 &&
      medidas.every((valor) => Number(valor) > 0),
    );
  }, [origemEstado, origemCep, origens, destinatarioDoc, medidasCm]);
  const [carriers, setCarriers] = useState<TransportadoraComCanal[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isBlasting, setIsBlasting] = useState(false);
  const [blastProgress, setBlastProgress] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  // Etapa 128 do plano de contratos: falha na busca de transportadoras virava
  // so um toast. Agora a area do resultado mostra o que falhou e como tentar de novo.
  const [erroBusca, setErroBusca] = useState<unknown>(null);
  const [manualDialog, setManualDialog] = useState(false);
  const [coverageDialog, setCoverageDialog] = useState(false);
  const [selectedCarrier, setSelectedCarrier] =
    useState<TransportadoraComCanal | null>(null);
  const [manualValor, setManualValor] = useState("");
  const [manualPrazo, setManualPrazo] = useState("");
  const [manualObs, setManualObs] = useState("");
  const [manualCotacaoId, setManualCotacaoId] = useState<string | null>(null);
  const [blastFalhas, setBlastFalhas] = useState<
    { transportadora: string; mensagem: string }[]
  >([]);
  // Etapa 098: resultado do Blast com os registros criados na cotação.
  const [blastConcluido, setBlastConcluido] = useState<{
    respondidas: number;
    pendentes: number;
    falhas: number;
    itens: { nome: string; cotacaoId?: string }[];
  } | null>(null);
  const [nexusStrategy, setNexusStrategy] = useState("Normal");
  // Etapas 090/093: o formulario sobrevive ao fechamento da aba, por usuario, e
  // a retomada e sempre explicita -- nada volta em silencio.
  // Etapa 089: o objeto do trecho ja e o estado do fluxo — nada de remontar.
  const dadosDoFormulario = trecho;

  const formularioPreenchido =
    Boolean(origemCidade || destinoCidade || origemCep || destinoCep) ||
    Boolean(pesoKg || valorMercadoria);

  const rascunho = useRascunhoFluxo<DadosRascunhoCotacao>({
    fluxo: "cotacao-multicanal",
    dados: dadosDoFormulario,
    temConteudo: temConteudoDeCotacao,
    aoRetomar: (dados) => {
      setTrecho({
        ...dados,
        destinatarioDoc: dados.destinatarioDoc ?? "",
        tipoFrete: dados.tipoFrete ?? "1",
        modal: dados.modal ?? "R",
        medidasCm: dados.medidasCm ?? {
          comprimento: "",
          largura: "",
          altura: "",
        },
      });
      toast.success("Cotação retomada de onde você parou.");
    },
  });

  // Cotacao concluida vira registro: nao faz sentido guardar rascunho dela.
  const concluirRascunho = rascunho.concluir;
  useEffect(() => {
    if (blastConcluido) concluirRascunho();
  }, [blastConcluido, concluirRascunho]);

  const descartarRascunho = () => {
    rascunho.comecarDeNovo();
    toast.info("Rascunho descartado. A cotação começa do zero.");
  };

  // Etapa 094: sair no meio pede confirmacao; o rascunho continua guardado.
  useConfirmExit(
    formularioPreenchido && !isBlasting,
    "O que você já digitou fica guardado como rascunho por 7 dias. Sair agora?",
  );

  // Etapas 095-098: andamento real do Nexus Blast e das cotações automáticas.
  const [blastItemAtual, setBlastItemAtual] = useState("");
  const [blastConcluidos, setBlastConcluidos] = useState(0);
  const [blastCancelado, setBlastCancelado] = useState(false);
  const [statusCanais, setStatusCanais] = useState<
    Record<CanalAutomatico, StatusCanal>
  >({
    Rodonaves: "aguardando",
    "Melhor Envio": "aguardando",
    Lalamove: "aguardando",
    Braspress: "aguardando",
  });
  const [falhasCanais, setFalhasCanais] = useState<
    Partial<Record<CanalAutomatico, string>>
  >({});
  // Fonte do cancelamento: o laço do Blast lê a ref (sem esperar render).
  const cancelarBlastRef = useRef(false);

  // 3.19 - pesos reais da tabela freight_selection_rules (evita UI divergente
  // e Select sem efeito). Valores espelham a migration 20260517131144.
  const STRATEGY_WEIGHTS: Record<
    string,
    { price: number; time: number; perf: number }
  > = {
    Normal: { price: 0.7, time: 0.2, perf: 0.1 },
    Urgente: { price: 0.2, time: 0.6, perf: 0.2 },
    Evento: { price: 0.4, time: 0.4, perf: 0.2 },
  };
  const weights = STRATEGY_WEIGHTS[nexusStrategy] ?? STRATEGY_WEIGHTS.Normal;

  // Cotações de API externa (Rodonaves, Melhor Envio, Lalamove) só podem ser
  // persistidas quando o provedor tem transportadora cadastrada: a coluna
  // transportadora_id é UUID NOT NULL com FK para transportadoras(id). Sem
  // transportadora cadastrada, a cotação não entra no banco e o operador é avisado.
  const registrarCotacaoExterna = async (
    disponiveis: TransportadoraComCanal[],
    dados: {
      nome: string;
      valor_cotado: number | null;
      prazo_dias: number | null;
      observacoes: string;
      validade?:
        | { expires_at: string }
        | { normalization_data: { validade_informada: false } };
    },
  ): Promise<string | undefined> => {
    const alvo = disponiveis.find((c) =>
      [c.transportadora?.nome_fantasia, c.transportadora?.razao_social].some(
        (n) => n && n.toLowerCase().includes(dados.nome.toLowerCase()),
      ),
    );
    if (!alvo) {
      toast.warning(
        `Cotação ${dados.nome}${
          dados.valor_cotado !== null
            ? ` (${formatCurrency(dados.valor_cotado)})`
            : ""
        } não registrada: nenhuma transportadora cadastrada corresponde a esse provedor.`,
      );
      return undefined;
    }
    const criada = await createCotacao.mutateAsync({
      transportadora_id: alvo.transportadora_id,
      canal: "api",
      origem_estado: origemEstado,
      origem_cidade: origemCidade || undefined,
      destino_estado: destinoEstado,
      destino_cidade: destinoCidade || undefined,
      peso_kg: pesoKg ? parseFloat(pesoKg) : undefined,
      volumes: parseInt(volumes),
      valor_mercadoria: valorMercadoria
        ? parseFloat(valorMercadoria)
        : undefined,
      valor_cotado: dados.valor_cotado ?? undefined,
      prazo_dias: dados.prazo_dias ?? undefined,
      observacoes: dados.observacoes,
      status: "respondido",
      // Chave ausente, nunca `undefined`: no insert em lista ela viraria NULL.
      ...dados.validade,
    });
    return (criada as { id?: string } | undefined)?.id;
  };

  // Ficha 05-02: ia com lat:0,lng:0 (meio do Atlântico) — a Lalamove cobra por
  // distância real entre os pontos, então a cotação saía errada sem nunca
  // avisar. Geocodifica o CEP antes de cotar. Extraído para não inflar a
  // complexidade cognitiva de consultarCanaisAutomaticos.
  const cotarLalamove = async (
    cepOrigem: string,
    cepDestino: string,
    disponiveis: TransportadoraComCanal[],
  ): Promise<string | undefined> => {
    const [geoOrigem, geoDestino] = await Promise.all([
      geocodeAddress(cepOrigem),
      geocodeAddress(cepDestino),
    ]);
    if (!geoOrigem.coordinates || !geoDestino.coordinates) {
      throw new Error(
        "Não foi possível localizar o endereço de origem/destino para a Lalamove",
      );
    }
    const res = await lalamove.getQuotation.mutateAsync({
      stops: [
        {
          lat: geoOrigem.coordinates.lat,
          lng: geoOrigem.coordinates.lng,
          address: cepOrigem,
        },
        {
          lat: geoDestino.coordinates.lat,
          lng: geoDestino.coordinates.lng,
          address: cepDestino,
        },
      ],
    });
    if (!res?.priceBreakdown) {
      throw new Error("A Lalamove não retornou preço");
    }
    return registrarCotacaoExterna(disponiveis, {
      nome: "Lalamove",
      valor_cotado: parseFloat(res.priceBreakdown.total),
      prazo_dias: 1,
      observacoes: "Cotação automática Lalamove",
    });
  };

  // Etapa 041: cotação pela API oficial da Braspress. Passa pelo
  // `carrier-gateway` (retry, circuito e flag `carrier:braspress`), então a tela
  // não fala direto com a transportadora. A validação acontece antes da chamada
  // para o operador ver todos os erros do formulário de uma vez.
  const cotarBraspress = async (
    cepOrigem: string,
    cepDestino: string,
    disponiveis: TransportadoraComCanal[],
    peso: number,
    valor: number,
    vol: number,
  ): Promise<string | undefined> => {
    const modal: ModalBraspress = modalBraspress === "A" ? "A" : "R";
    const origem = origemDaCotacao(origemEstado, origens, cepOrigem);
    if (!origem) {
      throw new Error(
        `Nenhuma origem declarada sai de ${origemEstado || "uma UF sem origem"}: configure a origem antes de cotar pela Braspress`,
      );
    }
    if (!origemCompleta(origem)) {
      throw new Error(
        `Origem ${origem.nome} está sem CEP ou CNPJ: complete o cadastro de origem para cotar pela Braspress`,
      );
    }

    const medidas: MedidasVolumes = {
      comprimentoCm: Number(medidasCm.comprimento),
      larguraCm: Number(medidasCm.largura),
      alturaCm: Number(medidasCm.altura),
    };
    const fatorCubagem = FATOR_CUBAGEM_POR_MODAL[modal];
    const montado = montarPayloadCotacao({
      cepOrigem,
      cepDestino,
      cnpjRemetente: origem.cnpj,
      documentoDestinatario: destinatarioDoc,
      pesoKg: peso,
      volumes: vol,
      valorMercadoria: valor,
      medidas,
      tipoFrete: Number(tipoFreteBraspress) as TipoFreteBraspress,
      modal,
      fatorCubagem,
    });
    if (!montado.ok) {
      throw new Error(`Braspress: ${montado.erros.join("; ")}`);
    }

    const data = await invokeEdge("carrier-gateway", {
      carrier: "braspress",
      operation: "quote",
      payload: montado.payload,
    }).catch((error: Error) => {
      throw new Error(
        `Gateway de transportadoras recusou a cotação Braspress: ${error.message}`,
      );
    });
    const envelope = data as { ok?: boolean; error?: { message?: string } };
    if (!envelope?.ok) {
      throw new Error(
        `Braspress recusou a cotação: ${envelope?.error?.message ?? "sem detalhe"}`,
      );
    }

    const cotacao = normalizarRespostaCotacao(envelope, modal);
    const taxavel = pesoTaxavel({
      pesoKg: peso,
      volumes: vol,
      medidas,
      fatorCubagem,
    });
    const detalhePeso = taxavel.pagaVolume
      ? `peso taxável ${taxavel.taxavel} kg (cubado ${taxavel.cubado} kg)`
      : `peso taxável ${taxavel.taxavel} kg`;
    const validade = validadeEmIso(cotacao.validade);
    const registro = await registrarCotacaoExterna(disponiveis, {
      nome: "Braspress",
      valor_cotado: cotacao.valor,
      prazo_dias: cotacao.prazoDias,
      observacoes: `Cotação API Braspress — modal ${modal === "A" ? "aéreo" : "rodoviário"}, ${detalhePeso}`,
      // Sem validade legível, `expires_at` (NOT NULL) fica no padrão do banco e
      // a marca impede a tela de mostrá-lo como prazo da Braspress.
      validade: validade
        ? { expires_at: validade }
        : { normalization_data: { validade_informada: false } },
    });

    // Webhook `cotacao.solicitada` (aba Webhooks do cadastro de transportadora).
    void dispararWebhooksFrete(EVENTO_COTACAO_SOLICITADA, {
      carrier: "braspress",
      modal,
      valor_cotado: cotacao.valor,
      prazo_dias: cotacao.prazoDias,
      cep_origem: cepOrigem,
      cep_destino: cepDestino,
      peso_kg: peso,
      volumes: vol,
    });
    return registro;
  };

  // Ficha UI-CotacaoMultiCanal-01: a cotação de um provedor integrado mora aqui.
  // O Blast e o botão "cotar via API" da transportadora passam pelo mesmo
  // caminho, então o valor gravado é sempre resposta da API, nunca tabela.
  const cotarRodonaves = async (
    disponiveis: TransportadoraComCanal[],
    cepOrigem: string,
    cepDestino: string,
    peso: number,
    vol: number,
    valor: number,
  ): Promise<string[]> => {
    // Etapa 093: nao cotar destino que a RTE comprovadamente nao atende.
    const cobertura = await rodonaves
      .checkCoverageAsync({ cep: cepDestino })
      .catch(() => null);
    const bloqueio = bloqueioDaCotacao(cobertura, cepDestino);
    if (bloqueio) throw new Error(bloqueio);

    const res = await rodonaves.getQuotationAsync({
      cepOrigem,
      cepDestino,
      peso,
      volumes: vol,
      valorMercadoria: valor,
    });
    if (!res?.data) throw new Error("A Rodonaves não retornou cotação");
    const id = await registrarCotacaoExterna(disponiveis, {
      nome: "Rodonaves",
      valor_cotado: res.data.Valor ?? null,
      prazo_dias: res.data.PrazoEntrega ?? null,
      observacoes: "Cotação automática API Rodonaves",
    });
    return id ? [id] : [];
  };

  const cotarMelhorEnvio = async (
    disponiveis: TransportadoraComCanal[],
    cepOrigem: string,
    cepDestino: string,
    peso: number,
  ): Promise<string[]> => {
    const res: unknown = await melhorEnvio.calcularFrete.mutateAsync({
      from: { postal_code: cepOrigem },
      to: { postal_code: cepDestino },
      volumes: [{ width: 20, height: 20, length: 20, weight: peso }],
    });
    if (!Array.isArray(res)) {
      throw new Error("O Melhor Envio não retornou cotações");
    }
    const opcoes = (res as CotacaoMelhorEnvio[]).filter((o) => !o.error);
    if (opcoes.length === 0) {
      throw new Error("Nenhum serviço do Melhor Envio respondeu");
    }
    const criadas: string[] = [];
    for (const option of opcoes) {
      const id = await registrarCotacaoExterna(disponiveis, {
        nome: "Melhor Envio",
        valor_cotado: parseFloat(String(option.price ?? "0")),
        prazo_dias: option.delivery_range?.max ?? option.delivery_time ?? null,
        observacoes: `Melhor Envio — serviço: ${option.name}`,
      });
      if (id) criadas.push(id);
    }
    return criadas;
  };

  const cotarCanalAutomatico = async (
    canal: CanalAutomatico,
    disponiveis: TransportadoraComCanal[],
  ): Promise<string[]> => {
    const peso = parseFloat(pesoKg);
    const valor = valorMercadoria ? parseFloat(valorMercadoria) : 0;
    const vol = parseInt(volumes) || 1;
    const cepOrigem = origemCep.replace(/\D/g, "");
    const cepDestino = destinoCep.replace(/\D/g, "");
    if (canal === "Rodonaves") {
      return cotarRodonaves(
        disponiveis,
        cepOrigem,
        cepDestino,
        peso,
        vol,
        valor,
      );
    }
    if (canal === "Melhor Envio") {
      return cotarMelhorEnvio(disponiveis, cepOrigem, cepDestino, peso);
    }
    const id = await (canal === "Lalamove"
      ? cotarLalamove(cepOrigem, cepDestino, disponiveis)
      : cotarBraspress(cepOrigem, cepDestino, disponiveis, peso, valor, vol));
    return id ? [id] : [];
  };

  // Etapas 095/096: dispara os canais automáticos um a um, guardando status e
  // mensagem de erro de cada um. `somente` repete só o que falhou.
  const consultarCanaisAutomaticos = async (
    disponiveis: TransportadoraComCanal[],
    somente?: CanalAutomatico[],
  ) => {
    const alvos =
      somente ??
      CANAIS_AUTOMATICOS.filter(
        (c) =>
          (c !== "Lalamove" || lalamoveAtiva) &&
          (c !== "Braspress" || braspressPronta),
      );
    if (alvos.length === 0) return;

    setStatusCanais((atual) => {
      const proximo = { ...atual };
      alvos.forEach((c) => {
        proximo[c] = "andamento";
      });
      return proximo;
    });
    setFalhasCanais((atual) => {
      const proximo = { ...atual };
      alvos.forEach((c) => {
        delete proximo[c];
      });
      return proximo;
    });

    await Promise.all(
      alvos.map(async (canal) => {
        try {
          await cotarCanalAutomatico(canal, disponiveis);
          setStatusCanais((atual) => ({ ...atual, [canal]: "ok" }));
        } catch (e) {
          const mensagem = e instanceof Error ? e.message : String(e);
          setStatusCanais((atual) => ({ ...atual, [canal]: "falha" }));
          setFalhasCanais((atual) => ({ ...atual, [canal]: mensagem }));
        }
      }),
    );
  };

  const repetirCanal = (canal: CanalAutomatico) =>
    consultarCanaisAutomaticos(carriers, [canal]);

  /**
   * Busca que apaga a lista e as cotacoes em tela. Nova busca troca o trecho, entao
   * os precos recebidos deixam de valer — mas some-los num clique sem aviso perdia
   * trabalho de negociacao (auditoria 2026-12-14).
   */
  const executarBusca = async () => {
    if (!origemEstado || !destinoEstado) {
      toast.error("Selecione os estados de origem e destino");
      return;
    }

    setIsSearching(true);
    setHasSearched(true);
    setErroBusca(null);
    void refetchCotacoes();
    setCarriers([]);

    try {
      // 1. Local routes search
      const localResults = await searchRoutes(
        origemEstado,
        destinoEstado,
        origemCidade || undefined,
        destinoCidade || undefined,
      );
      const enriched: TransportadoraComCanal[] = localResults.map((rota) => {
        const t = rota.transportadora as
          | {
              api_disponivel?: boolean;
              whatsapp_operacional?: string;
              email_comercial?: string;
            }
          | undefined;
        const hasApi = t?.api_disponivel === true;
        const hasWhatsapp = !!t?.whatsapp_operacional;
        let canal: "api" | "whatsapp" | "email" = "email";
        if (hasApi) canal = "api";
        else if (hasWhatsapp) canal = "whatsapp";
        return {
          ...rota,
          canal_cotacao: canal,
          whatsapp: t?.whatsapp_operacional,
          email: t?.email_comercial,
          api_disponivel: hasApi,
        };
      });
      setCarriers(enriched);

      // 2. Cotações automáticas. Etapa 095: cada canal roda isolado, com status
      // próprio; falha de um não derruba os outros nem some no console.
      if (origemCep && destinoCep && pesoKg) {
        void consultarCanaisAutomaticos(enriched);
      }

      if (enriched.length === 0)
        toast.info("Nenhuma transportadora local encontrada");
      else
        toast.success(
          `${enriched.length} transportadora(s) local(is) encontrada(s)`,
        );
    } catch (erro) {
      setErroBusca(erro);
      toast.error("Erro ao buscar transportadoras");
    } finally {
      setIsSearching(false);
    }
  };

  const { confirm } = useConfirm();
  const temCotacaoEmTela = cotacoes.length > 0 || carriers.length > 0;

  const handleSearch = () => {
    if (!temCotacaoEmTela) return executarBusca();
    confirm({
      title: "Nova busca apaga as cotações desta?",
      description: `Já existem ${cotacoes.length} cotação(ões) e ${carriers.length} transportadora(s) para o trecho atual. Buscar de novo troca o trecho e descarta esses resultados — o que já foi respondido e não foi escolhido some da tela.`,
      confirmText: "Buscar de novo",
      cancelText: "Manter atual",
      type: "warning",
      verb: "Buscar",
      onConfirm: () => void executarBusca(),
    });
  };

  // Devolve o id da cotação criada (etapa 098: a tela de conclusão leva ao registro).
  const registrarCotacaoPendente = async (
    carrier: TransportadoraComCanal,
    canal: "whatsapp" | "email" | "api",
    pesoKgValue: number | undefined,
    observacoes: string,
  ) => {
    const criada = await createCotacao.mutateAsync({
      transportadora_id: carrier.transportadora_id,
      canal,
      origem_estado: origemEstado,
      destino_estado: destinoEstado,
      peso_kg: pesoKgValue,
      volumes: parseInt(volumes),
      observacoes,
    });
    return (criada as { id?: string } | undefined)?.id;
  };

  const enviarCotacaoWhatsappEmpresa = async (
    carrier: TransportadoraComCanal,
  ) => {
    if (!conexaoEscolhida) {
      toast.error("Escolha a conexão de WhatsApp da empresa antes de enviar");
      return;
    }
    // A Evolution exige E.164 e nao normaliza: o cadastro guarda o numero como
    // o operador digitou, entao o telefone passa pelo normalizador antes.
    const phone = paraWhatsappE164(carrier.whatsapp);
    if (!phone) {
      toast.error(
        `WhatsApp inválido no cadastro de ${
          carrier.transportadora?.nome_fantasia || "transportadora"
        }: informe com DDD.`,
      );
      return;
    }
    await sendCotacao.mutateAsync({
      instance: conexaoEscolhida,
      phone,
      transportadora: carrier.transportadora?.nome_fantasia || undefined,
      origem: [origemEstado, origemCidade].filter(Boolean).join(" - "),
      destino: [destinoEstado, destinoCidade].filter(Boolean).join(" - "),
      peso: pesoKg || undefined,
      volumes,
      valor_mercadoria: valorMercadoria || undefined,
    });
    return registrarCotacaoPendente(
      carrier,
      "whatsapp",
      pesoKg ? parseFloat(pesoKg) : undefined,
      "Cotação enviada pelo WhatsApp da empresa",
    );
  };

  // Sem regex de duas quantificadoras encadeadas (backtracking superlinear);
  // checagem simples equivalente a "um @, domínio com ponto, sem espaço/<>".
  const emailValido = (email: string): boolean => {
    if (!email || /[\s<>]/.test(email)) return false;
    const arroba = email.indexOf("@");
    if (arroba <= 0 || arroba !== email.lastIndexOf("@")) return false;
    const dominio = email.slice(arroba + 1);
    return dominio.includes(".") && dominio.length > 2;
  };

  const enviarCotacaoPorEmail = async (carrier: TransportadoraComCanal) => {
    await sendCotacaoEmail.mutateAsync({
      to: carrier.email as string,
      transportadora: carrier.transportadora?.nome_fantasia || "Transportadora",
      origem: [origemEstado, origemCidade].filter(Boolean).join(" - "),
      destino: [destinoEstado, destinoCidade].filter(Boolean).join(" - "),
      peso_kg: pesoKg || undefined,
      volumes,
      valor_mercadoria: valorMercadoria || undefined,
    });
    return registrarCotacaoPendente(
      carrier,
      "email",
      pesoKg ? parseFloat(pesoKg) : undefined,
      "Nexus Blast: e-mail de cotação enviado automaticamente",
    );
  };

  const cotarOuRegistrar = async (
    carrier: TransportadoraComCanal,
  ): Promise<ResultadoCotacaoBlast> => {
    if (carrier.canal_cotacao === "api") {
      return handleCotarAPI(carrier, false);
    }

    if (carrier.canal_cotacao === "whatsapp") {
      // Com conexao da empresa escolhida e telefone aproveitavel, o Blast envia
      // de verdade pela Evolution. Sem isso, mantem o registro honesto: cotacao
      // pendente aguardando resposta manual da transportadora.
      if (conexaoEscolhida && paraWhatsappE164(carrier.whatsapp)) {
        return {
          id: await enviarCotacaoWhatsappEmpresa(carrier),
          respondido: false,
        };
      }
      return {
        id: await registrarCotacaoPendente(
          carrier,
          "whatsapp",
          pesoKg ? parseFloat(pesoKg) : undefined,
          "Nexus Blast: Aguardando RPA/WhatsApp",
        ),
        respondido: false,
      };
    }

    // Ficha 03-19: o registro dizia "Email Automático Enviado" sem mandar
    // nada. Com e-mail cadastrado e válido, manda de verdade; sem isso,
    // mantém o registro honesto de cotação pendente, como no WhatsApp acima.
    if (emailValido(carrier.email || "")) {
      return { id: await enviarCotacaoPorEmail(carrier), respondido: false };
    }
    return {
      id: await registrarCotacaoPendente(
        carrier,
        "email",
        pesoKg ? parseFloat(pesoKg) : undefined,
        "Nexus Blast: aguardando envio manual (sem e-mail cadastrado)",
      ),
      respondido: false,
    };
  };

  const handleNexusBlast = async () => {
    if (carriers.length === 0) {
      toast.error("Busque transportadoras primeiro");
      return;
    }

    setIsBlasting(true);
    setBlastProgress(0);
    setBlastFalhas([]);
    setBlastItemAtual("");
    setBlastConcluidos(0);
    setBlastCancelado(false);
    setBlastConcluido(null);
    cancelarBlastRef.current = false;
    toast.info("Iniciando Nexus Blast: Cotação Automatizada em Massa");

    // `completed` mede andamento (a barra precisa chegar a 100%); `respondidas`
    // mede quantas voltaram com preço e `pendentes` as que só receberam o
    // pedido de cotação. São números diferentes.
    let completed = 0;
    let respondidas = 0;
    let pendentes = 0;
    const itens: { nome: string; cotacaoId?: string }[] = [];
    const falhas: { transportadora: string; mensagem: string }[] = [];
    const total = carriers.length;

    for (const carrier of carriers) {
      // Etapa 097: cancelar para o laço antes do próximo item; o que já saiu
      // fica registrado e é informado no fim.
      if (cancelarBlastRef.current) break;
      setBlastItemAtual(
        carrier.transportadora?.nome_fantasia || "Transportadora",
      );
      try {
        const resultado = await cotarOuRegistrar(carrier);
        if (resultado.respondido) respondidas++;
        else pendentes++;
        itens.push({
          nome: carrier.transportadora?.nome_fantasia || "Transportadora",
          cotacaoId: resultado.id,
        });
      } catch (e) {
        log.error(
          `Erro ao cotar com ${carrier.transportadora?.nome_fantasia}:`,
          e,
        );
        falhas.push({
          transportadora: carrier.transportadora?.nome_fantasia || "N/A",
          mensagem: e instanceof Error ? e.message : String(e),
        });
      }
      completed++;
      setBlastConcluidos(completed);
      setBlastProgress(Math.round((completed / total) * 100));
    }

    setIsBlasting(false);
    setBlastItemAtual("");
    setBlastFalhas(falhas);
    setBlastConcluido({
      respondidas,
      pendentes,
      falhas: falhas.length,
      itens,
    });

    if (cancelarBlastRef.current) {
      toast.info(
        `Nexus Blast cancelado: ${completed} de ${total} processadas antes de parar — ${respondidas} com preço, ${pendentes} aguardando resposta.`,
      );
      return;
    }
    notificarFimDoBlast(respondidas, pendentes, total, falhas.length);
  };

  const cancelarBlast = () => {
    cancelarBlastRef.current = true;
    setBlastCancelado(true);
  };

  // Etapa 095: repete só as transportadoras que falharam, sem refazer as que
  // já responderam.
  const repetirFalhasDoBlast = async () => {
    const nomes = new Set(blastFalhas.map((f) => f.transportadora));
    const alvo = carriers.filter((c) =>
      nomes.has(c.transportadora?.nome_fantasia || "N/A"),
    );
    if (alvo.length === 0) return;

    setIsBlasting(true);
    setBlastFalhas([]);
    setBlastConcluidos(0);
    setBlastCancelado(false);
    setBlastConcluido(null);
    cancelarBlastRef.current = false;

    let feitos = 0;
    let respondidas = 0;
    let pendentes = 0;
    const novosItens: { nome: string; cotacaoId?: string }[] = [];
    const novasFalhas: { transportadora: string; mensagem: string }[] = [];
    for (const carrier of alvo) {
      if (cancelarBlastRef.current) break;
      setBlastItemAtual(
        carrier.transportadora?.nome_fantasia || "Transportadora",
      );
      try {
        const resultado = await cotarOuRegistrar(carrier);
        if (resultado.respondido) respondidas++;
        else pendentes++;
        novosItens.push({
          nome: carrier.transportadora?.nome_fantasia || "Transportadora",
          cotacaoId: resultado.id,
        });
      } catch (e) {
        novasFalhas.push({
          transportadora: carrier.transportadora?.nome_fantasia || "N/A",
          mensagem: e instanceof Error ? e.message : String(e),
        });
      }
      feitos++;
      setBlastConcluidos(feitos);
      setBlastProgress(Math.round((feitos / alvo.length) * 100));
    }
    setIsBlasting(false);
    setBlastItemAtual("");
    setBlastFalhas(novasFalhas);
    setBlastConcluido({
      respondidas,
      pendentes,
      falhas: novasFalhas.length,
      itens: novosItens,
    });
    notificarFimDoBlast(
      respondidas,
      pendentes,
      alvo.length,
      novasFalhas.length,
    );
  };

  // Ficha UI-CotacaoMultiCanal-01: o botão "cotar via API" não chamava API
  // nenhuma — gravava `taxa_fixa + preco_por_kg*peso` como se fosse resposta da
  // transportadora, e o operador negociava em cima de um preço inventado. Quem
  // tem integração cota de verdade; quem não tem fica pendente, sem valor.
  const handleCotarAPI = async (
    carrier: TransportadoraComCanal,
    avisar = true,
  ): Promise<ResultadoCotacaoBlast> => {
    if (!pesoKg) {
      toast.error("Informe o peso para cotar via API");
      return { respondido: false };
    }
    const provedor = provedorDaTransportadora(carrier);
    if (provedor) {
      const criadas = await cotarCanalAutomatico(provedor, carriers);
      return { id: criadas[0], respondido: criadas.length > 0 };
    }
    const nome = carrier.transportadora?.nome_fantasia || "a transportadora";
    const id = await registrarCotacaoPendente(
      carrier,
      "api",
      parseFloat(pesoKg),
      `Cotação via API solicitada — ${nome} não tem integração automática de preço`,
    );
    if (avisar) {
      toast.warning(
        `${nome} não tem integração automática: cotação registrada como pendente. Peça o valor por WhatsApp ou e-mail.`,
      );
    }
    return { id, respondido: false };
  };

  // O clique no cartão não espera a resposta: falha da API vira aviso, não
  // promessa rejeitada sem tratamento.
  const handleCotarAPIDoTicket = (carrier: TransportadoraComCanal) => {
    void handleCotarAPI(carrier).catch((e: unknown) => {
      toast.error(
        e instanceof Error
          ? e.message
          : "Falha ao cotar pela API da transportadora",
      );
    });
  };

  const handleCotarWhatsApp = (carrier: TransportadoraComCanal) => {
    // A cotacao sai pelo numero da empresa (Zapp Web V2), nao pelo WhatsApp
    // pessoal de quem clica: a conversa com a transportadora fica registrada no
    // atendimento. Sem telefone completo nao ha conversa para abrir, e registrar
    // a cotacao como enviada mentiria para quem cotou.
    const url = buildZappConversaUrl(carrier.whatsapp, {
      ref: String(carrier.transportadora_id ?? ""),
      texto: `Olá! Gostaria de cotar um frete:\n📍 Origem: ${origemEstado}${origemCidade ? " - " + origemCidade : ""}\n📍 Destino: ${destinoEstado}${destinoCidade ? " - " + destinoCidade : ""}\n📦 Peso: ${pesoKg || "(não informado)"} kg\n📦 Volumes: ${volumes}\n💰 Valor: ${valorMercadoria ? formatCurrency(parseFloat(valorMercadoria)) : "(não informado)"}\nAguardo retorno!`,
    });
    if (!url) {
      toast.error("WhatsApp da transportadora está incompleto", {
        description:
          "Corrija o telefone no cadastro da transportadora para cotar pelo Zapp.",
      });
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    createCotacao.mutate({
      transportadora_id: carrier.transportadora_id,
      canal: "whatsapp",
      origem_estado: origemEstado,
      destino_estado: destinoEstado,
      peso_kg: pesoKg ? parseFloat(pesoKg) : undefined,
      volumes: parseInt(volumes),
      observacoes: "WhatsApp enviado",
    });
    toast.success("Mensagem WhatsApp aberta!");
  };

  const handleCotarEmail = (carrier: TransportadoraComCanal) => {
    const subject = encodeURIComponent(
      `Cotação de Frete - ${origemEstado} → ${destinoEstado}`,
    );
    const body = encodeURIComponent(
      `Prezados,\n\nSolicito cotação:\nOrigem: ${origemEstado}\nDestino: ${destinoEstado}\nPeso: ${pesoKg || "?"} kg\nVolumes: ${volumes}\n\nAtenciosamente.`,
    );
    window.open(
      `mailto:${carrier.email}?subject=${subject}&body=${body}`,
      "_blank",
      "noopener,noreferrer",
    );
    createCotacao.mutate({
      transportadora_id: carrier.transportadora_id,
      canal: "email",
      origem_estado: origemEstado,
      destino_estado: destinoEstado,
      peso_kg: pesoKg ? parseFloat(pesoKg) : undefined,
      volumes: parseInt(volumes),
      observacoes: "Email enviado",
    });
    toast.success("Email aberto!");
  };

  const handleRegistrarResposta = () => {
    if (!manualValor) {
      toast.error("Informe o valor");
      return;
    }
    const pendente = manualCotacaoId
      ? cotacoes.find((c) => c.id === manualCotacaoId)
      : null;
    if (!pendente) {
      toast.error(
        "Cotação pendente não encontrada — atualize a lista e tente de novo",
      );
      return;
    }
    // O hook preenche responded_at, invalida a query e emite o toast de sucesso.
    updateCotacao.mutate({
      id: pendente.id,
      valor_cotado: parseFloat(manualValor),
      prazo_dias: manualPrazo ? parseInt(manualPrazo) : undefined,
      observacoes: manualObs || pendente.observacoes || undefined,
      status: "respondido",
    });
    setManualDialog(false);
    setManualValor("");
    setManualPrazo("");
    setManualObs("");
    setSelectedCarrier(null);
    setManualCotacaoId(null);
  };

  /**
   * Escolha explicita do operador (etapa 040): grava status=selecionado na linha.
   * A de menor valor continua sendo sugestao, nao decisao automatica.
   */
  const handleEscolherCotacao = (cotacaoId: string) => {
    selectCotacao.mutate(cotacaoId);
  };

  // "respondido" + "selecionado": ao escolher, a linha muda de status na
  // invalidacao da query e, sem isso, melhor cotacao/economia/passo voltariam
  // para o estado anterior logo apos a escolha.
  const respondidas = useMemo(
    () =>
      cotacoes.filter(
        (c) =>
          (c.status === "respondido" || c.status === "selecionado") &&
          c.valor_cotado !== null,
      ),
    [cotacoes],
  );
  const melhorCotacao =
    respondidas.length > 0
      ? respondidas.reduce((a, b) =>
          (a.valor_cotado ?? Infinity) < (b.valor_cotado ?? Infinity) ? a : b,
        )
      : null;
  const savings = useMemo(() => {
    if (respondidas.length < 2) {
      return 0;
    }
    const v = respondidas.map((c) => c.valor_cotado!);
    return Math.max(...v) - Math.min(...v);
  }, [respondidas]);
  const averageValue = useMemo(() => {
    if (respondidas.length === 0) {
      return null;
    }
    const v = respondidas.map((c) => c.valor_cotado!);
    return v.reduce((acc, x) => acc + x, 0) / v.length;
  }, [respondidas]);
  const currentStep = useMemo(() => {
    if (cotacoes.some((c) => c.status === "respondido")) {
      return 3;
    }
    if (cotacoes.length > 0) {
      return 2;
    }
    if (hasSearched && carriers.length > 0) {
      return 1;
    }
    return 0;
  }, [cotacoes, hasSearched, carriers]);

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto pb-12">
      {rascunho.pendente && !formularioPreenchido && (
        <Alert className="border-info/40 bg-info/5">
          <AlertTitle className="text-info text-sm font-bold uppercase tracking-wider flex items-center gap-2">
            <History className="w-4 h-4" />
            Cotação começada
          </AlertTitle>
          <AlertDescription className="text-xs text-white/70 space-y-3">
            <p>
              Você deixou uma cotação em andamento
              {rascunho.pendente.dados.origemCidade ||
              rascunho.pendente.dados.origemCep
                ? ` (${[
                    rascunho.pendente.dados.origemCidade,
                    rascunho.pendente.dados.destinoCidade,
                  ]
                    .filter(Boolean)
                    .join(" → ")})`
                : ""}
              . Quer continuar de onde parou?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => rascunho.continuar()}
                className="gap-2"
              >
                <PlayCircle className="w-4 h-4" />
                Continuar de onde parei
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={descartarRascunho}
                className="gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Começar do zero
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
      {!melhorEnvio.integracaoAtiva && (
        <Alert className="border-warning/40 bg-warning/5">
          <AlertTitle className="text-warning text-sm font-bold uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Melhor Envio desativado
          </AlertTitle>
          <AlertDescription className="text-xs text-white/70">
            A flag{" "}
            <code className="text-white/80 bg-white/5 px-1 rounded">
              melhor_envio_enabled
            </code>{" "}
            está desligada em Configurações. Nenhuma cotação é pedida ao Melhor
            Envio enquanto ela estiver assim; as outras fontes continuam
            funcionando.
          </AlertDescription>
        </Alert>
      )}
      {melhorEnvio.integracaoAtiva && !melhorEnvio.meAvailable && (
        <Alert className="border-warning/40 bg-warning/5">
          <AlertTitle className="text-warning text-sm font-bold uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Melhor Envio indisponível
          </AlertTitle>
          <AlertDescription className="text-xs text-white/70 space-y-2">
            <p>
              O token{" "}
              <code className="text-white/80 bg-white/5 px-1 rounded">
                MELHOR_ENVIO_TOKEN
              </code>{" "}
              não está configurado no Supabase. Configure em{" "}
              <strong>Edge Functions → Secrets</strong> para ativar cotações via
              Melhor Envio. Outras fontes (Rodonaves, Lalamove, transportadoras
              locais) continuam funcionando.
            </p>
            <p className="text-white/50">
              Já configurou?{" "}
              <button
                type="button"
                onClick={() => {
                  try {
                    window.sessionStorage.removeItem("me-available");
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="text-primary hover:underline font-semibold"
              >
                Re-tentar detecção
              </button>
            </p>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                <Rocket className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl">Freight Command</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                    Nexus_Blast_Enabled
                  </span>
                </div>
                <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                  SMART COTAÇÃO • MULTI-CHANNEL
                </span>
              </div>
            </div>
          </h1>
          <p className="max-w-md text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Disparar e responder cotações — o histórico e a comparação ficam no
            Dashboard de Cotações
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setCoverageDialog(true)}
            className="h-14 px-8 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-xs gap-3 hover:bg-white/5 transition-all group"
          >
            <Map className="w-4 h-4 text-primary" />
            Ver Malha
          </Button>
          <Button
            size="lg"
            onClick={() => (window.location.href = "/dashboard-cotacoes")}
            className="h-14 px-8 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 font-black uppercase tracking-widest text-xs gap-3 transition-all shadow-lg shadow-primary/20"
          >
            <TrendingDown className="w-4 h-4" />
            Acompanhar cotações
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-4">
        <div className="flex-1 space-y-1">
          <Label htmlFor="cotacao-multi-canal-estrategia-nexus-priorizacao">
            Estratégia Nexus (Priorização)
          </Label>
          <Select value={nexusStrategy} onValueChange={setNexusStrategy}>
            <SelectTrigger id="cotacao-multi-canal-estrategia-nexus-priorizacao" className="h-10 border-primary/20 bg-primary/5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Normal">
                Operação Normal (Foco: Preço)
              </SelectItem>
              <SelectItem value="Urgente">
                Entrega Urgente (Foco: Prazo)
              </SelectItem>
              <SelectItem value="Evento">
                Evento com Data Fixa (Híbrido)
              </SelectItem>
            </SelectContent>
          </Select>
          <div className="flex gap-2 mt-1">
            <Badge
              variant="ghost"
              className="text-xs px-1 py-0 h-4 bg-primary/10"
            >
              Preço: {Math.round(weights.price * 100)}%
            </Badge>
            <Badge
              variant="ghost"
              className="text-xs px-1 py-0 h-4 bg-primary/10"
            >
              Prazo: {Math.round(weights.time * 100)}%
            </Badge>
            <Badge
              variant="ghost"
              className="text-xs px-1 py-0 h-4 bg-primary/10"
            >
              Perf: {Math.round(weights.perf * 100)}%
            </Badge>
          </div>
        </div>
        <div className="flex-[3]">
          <StepProgress
            steps={[
              { id: "buscar", title: "Mapear Trecho" },
              { id: "cotar", title: "Nexus Blast" },
              { id: "receber", title: "Consolidar Respostas" },
              { id: "selecionar", title: "Decisão Inteligente" },
            ]}
            currentStep={currentStep}
          />
        </div>
      </div>

      {/* Nexus Blast Control */}
      <AnimatePresence>
        {carriers.length > 0 && !isBlasting && currentStep === 1 && (
          <m.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <Alert className="border-primary bg-primary/5">
              <Rocket className="h-4 w-4 text-primary" />
              <AlertTitle className="text-primary font-bold flex items-center justify-between">
                Trecho Mapeado: {carriers.length} Transportadoras Disponíveis
                <Button
                  onClick={handleNexusBlast}
                  className="bg-primary hover:bg-primary/90"
                >
                  <Zap className="w-4 h-4 mr-2" /> Iniciar Nexus Blast
                </Button>
              </AlertTitle>
              <AlertDescription>
                O Nexus Blast enviará solicitações automáticas para todas as
                transportadoras mapeadas para este trecho.
              </AlertDescription>
            </Alert>
          </m.div>
        )}
      </AnimatePresence>

      {isBlasting && (
        <Card className="border-primary animate-pulse">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium flex items-center gap-2">
                <Rocket className="w-4 h-4 text-primary" />
                Nexus Blast em Execução...
              </span>
              <span className="text-sm font-bold text-primary">
                {blastProgress}%
              </span>
            </div>
            <Progress value={blastProgress} className="h-2" />
            <div className="mt-2 flex items-end justify-between gap-4">
              <p className="text-xs text-muted-foreground">
                {blastConcluidos} de {carriers.length} processadas
                {blastItemAtual ? ` — agora: ${blastItemAtual}` : ""}
                {blastCancelado
                  ? " — cancelando, o que já saiu fica registrado"
                  : ""}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={cancelarBlast}
                disabled={blastCancelado}
              >
                {blastCancelado ? "Cancelando..." : "Cancelar envio"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!isBlasting && blastConcluido && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Nexus Blast concluído: {blastConcluido.respondidas} com preço,{" "}
              {blastConcluido.pendentes} aguardando resposta e{" "}
              {blastConcluido.falhas} com falha
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {blastConcluido.itens.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {blastConcluido.itens.map((item) => (
                  <Badge
                    key={`${item.nome}-${item.cotacaoId ?? ""}`}
                    variant="secondary"
                    className="gap-1"
                  >
                    {item.nome}
                    {item.cotacaoId && (
                      <button
                        type="button"
                        className="underline underline-offset-2"
                        onClick={() =>
                          setSelectedCarrier(
                            carriers.find(
                              (c) =>
                                (c.transportadora?.nome_fantasia ||
                                  "Transportadora") === item.nome,
                            ) ?? null,
                          )
                        }
                      >
                        ver
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {blastConcluido.falhas > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void repetirFalhasDoBlast()}
                >
                  <Timer className="mr-2 h-4 w-4" /> Repetir só as{" "}
                  {blastConcluido.falhas} com falha
                </Button>
              )}
              <Button size="sm" onClick={() => void refetchCotacoes()}>
                Ver cotações registradas
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setBlastConcluido(null)}
              >
                Fechar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {Object.keys(falhasCanais).length > 0 &&
        Object.entries(falhasCanais).map(([canal, mensagem]) => (
          <Card key={canal} className="border-destructive/40 bg-destructive/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="text-xs">
                <span className="font-medium text-destructive">
                  {canal} não respondeu
                </span>
                <span className="text-muted-foreground"> — {mensagem}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  statusCanais[canal as CanalAutomatico] === "andamento"
                }
                onClick={() => void repetirCanal(canal as CanalAutomatico)}
              >
                Repetir {canal}
              </Button>
            </CardContent>
          </Card>
        ))}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <CotacaoSearchForm
            origemEstado={origemEstado}
            setOrigemEstado={setOrigemEstado}
            destinoEstado={destinoEstado}
            setDestinoEstado={setDestinoEstado}
            origemCidade={origemCidade}
            setOrigemCidade={setOrigemCidade}
            destinoCidade={destinoCidade}
            setDestinoCidade={setDestinoCidade}
            origemCep={origemCep}
            setOrigemCep={setOrigemCep}
            destinoCep={destinoCep}
            setDestinoCep={setDestinoCep}
            pesoKg={pesoKg}
            setPesoKg={setPesoKg}
            volumes={volumes}
            setVolumes={setVolumes}
            valorMercadoria={valorMercadoria}
            setValorMercadoria={setValorMercadoria}
            destinatarioDoc={destinatarioDoc}
            setDestinatarioDoc={setDestinatarioDoc}
            tipoFrete={tipoFreteBraspress}
            setTipoFrete={setTipoFreteBraspress}
            modal={modalBraspress}
            setModal={setModalBraspress}
            medidasCm={medidasCm}
            setMedidaCm={setMedidaCm}
            isSearching={isSearching}
            onSearch={handleSearch}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-success" />
                WhatsApp da Empresa
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {conexoesWhatsapp.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Evolution não configurada: a cotação por WhatsApp continua
                  sendo registrada como pendente, para resposta manual.
                </p>
              ) : (
                <>
                  {conexoesWhatsapp.length > 1 ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="cotacao-multi-canal-conexao-usada-no-envio">Conexão usada no envio</Label>
                      <Select
                        value={conexaoEscolhida}
                        onValueChange={setInstanciaWhatsapp}
                      >
                        <SelectTrigger id="cotacao-multi-canal-conexao-usada-no-envio">
                          <SelectValue placeholder="Escolha a conexão" />
                        </SelectTrigger>
                        <SelectContent>
                          {conexoesWhatsapp.map((nome) => (
                            <SelectItem key={nome} value={nome}>
                              {nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Conexão:</span>
                      <span className="font-bold">{conexaoEscolhida}</span>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    O botão “Enviar” manda a solicitação de cotação pelo
                    WhatsApp da empresa e registra a cotação como pendente.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Coverage Summary */}
          {carriers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-success" />
                  Cobertura de Malha
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">
                    Transportadoras:
                  </span>
                  <span className="font-bold">{carriers.length}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">
                    Cotação Instantânea (API):
                  </span>
                  <Badge variant="outline" className="text-success">
                    {carriers.filter((c) => c.canal_cotacao === "api").length}
                  </Badge>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Prazo Médio:</span>
                  <span className="font-bold">
                    {(
                      carriers.reduce(
                        (acc, c) => acc + (c.prazo_dias || 0),
                        0,
                      ) / carriers.length
                    ).toFixed(1)}{" "}
                    dias
                  </span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savings > 0 && (
              <m.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 p-3 rounded-lg bg-success/10 border border-success/20"
              >
                <TrendingDown className="w-5 h-5 text-success shrink-0" />
                <div>
                  <p className="text-sm font-medium">Economia Detectada</p>
                  <p className="text-lg font-bold text-success">
                    {formatCurrency(savings)}
                  </p>
                </div>
              </m.div>
            )}
            {melhorCotacao && negociacaoIaAtiva && (
              <m.div
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
              >
                <NegotiationAssistant
                  bestValue={melhorCotacao.valor_cotado}
                  carrierName={nomeTransportadora(melhorCotacao)}
                  averageValue={averageValue}
                  onNegotiate={() => {
                    const msg =
                      `Olá! Sobre a cotação com ${nomeTransportadora(melhorCotacao)}: ` +
                      `o valor de ${formatCurrency(melhorCotacao.valor_cotado ?? 0)} ` +
                      `é a melhor oferta desta consulta. Podemos fechar nesse valor?`;
                    window.open(
                      `${zappBaseUrl()}/?view=inbox&origem=loggi&texto=${encodeURIComponent(msg)}`,
                      "_blank",
                      "noopener,noreferrer",
                    );
                    toast.success(
                      "Argumento aberto no Zapp Web — escolha a transportadora",
                    );
                  }}
                  onAccept={() => handleEscolherCotacao(melhorCotacao.id)}
                />
              </m.div>
            )}
          </div>

          {/* Smart Recommendations */}
          <AnimatePresence>
            {respondidas.length > 0 && (
              <m.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-4"
              >
                {/* Cheaper */}
                <Card className="border-success/50 bg-success/5">
                  <CardHeader className="p-3">
                    <CardTitle className="text-xs flex items-center gap-1 text-success">
                      <Award className="w-3 h-3" /> CAMPEÃO DE PREÇO
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 pt-0">
                    <p className="font-bold text-sm truncate">
                      {melhorCotacao ? nomeTransportadora(melhorCotacao) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(melhorCotacao?.valor_cotado)}
                    </p>
                  </CardContent>
                </Card>

                {/* Faster */}
                {respondidas.length > 0 && (
                  <Card className="border-primary/50 bg-primary/5">
                    <CardHeader className="p-3">
                      <CardTitle className="text-xs flex items-center gap-1 text-primary">
                        <Timer className="w-3 h-3" /> CAMPEÃO DE PRAZO
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      {(() => {
                        const fastest = respondidas.reduce((a, b) =>
                          a.prazo_dias! < b.prazo_dias! ? a : b,
                        );
                        return (
                          <>
                            <p className="font-bold text-sm truncate">
                              {nomeTransportadora(fastest)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {fastest.prazo_dias} dias
                            </p>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                )}

                {/* Best Value */}
                {respondidas.length > 1 && (
                  <Card className="border-warning/50 bg-warning/5">
                    <CardHeader className="p-3">
                      <CardTitle className="text-xs flex items-center gap-1 text-warning">
                        <Zap className="w-3 h-3" /> MELHOR CUSTO-BENEFÍCIO
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      {(() => {
                        const bestValue = respondidas.reduce((a, b) => {
                          const scoreA =
                            (a.valor_cotado ?? 0) * weights.price +
                            (a.prazo_dias || 0) * 50 * weights.time;
                          const scoreB =
                            (b.valor_cotado ?? 0) * weights.price +
                            (b.prazo_dias || 0) * 50 * weights.time;
                          return scoreA < scoreB ? a : b;
                        });
                        return (
                          <>
                            <p className="font-bold text-sm truncate">
                              {nomeTransportadora(bestValue)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Equilíbrio sugerido pelo Nexus
                            </p>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                )}
              </m.div>
            )}
          </AnimatePresence>

          {isLoading && cotacoes.length === 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Carregando cotações…</CardTitle>
              </CardHeader>
              <CardContent>
                <SkeletonTable rows={4} cols={5} />
              </CardContent>
            </Card>
          )}

          {!isLoading && error && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="p-4 space-y-3">
                <p className="text-sm font-medium text-destructive">
                  Não foi possível carregar as cotações registradas.
                </p>
                <p className="text-xs text-muted-foreground">{error.message}</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void refetchCotacoes()}
                >
                  Tentar novamente
                </Button>
              </CardContent>
            </Card>
          )}

          <AnimatePresence>
            {hasSearched && erroBusca !== null && (
              <ErrorState
                title="Erro ao buscar transportadoras"
                description="Nenhuma transportadora foi carregada para este trecho. Tente de novo; se continuar, avise o suporte com o horário."
                error={erroBusca}
                onRetry={() => void handleSearch()}
              />
            )}

            {hasSearched && erroBusca === null && (
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <CotacaoCarrierList
                  carriers={carriers}
                  onCotarAPI={handleCotarAPIDoTicket}
                  onCotarWhatsApp={handleCotarWhatsApp}
                  envioWhatsappPronto={!!conexaoEscolhida}
                  enviandoWhatsapp={sendCotacao.isPending}
                  onEnviarWhatsappEmpresa={(c) => {
                    // `mutateAsync` rejeita para o Nexus Blast contar a falha;
                    // no clique o proprio hook ja mostra o erro em toast.
                    void enviarCotacaoWhatsappEmpresa(c).catch(() => {});
                  }}
                  onCotarEmail={handleCotarEmail}
                  onRegistrar={(c) => {
                    const pendentes = cotacoes.filter(
                      (x) =>
                        x.transportadora_id === c.transportadora_id &&
                        x.status === "pendente",
                    );
                    if (pendentes.length === 0) {
                      toast.error(
                        `Nenhuma cotação pendente para ${
                          c.transportadora?.nome_fantasia ||
                          "esta transportadora"
                        } — cote antes de registrar a resposta.`,
                      );
                      return;
                    }
                    if (pendentes.length > 1) {
                      toast.error(
                        `Há ${pendentes.length} cotações pendentes para esta transportadora — registre a resposta pela linha desejada na tabela.`,
                      );
                      return;
                    }
                    setSelectedCarrier(c);
                    setManualCotacaoId(pendentes[0].id);
                    setManualDialog(true);
                  }}
                />
                {!isLoading && !error && cotacoes.length === 0 && (
                  <EmptyState
                    variant="inbox"
                    size="sm"
                    title="Nenhuma cotação registrada ainda"
                    description="Busque rotas e dispare uma cotação para uma transportadora desta busca — a resposta da transportadora aparece aqui."
                  />
                )}
                <CotacaoResultsTable
                  cotacoes={cotacoes}
                  melhorCotacao={melhorCotacao}
                  onEscolher={handleEscolherCotacao}
                  onRegistrar={(cotacaoId) => {
                    const cot = cotacoes.find((x) => x.id === cotacaoId);
                    if (!cot) {
                      toast.error(
                        "Cotação não encontrada — atualize a lista e tente de novo",
                      );
                      return;
                    }
                    setSelectedCarrier(
                      carriers.find(
                        (x) => x.transportadora_id === cot.transportadora_id,
                      ) ?? null,
                    );
                    setManualCotacaoId(cot.id);
                    setManualDialog(true);
                  }}
                />
                {blastFalhas.length > 0 && (
                  <Card className="border-destructive/40 bg-destructive/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-sm text-destructive">
                        <AlertTriangle className="h-4 w-4" />
                        {blastFalhas.length} transportadora(s) falharam no Nexus
                        Blast
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1">
                      {blastFalhas.map((f) => (
                        <p
                          key={`${f.transportadora}-${f.mensagem}`}
                          className="text-xs"
                        >
                          <span className="font-medium">
                            {f.transportadora}
                          </span>
                          <span className="text-muted-foreground">
                            {" — "}
                            {f.mensagem}
                          </span>
                        </p>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Dialog open={manualDialog} onOpenChange={setManualDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Registrar Cotação -{" "}
              {selectedCarrier?.transportadora?.nome_fantasia ??
                cotacoes.find((x) => x.id === manualCotacaoId)?.transportadora
                  ?.nome_fantasia ??
                "cotação pendente"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="cotacao-multi-canal-valor-do-frete-r">Valor do Frete (R$)</Label>
              <Input id="cotacao-multi-canal-valor-do-frete-r"
                type="number"
                value={manualValor}
                onChange={(e) => setManualValor(e.target.value)}
                placeholder="150.00"
              />
            </div>
            <div>
              <Label htmlFor="cotacao-multi-canal-prazo-dias">Prazo (dias)</Label>
              <Input id="cotacao-multi-canal-prazo-dias"
                type="number"
                value={manualPrazo}
                onChange={(e) => setManualPrazo(e.target.value)}
                placeholder="5"
              />
            </div>
            <div>
              <Label htmlFor="cotacao-multi-canal-observacoes">Observações</Label>
              <Textarea id="cotacao-multi-canal-observacoes"
                value={manualObs}
                onChange={(e) => setManualObs(e.target.value)}
                placeholder="Notas..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleRegistrarResposta}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={coverageDialog} onOpenChange={setCoverageDialog}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          <DialogTitle className="sr-only">
            Cobertura da rede Loggi Flow
          </DialogTitle>
          <NexusCoverageMap />
        </DialogContent>
      </Dialog>
    </div>
  );
}
