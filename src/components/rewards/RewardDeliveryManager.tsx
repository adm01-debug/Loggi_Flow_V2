import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CheckCircle2, Coins, Gift, Loader2, PackageCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsListSegmentada, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  useRewardDeliveries,
  type RewardDelivery,
} from "@/hooks/gamification/useRewardDeliveries";

const fmt = (iso: string) =>
  format(new Date(iso), "dd/MM/yy HH:mm", { locale: ptBR });

/** Fila de entrega dos prêmios resgatados na loja. Só admin (a RLS exige has_role admin). */
export function RewardDeliveryManager() {
  const { isAdmin } = useAuth();
  const { pendentes, entregues, isLoading, isError, error, marcarEntregue } =
    useRewardDeliveries(isAdmin);
  const [visao, setVisao] = useState<"pendentes" | "entregues">("pendentes");
  const [alvo, setAlvo] = useState<RewardDelivery | null>(null);
  const [observacao, setObservacao] = useState("");

  if (!isAdmin) {
    return (
      <p className="py-8 text-center text-muted-foreground">
        Apenas administradores gerenciam a entrega de prêmios.
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="py-8 text-center text-destructive">
        Erro ao carregar as entregas: {error?.message}
      </p>
    );
  }

  const lista = visao === "pendentes" ? pendentes : entregues;

  const fechar = () => {
    setAlvo(null);
    setObservacao("");
  };

  const confirmar = () => {
    if (!alvo) return;
    marcarEntregue.mutate({ id: alvo.id, observacao }, { onSuccess: fechar });
  };

  return (
    <div className="space-y-4">
      <Tabs
        value={visao}
        onValueChange={(v) => setVisao(v as "pendentes" | "entregues")}
      >
        <TabsListSegmentada>
          <TabsTrigger value="pendentes">
            Pendentes ({pendentes.length})
          </TabsTrigger>
          <TabsTrigger value="entregues">
            Entregues ({entregues.length})
          </TabsTrigger>
        </TabsListSegmentada>
      </Tabs>

      {lista.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <PackageCheck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>
            {visao === "pendentes"
              ? "Nenhum prêmio aguardando entrega"
              : "Nenhum prêmio entregue ainda"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {lista.map((c) => (
            <Card key={c.id} className="overflow-hidden">
              <CardContent className="flex items-center gap-3 py-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Gift className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {c.reward_item?.name ?? "Item"} — {c.comprador}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Resgatado em {fmt(c.created_at)}
                    {c.redeemed_at && ` • Entregue em ${fmt(c.redeemed_at)}`}
                    {c.entregador && ` por ${c.entregador}`}
                  </p>
                  {c.delivery_note && (
                    <p className="text-xs mt-1">Obs.: {c.delivery_note}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 text-coins shrink-0">
                  <Coins className="w-4 h-4" />
                  <span className="font-bold">{c.coins_spent}</span>
                </div>
                {visao === "pendentes" ? (
                  <Button size="sm" onClick={() => setAlvo(c)}>
                    Marcar como entregue
                  </Button>
                ) : (
                  <Badge className="bg-success/10 text-success border-success/20">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Entregue
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!alvo} onOpenChange={(aberto) => !aberto && fechar()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar entrega</DialogTitle>
            <DialogDescription>
              {alvo?.reward_item?.name ?? "Prêmio"} para {alvo?.comprador}.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Observação (opcional): quem recebeu, local, código..."
            maxLength={500}
            aria-label="Observação da entrega"
          />
          <DialogFooter>
            <Button variant="outline" onClick={fechar}>
              Cancelar
            </Button>
            <Button onClick={confirmar} disabled={marcarEntregue.isPending}>
              {marcarEntregue.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Confirmar entrega
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
