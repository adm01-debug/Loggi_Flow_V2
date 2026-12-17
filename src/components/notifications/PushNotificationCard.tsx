import { useState } from "react";
import { Bell, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePushNotifications } from "@/hooks/notifications/usePushNotifications";

export function PushNotificationCard() {
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    subscribe,
    unsubscribe,
    sendPushNotification,
  } = usePushNotifications();
  const [enviandoTeste, setEnviandoTeste] = useState(false);

  if (!isSupported) return null;

  const handleToggle = () => {
    if (isSubscribed) {
      void unsubscribe();
    } else {
      void subscribe();
    }
  };

  // Ficha 05-06: `sendPushNotification` existia desde sempre e nenhuma tela chamava a função, então o
  // caminho ponta a ponta (inscrição no navegador → push-send → VAPID) nunca era exercitado. O botão
  // envia para o próprio usuário logado (push-send aceita usuário autenticado mirando a si mesmo) e é a
  // prova mínima sem escolher o gatilho de negócio, que continua decisão do dono.
  const handleEnviarTeste = async () => {
    setEnviandoTeste(true);
    try {
      const entregue = await sendPushNotification({
        title: "Notificação de teste",
        body: "Se este aviso chegou, o push deste navegador está funcionando de ponta a ponta.",
        url: "/notificacoes",
      });
      if (entregue) {
        toast.success("Notificação de teste enviada para este navegador");
      } else {
        toast.error("Nenhuma inscrição recebeu a notificação", {
          description:
            "Confira se as chaves VAPID estão no runtime do push-send e se a inscrição deste navegador continua válida.",
        });
      }
    } finally {
      setEnviandoTeste(false);
    }
  };

  let statusLabel = "Desativadas";
  if (isSubscribed) statusLabel = "Ativas";
  else if (permission === "denied") statusLabel = "Bloqueadas pelo navegador";

  const disabled = isLoading || permission === "denied";

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
      <div className="flex items-center gap-2 text-sm">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            isSubscribed ? "bg-emerald-500" : "bg-muted-foreground/40",
          )}
        />
        <span className="text-muted-foreground">
          Notificações do navegador:{" "}
          <span className="font-medium text-foreground">{statusLabel}</span>
        </span>
      </div>
      <Button
        variant={isSubscribed ? "outline" : "default"}
        size="sm"
        onClick={handleToggle}
        disabled={disabled}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin mr-2" />
        ) : (
          <Bell className="w-4 h-4 mr-2" />
        )}
        {isSubscribed ? "Desativar" : "Ativar notificações"}
      </Button>
      {isSubscribed ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleEnviarTeste()}
          disabled={isLoading || enviandoTeste}
        >
          {enviandoTeste ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Send className="w-4 h-4 mr-2" />
          )}
          Enviar teste
        </Button>
      ) : null}
    </div>
  );
}
