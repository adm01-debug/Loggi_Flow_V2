import { useState, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Trash2, Webhook } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/ui/use-toast";
import { assertGravou } from "@/lib/conflitoVersao";

/**
 * Ficha docs/pendencias/09-02-tabelas-sem-ref.md: `freight_webhooks` só tinha
 * escrita — nenhuma tela cadastrava nem listava os endpoints que a
 * transportadora pode chamar. Esta aba é o cadastro.
 *
 * `secret_key` nunca é lida de volta: a RLS protege a tabela, mas a tela não
 * precisa nem trafegar o segredo de um endpoint já existente.
 */

const EVENTOS = [
  { value: "entrega.status_alterado", label: "Status da entrega alterado" },
  { value: "entrega.criada", label: "Entrega criada" },
  { value: "cotacao.solicitada", label: "Cotação solicitada" },
];

interface WebhookRow {
  id: string;
  endpoint_url: string;
  event_type: string;
  is_active: boolean | null;
  last_called_at: string | null;
}

function listaWebhooks(webhooks: WebhookRow[]) {
  if (webhooks.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum webhook cadastrado para esta transportadora.
      </p>
    );
  }
  return null;
}

/** Aba "Webhooks" do formulário de transportadora. */
export function FreightWebhooksTab({
  transportadoraId,
}: {
  transportadoraId?: string;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [endpointUrl, setEndpointUrl] = useState("");
  const [evento, setEvento] = useState(EVENTOS[0].value);
  const [segredo, setSegredo] = useState("");

  const {
    data: webhooks = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["freight-webhooks", transportadoraId],
    enabled: Boolean(transportadoraId),
    queryFn: async (): Promise<WebhookRow[]> => {
      const { data, error } = await supabase
        // E106: a tabela `freight_webhooks` guarda o `secret_key` que assina o
        // disparo e passou a exigir alcada financeira ate para ler. O operador
        // comum ve a lista pela view, que nao carrega a coluna do segredo.
        .from("freight_webhooks_sem_segredo")
        .select("id, endpoint_url, event_type, is_active, last_called_at")
        .eq("transportadora_id", transportadoraId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as WebhookRow[];
    },
  });

  const salvar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("freight_webhooks").insert({
        transportadora_id: transportadoraId!,
        endpoint_url: endpointUrl.trim(),
        event_type: evento,
        // Sem segredo o endpoint recebe o evento sem assinatura; com segredo, o
        // despacho manda `x-loggi-signature: sha256=<hmac>` do corpo.
        secret_key: segredo.trim() || null,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Webhook cadastrado" });
      setEndpointUrl("");
      setSegredo("");
      setEvento(EVENTOS[0].value);
      queryClient.invalidateQueries({
        queryKey: ["freight-webhooks", transportadoraId],
      });
    },
    onError: (e: Error) =>
      toast({
        title: "Erro ao cadastrar webhook",
        description: e.message,
        variant: "destructive",
      }),
  });

  const alternar = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error, count } = await supabase
        .from("freight_webhooks")
        .update(
          { is_active: ativo, updated_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Alterar o webhook");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["freight-webhooks", transportadoraId],
      }),
    onError: (e: Error) =>
      toast({
        title: "Erro ao alterar webhook",
        description: e.message,
        variant: "destructive",
      }),
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("freight_webhooks")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover o webhook");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["freight-webhooks", transportadoraId],
      }),
    onError: (e: Error) =>
      toast({
        title: "Erro ao remover webhook",
        description: e.message,
        variant: "destructive",
      }),
  });

  if (!transportadoraId) {
    return (
      <p className="text-sm text-muted-foreground">
        Salve a transportadora primeiro para cadastrar webhooks.
      </p>
    );
  }

  let corpo: ReactNode;
  if (isLoading) {
    corpo = <Loader2 className="w-5 h-5 animate-spin" />;
  } else if (isError) {
    corpo = (
      <p className="text-sm text-destructive">Falha ao carregar os webhooks.</p>
    );
  } else if (webhooks.length === 0) {
    corpo = listaWebhooks(webhooks);
  } else {
    corpo = (
      <div className="space-y-2">
        {webhooks.map((w) => (
          <div
            key={w.id}
            className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border/50 bg-muted/20"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{w.endpoint_url}</p>
              <p className="text-xs text-muted-foreground">
                {w.event_type} ·{" "}
                {w.last_called_at
                  ? `último disparo ${new Date(w.last_called_at).toLocaleString("pt-BR")}`
                  : "nunca disparado"}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Switch
                checked={w.is_active ?? false}
                onCheckedChange={(ativo) =>
                  alternar.mutate({ id: w.id, ativo })
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remover webhook"
                onClick={() => remover.mutate(w.id)}
                disabled={remover.isPending}
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 text-xs text-muted-foreground">
        <Webhook className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          Endpoint que recebe os eventos desta transportadora. A URL precisa ser
          HTTPS pública. Quando há segredo, o corpo é assinado e o header{" "}
          <code className="text-xs">x-loggi-signature</code> traz{" "}
          <code className="text-xs">
            sha256=&lt;hmac-sha256 do corpo&gt;
          </code>
          . O evento também vem no header{" "}
          <code className="text-xs">x-loggi-event</code>.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_160px_1fr_auto] items-end">
        <div className="grid gap-2">
          <Label htmlFor="freight-webhooks-url-do-endpoint">URL do endpoint</Label>
          <Input id="freight-webhooks-url-do-endpoint"
            placeholder="https://transportadora.com/webhooks/loggi"
            value={endpointUrl}
            onChange={(e) => setEndpointUrl(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="freight-webhooks-evento">Evento</Label>
          <Select value={evento} onValueChange={setEvento}>
            <SelectTrigger id="freight-webhooks-evento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENTOS.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="freight-webhooks-segredo-opcional">Segredo (opcional)</Label>
          <Input id="freight-webhooks-segredo-opcional"
            type="password"
            placeholder="usado para assinar o corpo"
            value={segredo}
            onChange={(e) => setSegredo(e.target.value)}
          />
        </div>
        <Button
          type="button"
          onClick={() => salvar.mutate()}
          disabled={
            salvar.isPending || !endpointUrl.trim().startsWith("https://")
          }
        >
          {salvar.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          Adicionar
        </Button>
      </div>

      {corpo}
    </div>
  );
}
