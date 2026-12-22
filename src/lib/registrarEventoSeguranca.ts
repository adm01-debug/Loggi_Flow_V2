import { supabase } from "@/integrations/supabase/client";
import { invokeEdge } from "@/lib/edgeClient";

/**
 * Caminho único do front para registrar evento de segurança.
 *
 * Por que existe: a edge `log-security-event` é quem dispara o alerta — e-mail
 * (Resend), Slack e WhatsApp interno — quando a severidade é `critical`
 * (`supabase/functions/log-security-event/index.ts`), e é ela quem enriquece o
 * registro com o IP real lido de `x-forwarded-for`. Quem escreve direto na
 * tabela `security_events` grava a linha e não aciona nada: o alerta não sai e
 * o IP fica nulo. Era o caso de cinco pontos do front (MFA, passkeys e o
 * circuit breaker), e é o que a etapa 146 do plano de contratos mandou acabar.
 *
 * Não lança: registrar evento é acessório ao que o usuário pediu, então falha
 * aqui não pode derrubar a ação dele. Quem precisa saber do resultado lê o
 * retorno.
 */
export interface EventoSeguranca {
  event_type: string;
  description: string;
  /** `critical` é o único nível que alerta. A edge rebaixa para `warning` quando
   *  o chamador não é admin nem chamada interna, para o alerta não virar ruído. */
  severity?: "info" | "warning" | "critical";
  metadata?: Record<string, unknown>;
  /** Só serve ao plano B de escrita direta: no caminho normal a edge sobrescreve
   *  o autor com o `sub` do token, justamente para ninguém registrar em nome de
   *  outro (`log-security-event/index.ts:65-68`). */
  user_id?: string | null;
}

export interface ResultadoEventoSeguranca {
  ok: boolean;
  /** `edge` = passou pelo caminho que alerta e enriquece IP. `banco` = plano B,
   *  linha gravada sem alerta. `nenhum` = nem isso deu certo. */
  via: "edge" | "banco" | "nenhum";
  erro?: string;
}

function mensagem(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

export async function registrarEventoSeguranca(
  evento: EventoSeguranca,
): Promise<ResultadoEventoSeguranca> {
  const corpo = {
    event_type: evento.event_type,
    description: evento.description,
    severity: evento.severity ?? "info",
    metadata: evento.metadata ?? {},
    user_agent:
      typeof navigator === "undefined" ? undefined : navigator.userAgent,
  };

  try {
    await invokeEdge("log-security-event", corpo);
    return { ok: true, via: "edge" };
  } catch (erroEdge) {
    // Plano B: a edge pode estar fora do ar ou sem segredo configurado. Grava
    // a linha para o evento não sumir, sabendo que assim não há alerta.
    try {
      const { error: erroBanco } = await supabase
        .from("security_events")
        .insert([
          {
            user_id: evento.user_id ?? undefined,
            event_type: corpo.event_type,
            description: corpo.description,
            severity: corpo.severity,
            metadata: corpo.metadata as unknown as Record<string, never>,
            ip_address: null,
            user_agent: corpo.user_agent ?? null,
          },
        ]);
      if (erroBanco) {
        return { ok: false, via: "nenhum", erro: erroBanco.message };
      }
      return { ok: true, via: "banco", erro: mensagem(erroEdge) };
    } catch (erro) {
      return { ok: false, via: "nenhum", erro: mensagem(erro) };
    }
  }
}
