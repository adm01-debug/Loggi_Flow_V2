import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Webhook,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { useClientWebhooks } from "@/hooks/integrations/useClientWebhooks";

const AVAILABLE_EVENTS = [
  { value: "shipment.created", label: "Envio criado" },
  { value: "shipment.paid", label: "Envio pago" },
  { value: "shipment.generated", label: "Etiqueta gerada" },
  { value: "shipment.tracking", label: "Atualização rastreio" },
  { value: "shipment.delivered", label: "Entregue" },
  { value: "shipment.canceled", label: "Cancelado" },
];

export function MEWebhookPanel() {
  // Antes o painel gravava em localStorage: o webhook "configurado" nunca
  // chegava ao servidor e nada era entregue. Agora usa client_webhooks.
  const {
    webhooks,
    isLoading,
    isErrorWebhooks,
    erroWebhooks,
    refetchWebhooks,
    createWebhook,
    toggleWebhook,
    deleteWebhook,
  } = useClientWebhooks();
  const [newUrl, setNewUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleAdd = () => {
    if (!newUrl.trim()) {
      toast.error("URL é obrigatória");
      return;
    }
    if (selectedEvents.length === 0) {
      toast.error("Selecione pelo menos um evento");
      return;
    }
    try {
      new URL(newUrl);
    } catch {
      toast.error("URL inválida");
      return;
    }

    createWebhook.mutate(
      { url: newUrl.trim(), description: "", events: selectedEvents },
      {
        onSuccess: () => {
          setNewUrl("");
          setSelectedEvents([]);
          setShowAdd(false);
        },
      },
    );
  };

  const handleToggle = (id: string) => {
    const alvo = webhooks.find((w) => w.id === id);
    if (!alvo) return;
    toggleWebhook.mutate({ id, active: !alvo.active });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    const id = deleteId;
    deleteWebhook.mutate(id, { onSettled: () => setDeleteId(null) });
  };

  const toggleEvent = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  };

  type ConteudoLista = "carregando" | "erro" | "vazio" | "lista";
  let conteudoLista: ConteudoLista = "lista";
  if (isLoading) conteudoLista = "carregando";
  else if (isErrorWebhooks) conteudoLista = "erro";
  else if (webhooks.length === 0 && !showAdd) conteudoLista = "vazio";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Webhook className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-lg">Webhooks</h3>
          <Badge variant="outline" className="text-xs">
            {webhooks.length} configurados
          </Badge>
        </div>
        <Button
          size="sm"
          onClick={() => setShowAdd(!showAdd)}
          variant={showAdd ? "secondary" : "default"}
        >
          <Plus className="w-4 h-4 mr-1" />
          {showAdd ? "Cancelar" : "Novo Webhook"}
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="m-e-webhook-panel-url-do-webhook">
                URL do Webhook
              </Label>
              <Input
                id="m-e-webhook-panel-url-do-webhook"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://seu-servidor.com/webhook"
                type="url"
              />
            </div>
            <div className="space-y-2">
              <span
                id="m-e-webhook-panel-eventos"
                className="text-sm font-medium leading-none"
              >
                Eventos
              </span>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-labelledby="m-e-webhook-panel-eventos"
              >
                {AVAILABLE_EVENTS.map((event) => (
                  <Badge
                    key={event.value}
                    variant={
                      selectedEvents.includes(event.value)
                        ? "default"
                        : "outline"
                    }
                    className="cursor-pointer transition-all"
                    onClick={() => toggleEvent(event.value)}
                  >
                    {event.label}
                  </Badge>
                ))}
              </div>
            </div>
            <Button
              onClick={handleAdd}
              className="w-full"
              disabled={createWebhook.isPending}
            >
              {createWebhook.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Adicionar Webhook
            </Button>
          </CardContent>
        </Card>
      )}

      {conteudoLista === "carregando" && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando webhooks…
        </p>
      )}

      {conteudoLista === "erro" && (
        <ErrorState
          error={erroWebhooks}
          title="Não foi possível carregar os webhooks"
          size="sm"
          onRetry={() => refetchWebhooks()}
          retryLabel="Tentar de novo"
        />
      )}

      {conteudoLista === "vazio" && (
        <EmptyState
          title="Nenhum webhook configurado"
          description="Configure webhooks para receber notificações automáticas sobre eventos de envio."
          icon={Webhook}
        />
      )}

      {conteudoLista === "lista" && (
        <div className="space-y-2">
          {webhooks.map((webhook) => (
            <Card key={webhook.id} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2">
                      {webhook.active ? (
                        <CheckCircle className="w-4 h-4 text-success shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <code className="text-sm font-mono truncate block">
                        {webhook.url}
                      </code>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {webhook.events.map((event) => (
                        <Badge
                          key={event}
                          variant="secondary"
                          className="text-xs"
                        >
                          {AVAILABLE_EVENTS.find((e) => e.value === event)
                            ?.label || event}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Criado em{" "}
                      {new Date(webhook.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch
                      checked={webhook.active}
                      onCheckedChange={() => handleToggle(webhook.id)}
                    />
                    <Button
                      aria-label="Excluir webhook"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setDeleteId(webhook.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Remover Webhook"
        description="Tem certeza que deseja remover este webhook? Esta ação não pode ser desfeita."
      />
    </div>
  );
}
