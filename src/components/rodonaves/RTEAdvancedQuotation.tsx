/* eslint-disable max-lines */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { type OrigemFrete } from "@/lib/rodonaves/origens";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import { useMarcaEdicao } from "@/hooks/common/useMarcaEdicao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import {
  useFeatureFlag,
  useModoAprovacaoColeta,
} from "@/hooks/security/useFeatureFlags";
import { proximaDataDeColeta } from "@/lib/rodonaves/coletaAutomatica";
import {
  clienteRteExato,
  documentoSoDigitos,
  mensagemSemDestinatario,
} from "@/lib/rodonaves/destinatarioRte";
import {
  Calculator,
  FileText,
  Truck,
  RefreshCw,
  Key,
  Upload,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { RTEOrigemSelector } from "./RTEOrigemSelector";
import { OrigemDeDespacho } from "./OrigemDeDespacho";
import { RTELoteCotacao } from "./RTELoteCotacao";
import {
  canDispatch,
  capabilityWarning,
  dispatchBlockReason,
} from "@/lib/rodonaves";
import {
  camposFaltando,
  mensagemDeFechamentoIncompleto,
} from "@/lib/rodonaves/cotacaoFechamento";
import { parseLocaleNumber } from "@/lib/formatters";

export function RTEAdvancedQuotation() {
  const rte = useRodonavesTracking();
  // Acao sabidamente bloqueada na RTE nao sai: o botao mostra o motivo.
  const reasonOf = (action: string) => dispatchBlockReason(action) ?? undefined;
  const warningOf = (action: string) => capabilityWarning(action) ?? undefined;
  const blocked = useCallback((action: string) => !canDispatch(action), []);
  const [tab, setTab] = useState("generate");
  // Etapa 077: coleta sugerida depois da NF-e vinculada.
  const coletaPosFaturamentoLigada = useFeatureFlag(
    "carrier:rodonaves:pickup-after-invoice",
  );
  // Etapa 077 item 3: `automatica` cria a coleta da cotação vinculada sem clique;
  // `confirmar` mantém o botão. Padrão seguro quando não há configuração salva.
  const { modo: modoAprovacaoColeta } = useModoAprovacaoColeta();
  const sugestaoDeColeta = proximaDataDeColeta(new Date());
  // Guarda de idempotência do agendamento automático: uma tentativa por cotação,
  // para re-render/reabrir a aba não criar coletas duplicadas na RTE.
  const coletasAutomaticasRef = useRef<Set<string>>(new Set());

  // Generate quotation
  const [genForm, setGenForm] = useState({
    senderTaxId: "",
    recipientTaxId: "",
    originZip: "",
    destinationZip: "",
    weight: "",
    volumes: "1",
    merchandiseValue: "",
    // Etapa 041: contato e telefone entram no body — sem eles a RTE devolve
    // cotacao sem ProtocolNumber.
    contactName: "",
    contactPhone: "",
    entregaId: "",
  });
  // Etapa 087: conferir o destinatario na RTE antes de cotar.
  const destinatario = clienteRteExato(
    rte.customerSearchResult?.data,
    genForm.recipientTaxId,
  );
  const destinoConferido =
    destinatario !== null &&
    documentoSoDigitos(rte.taxIdConsultado) ===
      documentoSoDigitos(genForm.recipientTaxId);

  // First quotation
  const [firstForm, setFirstForm] = useState({
    senderTaxId: "",
    recipientTaxId: "",
    originZip: "",
    destinationZip: "",
    weight: "",
    volumes: "1",
    merchandiseValue: "",
    contactName: "",
    contactPhone: "",
    entregaId: "",
  });

  // Update contact
  const [contactForm, setContactForm] = useState({
    quotationId: "",
    contactName: "",
    contactPhone: "",
    contactEmail: "",
  });

  // Digital carrier
  const [digitalForm, setDigitalForm] = useState({
    senderTaxId: "",
    recipientTaxId: "",
    originZip: "",
    destinationZip: "",
    weight: "",
    volumes: "1",
    merchandiseValue: "",
    contactName: "",
    contactPhone: "",
    entregaId: "",
  });

  // Update invoice key
  const [invoiceForm, setInvoiceForm] = useState({
    quotationId: "",
    invoiceKey: "",
  });

  // Create by quotation
  const [pickupQuotationId, setPickupQuotationId] = useState("");

  // CEP e CNPJ da origem cadastrada voltam sozinhos ao recarregar: não contam
  // como digitação.
  const { origens } = useOrigensDespacho();
  const semOrigem = (form: typeof genForm) => ({
    ...form,
    originZip: origens.some((o) => o.cep === form.originZip)
      ? ""
      : form.originZip,
    senderTaxId: origens.some((o) => o.cnpj === form.senderTaxId)
      ? ""
      : form.senderTaxId,
  });
  const enviado = useMarcaEdicao({
    gen: semOrigem(genForm),
    first: semOrigem(firstForm),
    digital: semOrigem(digitalForm),
    contact: contactForm,
    invoice: invoiceForm,
    pickup: pickupQuotationId,
  });

  // Etapa 041: monta o body de geracao e barra na tela o que a Edge recusaria.
  const bodyDoFechamento = (form: typeof genForm) => ({
    SenderTaxIdRegistration: form.senderTaxId,
    RecipientTaxIdRegistration: form.recipientTaxId,
    OriginZipCode: form.originZip,
    DestinationZipCode: form.destinationZip,
    Weight: parseFloat(form.weight),
    Volumes: parseInt(form.volumes),
    MerchandiseValue: parseLocaleNumber(form.merchandiseValue) ?? 0,
    ContactName: form.contactName,
    ContactPhone: form.contactPhone,
    ...(form.entregaId.trim() ? { EntregaId: form.entregaId.trim() } : {}),
  });

  const fechamentoCompleto = (form: typeof genForm) =>
    camposFaltando(bodyDoFechamento(form)).length === 0;

  const avisarFechamento = (form: typeof genForm) => {
    const faltando = camposFaltando(bodyDoFechamento(form));
    if (faltando.length > 0) {
      toast.error(mensagemDeFechamentoIncompleto(faltando));
      return false;
    }
    if (!form.weight || Number.isNaN(parseFloat(form.weight))) {
      toast.error("Informe o peso em kg.");
      return false;
    }
    return true;
  };

  const protocoloGerado =
    rte.generateQuotationResult?.protocolo ??
    rte.generateFirstQuotationResult?.protocolo ??
    rte.digitalCarrierQuotationResult?.protocolo;

  // Etapa 077 item 3: com `modo_coleta = automatica` a coleta da cotação vinculada
  // é criada sem clique — uma tentativa por cotação (guard em ref).
  const quotationIdParaColeta = invoiceForm.quotationId.trim();
  useEffect(() => {
    if (!coletaPosFaturamentoLigada || modoAprovacaoColeta !== "automatica")
      return;
    if (!quotationIdParaColeta) return;
    if (blocked("pickup-create-by-quotation")) return;
    if (coletasAutomaticasRef.current.has(quotationIdParaColeta)) return;
    coletasAutomaticasRef.current.add(quotationIdParaColeta);
    rte.createPickupByQuotation({
      body: { QuotationId: quotationIdParaColeta },
    });
  }, [
    coletaPosFaturamentoLigada,
    modoAprovacaoColeta,
    quotationIdParaColeta,
    blocked,
    rte,
  ]);

  // Callback stable para o `<RTEOrigemSelector>`: sem isso o `useEffect` dele
  // dependia so de `selecionadaId` e podia nao ver a origem editada.
  const aplicarOrigemNoForm = useCallback(function aplicar<
    T extends { originZip: string; senderTaxId: string },
  >(setForm: Dispatch<SetStateAction<T>>) {
    return (origem: OrigemFrete) =>
      setForm((p) => ({
        ...p,
        originZip: origem.cep || p.originZip,
        senderTaxId: origem.cnpj || p.senderTaxId,
      }));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Calculator className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Cotações Avançadas RTE / TMS</h3>
      </div>

      {protocoloGerado && (
        <p className="text-sm text-muted-foreground">
          Protocolo da última cotação:{" "}
          <span className="font-mono text-foreground">{protocoloGerado}</span> —
          gravado no envio quando o ID da entrega foi informado.
        </p>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap gap-1">
          <TabsTrigger value="generate">
            <Calculator className="w-3 h-3 mr-1" />
            Gerar TMS
          </TabsTrigger>
          <TabsTrigger value="first">
            <FileText className="w-3 h-3 mr-1" />
            Primeira
          </TabsTrigger>
          <TabsTrigger value="digital">
            <Truck className="w-3 h-3 mr-1" />
            Digital
          </TabsTrigger>
          <TabsTrigger value="contact">
            <RefreshCw className="w-3 h-3 mr-1" />
            Contato
          </TabsTrigger>
          <TabsTrigger value="invoice">
            <Key className="w-3 h-3 mr-1" />
            Chave NF-e
          </TabsTrigger>
          <TabsTrigger value="pickup">
            <Truck className="w-3 h-3 mr-1" />
            Coleta via Cotação
          </TabsTrigger>
          <TabsTrigger value="lote">
            <Upload className="w-3 h-3 mr-1" />
            Lote
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Gera uma cotação completa no sistema TMS da Rodonaves.
          </p>
          <RTEOrigemSelector
            onOrigemSelecionada={aplicarOrigemNoForm(setGenForm)}
          />
          <OrigemDeDespacho
            params={{
              cepDestino: genForm.destinationZip,
              peso: Number(genForm.weight.replace(",", ".")) || 0,
              volumes: Number(genForm.volumes) || 1,
              valorMercadoria:
                parseLocaleNumber(genForm.merchandiseValue) ?? 0,
              documentoDestinatario: genForm.recipientTaxId,
            }}
            cotar={(p) => rte.cotarEmLote(p)}
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-remetente">
                CNPJ Remetente *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-remetente"
                value={genForm.senderTaxId}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, senderTaxId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-destinatario">
                CNPJ Destinatário *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-destinatario"
                value={genForm.recipientTaxId}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, recipientTaxId: e.target.value }))
                }
              />
              <div className="flex items-center gap-2 mt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    rte.getCustomerByTaxId({
                      taxIdRegistration: documentoSoDigitos(
                        genForm.recipientTaxId,
                      ),
                    })
                  }
                >
                  <Search className="w-3 h-3 mr-1" />
                  Conferir na RTE
                </Button>
                {destinoConferido && (
                  <span className="text-xs text-primary">
                    Cliente RTE {destinatario?.id ?? "-"}
                    {destinatario?.nome ? ` · ${destinatario.nome}` : ""}
                  </span>
                )}
              </div>
              {destinatario === null &&
                documentoSoDigitos(rte.taxIdConsultado) ===
                  documentoSoDigitos(genForm.recipientTaxId) &&
                documentoSoDigitos(genForm.recipientTaxId) !== "" && (
                  <p className="text-xs text-destructive mt-1">
                    {mensagemSemDestinatario(genForm.recipientTaxId)}
                  </p>
                )}
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-origem">CEP Origem *</Label>
              <Input
                id="rte-cot-avancada-cep-origem"
                value={genForm.originZip}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, originZip: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-destino">
                CEP Destino *
              </Label>
              <Input
                id="rte-cot-avancada-cep-destino"
                value={genForm.destinationZip}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, destinationZip: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-peso-kg">Peso (kg) *</Label>
              <Input
                id="rte-cot-avancada-peso-kg"
                value={genForm.weight}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, weight: e.target.value }))
                }
                type="number"
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-volumes">Volumes</Label>
              <Input
                id="rte-cot-avancada-volumes"
                value={genForm.volumes}
                onChange={(e) =>
                  setGenForm((p) => ({ ...p, volumes: e.target.value }))
                }
                type="number"
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <Label htmlFor="rte-cot-avancada-contato">Contato *</Label>
                <Input
                  id="rte-cot-avancada-contato"
                  value={genForm.contactName}
                  onChange={(e) =>
                    setGenForm((p) => ({ ...p, contactName: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-cot-avancada-telefone">Telefone *</Label>
                <Input
                  id="rte-cot-avancada-telefone"
                  value={genForm.contactPhone}
                  onChange={(e) =>
                    setGenForm((p) => ({ ...p, contactPhone: e.target.value }))
                  }
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="rte-cot-avancada-entrega-id-opcional">
                  Entrega (ID, opcional)
                </Label>
                <Input
                  id="rte-cot-avancada-entrega-id-opcional"
                  value={genForm.entregaId}
                  placeholder="grava o protocolo no envio"
                  onChange={(e) =>
                    setGenForm((p) => ({ ...p, entregaId: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-valor-merc-r">
                Valor Merc. (R$)
              </Label>
              <Input
                id="rte-cot-avancada-valor-merc-r"
                value={genForm.merchandiseValue}
                onChange={(e) =>
                  setGenForm((p) => ({
                    ...p,
                    merchandiseValue: e.target.value,
                  }))
                }
                type="number"
              />
            </div>
          </div>
          <Button
            disabled={
              blocked("generate-quotation") || !fechamentoCompleto(genForm)
            }
            title={reasonOf("generate-quotation")}
            onClick={() => {
              if (!avisarFechamento(genForm)) return;
              rte.generateQuotation(
                { body: bodyDoFechamento(genForm) },
                { onSuccess: () => enviado("gen") },
              );
            }}
          >
            <Calculator className="w-4 h-4 mr-2" />
            Gerar Cotação TMS
          </Button>
        </TabsContent>

        <TabsContent value="first" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Gera a primeira cotação para novos clientes.
          </p>
          <RTEOrigemSelector
            onOrigemSelecionada={aplicarOrigemNoForm(setFirstForm)}
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-remetente-2">
                CNPJ Remetente *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-remetente-2"
                value={firstForm.senderTaxId}
                onChange={(e) =>
                  setFirstForm((p) => ({ ...p, senderTaxId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-destinatario-2">
                CNPJ Destinatário *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-destinatario-2"
                value={firstForm.recipientTaxId}
                onChange={(e) =>
                  setFirstForm((p) => ({
                    ...p,
                    recipientTaxId: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-origem-2">
                CEP Origem *
              </Label>
              <Input
                id="rte-cot-avancada-cep-origem-2"
                value={firstForm.originZip}
                onChange={(e) =>
                  setFirstForm((p) => ({ ...p, originZip: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-destino-2">
                CEP Destino *
              </Label>
              <Input
                id="rte-cot-avancada-cep-destino-2"
                value={firstForm.destinationZip}
                onChange={(e) =>
                  setFirstForm((p) => ({
                    ...p,
                    destinationZip: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-peso-kg-2">Peso (kg) *</Label>
              <Input
                id="rte-cot-avancada-peso-kg-2"
                value={firstForm.weight}
                onChange={(e) =>
                  setFirstForm((p) => ({ ...p, weight: e.target.value }))
                }
                type="number"
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-volumes-2">Volumes</Label>
              <Input
                id="rte-cot-avancada-volumes-2"
                value={firstForm.volumes}
                onChange={(e) =>
                  setFirstForm((p) => ({ ...p, volumes: e.target.value }))
                }
                type="number"
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <Label htmlFor="rte-cot-avancada-contato-2">Contato *</Label>
                <Input
                  id="rte-cot-avancada-contato-2"
                  value={firstForm.contactName}
                  onChange={(e) =>
                    setFirstForm((p) => ({ ...p, contactName: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-cot-avancada-telefone-2">Telefone *</Label>
                <Input
                  id="rte-cot-avancada-telefone-2"
                  value={firstForm.contactPhone}
                  onChange={(e) =>
                    setFirstForm((p) => ({
                      ...p,
                      contactPhone: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="rte-cot-avancada-entrega-id-opcional-2">
                  Entrega (ID, opcional)
                </Label>
                <Input
                  id="rte-cot-avancada-entrega-id-opcional-2"
                  value={firstForm.entregaId}
                  placeholder="grava o protocolo no envio"
                  onChange={(e) =>
                    setFirstForm((p) => ({ ...p, entregaId: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-valor-merc">Valor Merc.</Label>
              <Input
                id="rte-cot-avancada-valor-merc"
                value={firstForm.merchandiseValue}
                onChange={(e) =>
                  setFirstForm((p) => ({
                    ...p,
                    merchandiseValue: e.target.value,
                  }))
                }
                type="number"
              />
            </div>
          </div>
          <Button
            disabled={
              blocked("generate-first-quotation") ||
              !fechamentoCompleto(firstForm)
            }
            title={reasonOf("generate-first-quotation")}
            onClick={() => {
              if (!avisarFechamento(firstForm)) return;
              rte.generateFirstQuotation(
                {
                  body: bodyDoFechamento(firstForm),
                },
                { onSuccess: () => enviado("first") },
              );
            }}
          >
            <FileText className="w-4 h-4 mr-2" />
            Gerar Primeira Cotação
          </Button>
        </TabsContent>

        <TabsContent value="digital" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Gera cotação para transportadora digital.
          </p>
          <RTEOrigemSelector
            onOrigemSelecionada={aplicarOrigemNoForm(setDigitalForm)}
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-remetente-3">
                CNPJ Remetente *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-remetente-3"
                value={digitalForm.senderTaxId}
                onChange={(e) =>
                  setDigitalForm((p) => ({ ...p, senderTaxId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cnpj-destinatario-3">
                CNPJ Destinatário *
              </Label>
              <Input
                id="rte-cot-avancada-cnpj-destinatario-3"
                value={digitalForm.recipientTaxId}
                onChange={(e) =>
                  setDigitalForm((p) => ({
                    ...p,
                    recipientTaxId: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-origem-3">
                CEP Origem *
              </Label>
              <Input
                id="rte-cot-avancada-cep-origem-3"
                value={digitalForm.originZip}
                onChange={(e) =>
                  setDigitalForm((p) => ({ ...p, originZip: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-cep-destino-3">
                CEP Destino *
              </Label>
              <Input
                id="rte-cot-avancada-cep-destino-3"
                value={digitalForm.destinationZip}
                onChange={(e) =>
                  setDigitalForm((p) => ({
                    ...p,
                    destinationZip: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-peso-kg-3">Peso (kg) *</Label>
              <Input
                id="rte-cot-avancada-peso-kg-3"
                value={digitalForm.weight}
                onChange={(e) =>
                  setDigitalForm((p) => ({ ...p, weight: e.target.value }))
                }
                type="number"
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-volumes-3">Volumes</Label>
              <Input
                id="rte-cot-avancada-volumes-3"
                value={digitalForm.volumes}
                onChange={(e) =>
                  setDigitalForm((p) => ({ ...p, volumes: e.target.value }))
                }
                type="number"
              />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <Label htmlFor="rte-cot-avancada-contato-3">Contato *</Label>
                <Input
                  id="rte-cot-avancada-contato-3"
                  value={digitalForm.contactName}
                  onChange={(e) =>
                    setDigitalForm((p) => ({
                      ...p,
                      contactName: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-cot-avancada-telefone-3">Telefone *</Label>
                <Input
                  id="rte-cot-avancada-telefone-3"
                  value={digitalForm.contactPhone}
                  onChange={(e) =>
                    setDigitalForm((p) => ({
                      ...p,
                      contactPhone: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="rte-cot-avancada-entrega-id-opcional-3">
                  Entrega (ID, opcional)
                </Label>
                <Input
                  id="rte-cot-avancada-entrega-id-opcional-3"
                  value={digitalForm.entregaId}
                  placeholder="grava o protocolo no envio"
                  onChange={(e) =>
                    setDigitalForm((p) => ({ ...p, entregaId: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-valor-merc-2">Valor Merc.</Label>
              <Input
                id="rte-cot-avancada-valor-merc-2"
                value={digitalForm.merchandiseValue}
                onChange={(e) =>
                  setDigitalForm((p) => ({
                    ...p,
                    merchandiseValue: e.target.value,
                  }))
                }
                type="number"
              />
            </div>
          </div>
          <Button
            disabled={
              blocked("digital-carrier-quotation") ||
              !fechamentoCompleto(digitalForm)
            }
            title={
              reasonOf("digital-carrier-quotation") ??
              warningOf("digital-carrier-quotation")
            }
            onClick={() => {
              if (!avisarFechamento(digitalForm)) return;
              rte.digitalCarrierQuotation(
                {
                  body: bodyDoFechamento(digitalForm),
                },
                { onSuccess: () => enviado("digital") },
              );
            }}
          >
            <Truck className="w-4 h-4 mr-2" />
            Cotação Digital
          </Button>
        </TabsContent>

        <TabsContent value="lote" className="space-y-4">
          <RTELoteCotacao />
        </TabsContent>

        <TabsContent value="contact" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Atualizar dados de contato de uma cotação existente.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rte-cot-avancada-id-da-cotacao">
                ID da Cotação *
              </Label>
              <Input
                id="rte-cot-avancada-id-da-cotacao"
                value={contactForm.quotationId}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, quotationId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-nome-do-contato">
                Nome do Contato
              </Label>
              <Input
                id="rte-cot-avancada-nome-do-contato"
                value={contactForm.contactName}
                onChange={(e) =>
                  setContactForm((p) => ({ ...p, contactName: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-telefone-4">Telefone</Label>
              <Input
                id="rte-cot-avancada-telefone-4"
                value={contactForm.contactPhone}
                onChange={(e) =>
                  setContactForm((p) => ({
                    ...p,
                    contactPhone: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-email">Email</Label>
              <Input
                id="rte-cot-avancada-email"
                value={contactForm.contactEmail}
                onChange={(e) =>
                  setContactForm((p) => ({
                    ...p,
                    contactEmail: e.target.value,
                  }))
                }
              />
            </div>
          </div>
          <Button
            disabled={blocked("update-quotation-contact")}
            title={
              reasonOf("update-quotation-contact") ??
              warningOf("update-quotation-contact")
            }
            onClick={() =>
              rte.updateQuotationContact(
                {
                  body: {
                    QuotationId: contactForm.quotationId,
                    ContactName: contactForm.contactName,
                    ContactPhone: contactForm.contactPhone,
                    ContactEmail: contactForm.contactEmail,
                  },
                },
                { onSuccess: () => enviado("contact") },
              )
            }
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Atualizar Contato
          </Button>
        </TabsContent>

        <TabsContent value="invoice" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Vincular chave NF-e a uma cotação existente.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rte-cot-avancada-id-da-cotacao-2">
                ID da Cotação *
              </Label>
              <Input
                id="rte-cot-avancada-id-da-cotacao-2"
                value={invoiceForm.quotationId}
                onChange={(e) =>
                  setInvoiceForm((p) => ({ ...p, quotationId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-cot-avancada-chave-nf-e">Chave NF-e *</Label>
              <Input
                id="rte-cot-avancada-chave-nf-e"
                value={invoiceForm.invoiceKey}
                onChange={(e) =>
                  setInvoiceForm((p) => ({ ...p, invoiceKey: e.target.value }))
                }
                placeholder="44 dígitos"
              />
            </div>
          </div>
          <Button
            disabled={blocked("update-quotation-invoice-key")}
            title={
              reasonOf("update-quotation-invoice-key") ??
              warningOf("update-quotation-invoice-key")
            }
            onClick={() =>
              rte.updateQuotationInvoiceKey(
                {
                  body: {
                    QuotationId: invoiceForm.quotationId,
                    InvoiceKey: invoiceForm.invoiceKey,
                  },
                },
                { onSuccess: () => enviado("invoice") },
              )
            }
          >
            <Key className="w-4 h-4 mr-2" />
            Vincular NF-e
          </Button>

          {coletaPosFaturamentoLigada &&
            invoiceForm.quotationId.trim() !== "" && (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <p className="text-sm">
                  Coleta sugerida para{" "}
                  <strong>
                    {sugestaoDeColeta.split("-").reverse().join("/")}
                  </strong>{" "}
                  (próximo dia útil após o corte das 15h).
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={blocked("pickup-create-by-quotation")}
                  title={
                    reasonOf("pickup-create-by-quotation") ??
                    warningOf("pickup-create-by-quotation")
                  }
                  onClick={() =>
                    rte.createPickupByQuotation({
                      body: { QuotationId: invoiceForm.quotationId },
                    })
                  }
                >
                  <Truck className="w-4 h-4 mr-2" />
                  Agendar coleta desta cotação
                </Button>
                <p className="text-xs text-muted-foreground">
                  A RTE confirma a data na criação; a data acima é referência da
                  operação.
                </p>
                {modoAprovacaoColeta === "automatica" && (
                  <p className="text-xs text-success">
                    Aprovação automática ativa: a coleta é criada assim que esta
                    cotação é vinculada.
                  </p>
                )}
              </div>
            )}
        </TabsContent>

        <TabsContent value="pickup" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Criar coleta diretamente a partir de uma cotação existente.
          </p>
          <div className="max-w-sm">
            <Label htmlFor="rte-cot-avancada-id-da-cotacao-3">
              ID da Cotação *
            </Label>
            <Input
              id="rte-cot-avancada-id-da-cotacao-3"
              value={pickupQuotationId}
              onChange={(e) => setPickupQuotationId(e.target.value)}
              placeholder="Ex: QT-12345"
            />
          </div>
          <Button
            disabled={blocked("pickup-create-by-quotation")}
            title={
              reasonOf("pickup-create-by-quotation") ??
              warningOf("pickup-create-by-quotation")
            }
            onClick={() =>
              rte.createPickupByQuotation(
                { body: { QuotationId: pickupQuotationId } },
                { onSuccess: () => enviado("pickup") },
              )
            }
          >
            <Truck className="w-4 h-4 mr-2" />
            Criar Coleta via Cotação
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
