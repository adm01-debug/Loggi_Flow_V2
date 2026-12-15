import { supabase } from "@/integrations/supabase/client";

/**
 * Dispara o alerta de SLA como push do navegador.
 *
 * O `new Notification(...)` de `useSLANotifications` so aparece com a aba
 * aberta. Fechado o navegador — que e o caso normal de quem esta na rua — o
 * atraso de uma entrega nao avisava ninguem, mesmo com `push_subscriptions`
 * gravado e a edge `push-send` implantada (ficha O-01: "push dispara, mas nunca
 * chega"). Esta funcao entra no mesmo laco de polling e manda o alerta pelo
 * `push-send`, que assina com a chave VAPID que este navegador usou para se
 * inscrever.
 *
 * Regras:
 * - vai para o proprio usuario (`userId` ausente = "so para mim"): o `push-send`
 *   recusa usuario mandando para outro;
 * - falha aqui nunca derruba o alerta da tela: devolve `false` e segue;
 * - `action: "public-key"` sem VAPID devolve 503 — tratado como "push
 *   indisponivel", nao como erro.
 */
export async function enviarAlertaSLAPush(params: {
  title: string;
  message: string;
  tag: string;
}): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke("push-send", {
      body: {
        title: params.title,
        body: params.message,
        url: "/sla-dashboard",
        data: { tag: params.tag, origem: "sla" },
      },
    });
    if (error) {
      console.warn("[sla-push] push-send recusou:", error.message);
      return false;
    }
    return typeof data?.sent === "number" && data.sent > 0;
  } catch (erro) {
    console.warn("[sla-push] falha inesperada:", erro);
    return false;
  }
}
