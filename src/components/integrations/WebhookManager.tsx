import { useState } from 'react';
import { useClientWebhooks } from "@/hooks/integrations/useClientWebhooks";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ResponsiveTable } from '@/components/common/ResponsiveTable';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, Plus, Trash2, Webhook, Activity, CheckCircle, XCircle, Copy, AlertTriangle, RefreshCw } from 'lucide-react';
import { useConfirm } from '@/components/common/ConfirmProvider';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { AVAILABLE_EVENTS } from './webhookEvents';
import { ErrorState } from '@/components/common/ErrorState';

export function WebhookManager() {
  const { confirmDelete } = useConfirm();
  const {
    webhooks, deliveries, isLoading,
    isErrorWebhooks, erroWebhooks, refetchWebhooks,
    isErrorDeliveries, erroDeliveries,
    inboundFailures, isLoadingInboundFailures, isErrorInboundFailures,
    createWebhook, toggleWebhook, deleteWebhook, redeliverDelivery,
  } = useClientWebhooks();

  const [showCreate, setShowCreate] = useState(false);
  const [formUrl, setFormUrl] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formEvents, setFormEvents] = useState<string[]>([]);

  const handleCreate = () => {
    if (!formUrl) { toast.error('URL é obrigatória'); return; }
    if (formEvents.length === 0) { toast.error('Selecione ao menos um evento'); return; }
    createWebhook.mutate({ url: formUrl, description: formDesc, events: formEvents }, {
      onSuccess: () => {
        setShowCreate(false);
        setFormUrl('');
        setFormDesc('');
        setFormEvents([]);
      },
    });
  };

  const toggleEvent = (event: string) => {
    setFormEvents(prev =>
      prev.includes(event) ? prev.filter(e => e !== event) : [...prev, event]
    );
  };

  const renderInboundFailures = () => {
    if (isLoadingInboundFailures) {
      return <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
    }
    if (isErrorInboundFailures) {
      return (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Não foi possível carregar as falhas</AlertTitle>
          <AlertDescription>
            Recarregue a página. Se persistir, confira a policy de leitura de webhook_inbound_failures (somente admin).
          </AlertDescription>
        </Alert>
      );
    }
    if (inboundFailures.length === 0) {
      return <p className="text-center text-muted-foreground py-4">Nenhuma falha registrada</p>;
    }
    return (
      <ResponsiveTable
        ariaLabel="Falhas de webhook de entrada"
        data={inboundFailures}
        keyExtractor={(f) => f.id}
        columns={[
          {
            key: "receptor",
            header: "Receptor",
            render: (f) => (
              <Badge variant="outline" className="text-xs">
                {f.receiver}
              </Badge>
            ),
          },
          {
            key: "provedor",
            header: "Provedor",
            priority: 2,
            className: "text-xs",
            render: (f) => f.provider ?? "-",
          },
          {
            key: "status",
            header: "Status",
            render: (f) => <Badge variant="outline">{f.response_status}</Badge>,
          },
          {
            key: "mensagem",
            header: "Mensagem",
            priority: 2,
            className: "text-xs text-destructive max-w-[280px] truncate",
            render: (f) => f.error_message,
          },
          {
            key: "data",
            header: "Data",
            priority: 3,
            className: "text-xs text-muted-foreground",
            render: (f) => format(new Date(f.created_at), "dd/MM HH:mm:ss", { locale: ptBR }),
          },
        ]}
      />
    );
  };

  if (isLoading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="webhooks">
        <TabsList>
          <TabsTrigger value="webhooks"><Webhook className="w-4 h-4 mr-1" />Webhooks</TabsTrigger>
          <TabsTrigger value="deliveries"><Activity className="w-4 h-4 mr-1" />Entregas de Log</TabsTrigger>
          <TabsTrigger value="inbound"><AlertTriangle className="w-4 h-4 mr-1" />Falhas de Entrada</TabsTrigger>
        </TabsList>

        <TabsContent value="webhooks" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">{webhooks.length} webhook(s) configurado(s)</p>
            <Button onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-1" />Novo Webhook</Button>
          </div>

          {/* Etapa 128: leitura que falhou nao pode virar "Nenhum webhook configurado". */}
          {isErrorWebhooks && (
            <ErrorState
              error={erroWebhooks}
              title="Não foi possível carregar os webhooks"
              onRetry={() => void refetchWebhooks()}
            />
          )}
          {!isErrorWebhooks && webhooks.length === 0 && (
            <Card><CardContent className="py-8 text-center text-muted-foreground">
              <Webhook className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nenhum webhook configurado</p>
            </CardContent></Card>
          )}
          {!isErrorWebhooks && webhooks.length > 0 && (
            <div className="space-y-3">
              {webhooks.map(wh => (
                <Card key={wh.id}>
                  <CardContent className="py-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <Webhook className="w-4 h-4 text-primary shrink-0" />
                        <code className="text-sm truncate">{wh.url}</code>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Switch
                          checked={wh.active}
                          disabled={toggleWebhook.isPending}
                          onCheckedChange={(active) => toggleWebhook.mutate({ id: wh.id, active })}
                        />
                        <Button variant="ghost" size="icon" className="text-destructive" disabled={deleteWebhook.isPending} onClick={() => confirmDelete(wh.url, () => deleteWebhook.mutate(wh.id))} aria-label="Excluir webhook">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    {wh.description && <p className="text-sm text-muted-foreground">{wh.description}</p>}
                    <div className="flex flex-wrap gap-1">
                      {wh.events.map(ev => <Badge key={ev} variant="outline" className="text-xs">{ev}</Badge>)}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Secret:</span>
                      <code className="text-xs bg-muted px-1 py-0.5 rounded">{wh.secret.slice(0, 12)}...</code>
                      <Button variant="ghost" size="icon" aria-label="Copiar secret do webhook" onClick={() => { navigator.clipboard.writeText(wh.secret); toast.success('Secret copiado!'); }}>
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="deliveries" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Log de Entregas de Webhook</CardTitle>
              <CardDescription>Últimas 100 tentativas de entrega</CardDescription>
            </CardHeader>
            <CardContent>
              {isErrorDeliveries && (
                <ErrorState
                  error={erroDeliveries}
                  title="Não foi possível carregar as entregas"
                  onRetry={() => void refetchWebhooks()}
                  size="sm"
                />
              )}
              {!isErrorDeliveries && deliveries.length === 0 && (
                <p className="text-center text-muted-foreground py-4">Nenhuma entrega registrada</p>
              )}
              {!isErrorDeliveries && deliveries.length > 0 && (
                <ResponsiveTable
                  ariaLabel="Entregas de webhook"
                  data={deliveries}
                  keyExtractor={(d) => d.id}
                  columns={[
                    {
                      key: "evento",
                      header: "Evento",
                      render: (d) => (
                        <Badge variant="outline" className="text-xs">
                          {d.event_type}
                        </Badge>
                      ),
                    },
                    {
                      key: "status",
                      header: "Status",
                      mobileLabel: "Resultado",
                      render: (d) =>
                        d.success ? (
                          <CheckCircle className="w-4 h-4 text-success" />
                        ) : (
                          <XCircle className="w-4 h-4 text-destructive" />
                        ),
                    },
                    {
                      key: "resposta",
                      header: "Resposta",
                      priority: 2,
                      className: "text-sm",
                      render: (d) => (
                        <>
                          {d.response_status ? (
                            <Badge variant="outline">{d.response_status}</Badge>
                          ) : (
                            "-"
                          )}
                          {d.error_message && (
                            <span className="text-xs text-destructive ml-1">{d.error_message}</span>
                          )}
                        </>
                      ),
                    },
                    {
                      key: "data",
                      header: "Data",
                      priority: 3,
                      className: "text-xs text-muted-foreground",
                      render: (d) => format(new Date(d.created_at), "dd/MM HH:mm:ss", { locale: ptBR }),
                    },
                    {
                      key: "acoes",
                      header: "Ações",
                      mobileLabel: "Ações",
                      render: (d) => (
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Reenviar webhook ${d.event_type}`}
                          disabled={redeliverDelivery.isPending}
                          onClick={() => redeliverDelivery.mutate(d.id)}
                        >
                          <RefreshCw className="w-3 h-3 mr-1" />
                          Reenviar
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="inbound" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Falhas de Webhook de Entrada</CardTitle>
              <CardDescription>
                Webhooks recebidos das transportadoras que falharam. As 50 falhas mais recentes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderInboundFailures()}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Webhook</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label htmlFor="webhook-manager-url">URL *</Label><Input id="webhook-manager-url" value={formUrl} onChange={e => setFormUrl(e.target.value)} placeholder="https://..." /></div>
            <div><Label htmlFor="webhook-manager-descricao">Descrição</Label><Input id="webhook-manager-descricao" value={formDesc} onChange={e => setFormDesc(e.target.value)} placeholder="Descrição do webhook" /></div>
            <div>
              <span id="webhook-manager-eventos" className="mb-2 block text-sm font-medium leading-none">Eventos *</span>
              <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="webhook-manager-eventos">
                {AVAILABLE_EVENTS.map(ev => (
                  <div key={ev.value} className="flex items-center gap-2">
                    <Checkbox checked={formEvents.includes(ev.value)} onCheckedChange={() => toggleEvent(ev.value)} id={ev.value} />
                    <Label htmlFor={ev.value} className="text-sm cursor-pointer">{ev.label}</Label>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="sticky bottom-0">
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={createWebhook.isPending}>
              {createWebhook.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Criar Webhook
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
