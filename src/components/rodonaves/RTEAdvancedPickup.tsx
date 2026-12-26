/* eslint-disable max-lines */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import {
  Truck,
  Plus,
  Loader2,
  CalendarDays,
  RefreshCw,
  Zap,
  FileText,
} from "lucide-react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { useMarcaEdicao } from "@/hooks/common/useMarcaEdicao";
import { RTECepAutoFill } from "./RTECepAutoFill";
import { validarColetaManual } from "@/lib/rodonaves/coletaManual";
import { toast } from "sonner";

const PICKUP_VAZIO = {
  senderTaxId: "",
  recipientTaxId: "",
  pickupDate: "",
  street: "",
  number: "",
  neighborhood: "",
  city: "",
  state: "",
  zipCode: "",
  volumes: "1",
  weight: "",
  merchandiseValue: "",
  observations: "",
};

export function RTEAdvancedPickup() {
  const rte = useRodonavesTracking();
  const [tab, setTab] = useState("create");
  const [showCreate, setShowCreate] = useState(false);

  // Create pickup form
  const [pickupForm, setPickupForm] = useState({
    senderTaxId: "",
    recipientTaxId: "",
    pickupDate: "",
    street: "",
    number: "",
    neighborhood: "",
    city: "",
    state: "",
    zipCode: "",
    volumes: "1",
    weight: "",
    merchandiseValue: "",
    observations: "",
  });

  // Etapa 076: Esc e clique fora só abandonam a coleta depois de confirmar.
  const { confirm } = useConfirm();
  const guardColeta = useDirtyDialogGuard({
    isDirty: JSON.stringify(pickupForm) !== JSON.stringify(PICKUP_VAZIO),
    confirm,
    onConfirmClose: () => setShowCreate(false),
  });

  // Automatic pickup
  const [autoForm, setAutoForm] = useState({
    senderTaxId: "",
    recipientTaxId: "",
    invoiceKey: "",
  });
  const autoEnviado = useMarcaEdicao(autoForm);

  // Express resend / get by ID
  const [pickupId, setPickupId] = useState("");

  // Dates by params
  const [datesParams, setDatesParams] = useState({
    senderZip: "",
    recipientZip: "",
    weight: "",
  });

  // Reschedule or Finalize
  const [rofForm, setRofForm] = useState({
    protocol: "",
    action: "reschedule",
    newDate: "",
  });

  // Etapa 078: a RTE recusa sem dizer qual campo faltou; valida aqui primeiro.
  const [errosColeta, setErrosColeta] = useState<string[]>([]);

  const handleCreate = () => {
    const validacao = validarColetaManual(pickupForm);
    setErrosColeta(validacao.erros);
    if (!validacao.valido) {
      toast.error(validacao.erros[0]);
      return;
    }
    rte.createPickup({
      body: {
        SenderTaxIdRegistration: pickupForm.senderTaxId,
        RecipientTaxIdRegistration: pickupForm.recipientTaxId,
        PickupDate: new Date(pickupForm.pickupDate).toISOString(),
        Address: {
          Street: pickupForm.street,
          Number: pickupForm.number,
          Neighborhood: pickupForm.neighborhood,
          City: pickupForm.city,
          State: pickupForm.state,
          ZipCode: pickupForm.zipCode,
        },
        Volumes: parseInt(pickupForm.volumes) || 1,
        Weight: parseFloat(pickupForm.weight) || 0,
        MerchandiseValue: parseFloat(pickupForm.merchandiseValue) || 0,
        Observations: pickupForm.observations,
      },
    });
    setShowCreate(false);
  };

  const handleAutomatic = () => {
    rte.generateAutomaticPickup(
      {
        body: {
          SenderTaxIdRegistration: autoForm.senderTaxId,
          RecipientTaxIdRegistration: autoForm.recipientTaxId,
          InvoiceKey: autoForm.invoiceKey,
        },
      },
      { onSuccess: () => autoEnviado() },
    );
  };

  const handleExpressResend = () => {
    if (!pickupId) return;
    rte.resendExpressPickup({ id: parseInt(pickupId) });
  };

  const handleGetById = () => {
    if (!pickupId) return;
    rte.getPickup({ id: parseInt(pickupId) });
  };

  const handleDatesByParams = () => {
    rte.getAvailableDatesByParams({
      senderZipCode: datesParams.senderZip,
      recipientZipCode: datesParams.recipientZip,
      weight: parseFloat(datesParams.weight) || 0,
    });
  };

  const handleRescheduleOrFinalize = () => {
    rte.pickupRescheduleOrFinalize({
      protocol: parseInt(rofForm.protocol),
      action: rofForm.action,
      newDate: rofForm.newDate
        ? new Date(rofForm.newDate).toISOString()
        : undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Coletas Avançadas RTE</h3>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="w-3 h-3 mr-1" />
          Nova Coleta RTE
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-4 w-full">
          <TabsTrigger value="create">
            <Plus className="w-3 h-3 mr-1" />
            Criar
          </TabsTrigger>
          <TabsTrigger value="automatic">
            <Zap className="w-3 h-3 mr-1" />
            Automática
          </TabsTrigger>
          <TabsTrigger value="manage">
            <RefreshCw className="w-3 h-3 mr-1" />
            Gerenciar
          </TabsTrigger>
          <TabsTrigger value="dates">
            <CalendarDays className="w-3 h-3 mr-1" />
            Datas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Crie uma coleta diretamente na RTE informando dados do remetente e
            destinatário.
          </p>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Abrir Formulário de Coleta
          </Button>
        </TabsContent>

        <TabsContent value="automatic" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Gere uma coleta automática a partir da chave NF-e.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="rte-coleta-avancada-cnpj-remetente">
                CNPJ Remetente *
              </Label>
              <Input
                id="rte-coleta-avancada-cnpj-remetente"
                value={autoForm.senderTaxId}
                onChange={(e) =>
                  setAutoForm((p) => ({ ...p, senderTaxId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-cnpj-destinatario">
                CNPJ Destinatário
              </Label>
              <Input
                id="rte-coleta-avancada-cnpj-destinatario"
                value={autoForm.recipientTaxId}
                onChange={(e) =>
                  setAutoForm((p) => ({ ...p, recipientTaxId: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-chave-nf-e">
                Chave NF-e *
              </Label>
              <Input
                id="rte-coleta-avancada-chave-nf-e"
                value={autoForm.invoiceKey}
                onChange={(e) =>
                  setAutoForm((p) => ({ ...p, invoiceKey: e.target.value }))
                }
              />
            </div>
          </div>
          <Button onClick={handleAutomatic}>
            <Zap className="w-4 h-4 mr-2" />
            Gerar Coleta Automática
          </Button>
        </TabsContent>

        <TabsContent value="manage" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rte-coleta-avancada-id-da-coleta">
                ID da Coleta
              </Label>
              <Input
                id="rte-coleta-avancada-id-da-coleta"
                value={pickupId}
                onChange={(e) => setPickupId(e.target.value)}
                type="number"
                placeholder="Ex: 12345"
              />
            </div>
            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={handleGetById}>
                <FileText className="w-4 h-4 mr-2" />
                Consultar por ID
              </Button>
              <Button variant="outline" onClick={handleExpressResend}>
                <Zap className="w-4 h-4 mr-2" />
                Reenviar Express
              </Button>
            </div>
          </div>

          <div className="border-t pt-4">
            <p className="text-sm font-medium mb-2">Reagendar ou Finalizar</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="rte-coleta-avancada-protocolo">
                  Protocolo *
                </Label>
                <Input
                  id="rte-coleta-avancada-protocolo"
                  value={rofForm.protocol}
                  onChange={(e) =>
                    setRofForm((p) => ({ ...p, protocol: e.target.value }))
                  }
                  type="number"
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-acao">Ação</Label>
                <select
                  id="rte-coleta-avancada-acao"
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={rofForm.action}
                  onChange={(e) =>
                    setRofForm((p) => ({ ...p, action: e.target.value }))
                  }
                >
                  <option value="reschedule">Reagendar</option>
                  <option value="finalize">Finalizar</option>
                </select>
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-nova-data">Nova Data</Label>
                <Input
                  id="rte-coleta-avancada-nova-data"
                  type="datetime-local"
                  value={rofForm.newDate}
                  onChange={(e) =>
                    setRofForm((p) => ({ ...p, newDate: e.target.value }))
                  }
                />
              </div>
            </div>
            <Button className="mt-2" onClick={handleRescheduleOrFinalize}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Executar
            </Button>
          </div>

          {rte.pickupResult && (
            <div className="p-3 border rounded-lg bg-card">
              <pre className="text-xs whitespace-pre-wrap">
                {JSON.stringify(
                  (rte.pickupResult as Record<string, unknown>)?.data,
                  null,
                  2,
                )}
              </pre>
            </div>
          )}
        </TabsContent>

        <TabsContent value="dates" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Consulte datas disponíveis para coleta por parâmetros de CEP e peso.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="rte-coleta-avancada-cep-remetente">
                CEP Remetente *
              </Label>
              <Input
                id="rte-coleta-avancada-cep-remetente"
                value={datesParams.senderZip}
                onChange={(e) =>
                  setDatesParams((p) => ({ ...p, senderZip: e.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-cep-destinatario">
                CEP Destinatário *
              </Label>
              <Input
                id="rte-coleta-avancada-cep-destinatario"
                value={datesParams.recipientZip}
                onChange={(e) =>
                  setDatesParams((p) => ({
                    ...p,
                    recipientZip: e.target.value,
                  }))
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-peso-kg">Peso (kg)</Label>
              <Input
                id="rte-coleta-avancada-peso-kg"
                value={datesParams.weight}
                onChange={(e) =>
                  setDatesParams((p) => ({ ...p, weight: e.target.value }))
                }
                type="number"
              />
            </div>
          </div>
          <Button onClick={handleDatesByParams}>
            <CalendarDays className="w-4 h-4 mr-2" />
            Consultar Datas
          </Button>
        </TabsContent>
      </Tabs>

      {/* Create Pickup Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg" {...guardColeta}>
          <DialogHeader>
            <DialogTitle>Nova Coleta RTE</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="rte-coleta-avancada-cnpj-remetente-2">
                  CNPJ Remetente *
                </Label>
                <Input
                  id="rte-coleta-avancada-cnpj-remetente-2"
                  value={pickupForm.senderTaxId}
                  onChange={(e) =>
                    setPickupForm((p) => ({
                      ...p,
                      senderTaxId: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-cnpj-destinatario-2">
                  CNPJ Destinatário *
                </Label>
                <Input
                  id="rte-coleta-avancada-cnpj-destinatario-2"
                  value={pickupForm.recipientTaxId}
                  onChange={(e) =>
                    setPickupForm((p) => ({
                      ...p,
                      recipientTaxId: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-data-da-coleta">
                Data da Coleta *
              </Label>
              <Input
                id="rte-coleta-avancada-data-da-coleta"
                type="datetime-local"
                value={pickupForm.pickupDate}
                onChange={(e) =>
                  setPickupForm((p) => ({ ...p, pickupDate: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label htmlFor="rte-coleta-avancada-rua">Rua *</Label>
                <Input
                  id="rte-coleta-avancada-rua"
                  value={pickupForm.street}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, street: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-numero">Número</Label>
                <Input
                  id="rte-coleta-avancada-numero"
                  value={pickupForm.number}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, number: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="rte-coleta-avancada-bairro">Bairro</Label>
                <Input
                  id="rte-coleta-avancada-bairro"
                  value={pickupForm.neighborhood}
                  onChange={(e) =>
                    setPickupForm((p) => ({
                      ...p,
                      neighborhood: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-cidade">Cidade *</Label>
                <Input
                  id="rte-coleta-avancada-cidade"
                  value={pickupForm.city}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, city: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-uf">UF *</Label>
                <Input
                  id="rte-coleta-avancada-uf"
                  value={pickupForm.state}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, state: e.target.value }))
                  }
                  maxLength={2}
                />
              </div>
            </div>
            <RTECepAutoFill
              label="CEP *"
              valorInicial={pickupForm.zipCode}
              onAddressFound={(endereco) =>
                setPickupForm((p) => ({
                  ...p,
                  zipCode: endereco.cep,
                  street: p.street || endereco.rua || "",
                  neighborhood: p.neighborhood || endereco.bairro || "",
                  city: p.city || endereco.cidade || "",
                  state: p.state || endereco.uf || "",
                }))
              }
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="rte-coleta-avancada-volumes">Volumes</Label>
                <Input
                  id="rte-coleta-avancada-volumes"
                  value={pickupForm.volumes}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, volumes: e.target.value }))
                  }
                  type="number"
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-peso-kg-2">Peso (kg)</Label>
                <Input
                  id="rte-coleta-avancada-peso-kg-2"
                  value={pickupForm.weight}
                  onChange={(e) =>
                    setPickupForm((p) => ({ ...p, weight: e.target.value }))
                  }
                  type="number"
                />
              </div>
              <div>
                <Label htmlFor="rte-coleta-avancada-valor-mercadoria">
                  Valor Mercadoria
                </Label>
                <Input
                  id="rte-coleta-avancada-valor-mercadoria"
                  value={pickupForm.merchandiseValue}
                  onChange={(e) =>
                    setPickupForm((p) => ({
                      ...p,
                      merchandiseValue: e.target.value,
                    }))
                  }
                  type="number"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rte-coleta-avancada-observacoes">
                Observações
              </Label>
              <Textarea
                id="rte-coleta-avancada-observacoes"
                value={pickupForm.observations}
                onChange={(e) =>
                  setPickupForm((p) => ({ ...p, observations: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancelar
            </Button>
            {errosColeta.length > 0 && (
              <ul
                className="text-xs text-destructive space-y-1"
                data-testid="erros-coleta"
              >
                {errosColeta.map((erro) => (
                  <li key={erro}>{erro}</li>
                ))}
              </ul>
            )}
            <Button onClick={handleCreate} disabled={rte.isCreatingPickup}>
              {rte.isCreatingPickup ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Criar Coleta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
