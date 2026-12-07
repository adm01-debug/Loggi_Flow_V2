import { enviarTelemetria } from "./telemetria";

/** Por onde o Voltar foi acionado (etapa 194). */
export type OrigemVoltar =
  | "cabecalho"
  | "pagina"
  | "barra"
  | "gesto"
  | "atalho";

/**
 * Etapa 194: eventos de navegacao. Antes so existia `page_view` em
 * `security_events`, que nao contava uso do Voltar, busca nem item de menu.
 * Tudo entra em `telemetry_logs`, categoria `navegacao`.
 */
export type EventoNavegacao =
  | { tipo: "tela"; rota: string; rotulo: string }
  | { tipo: "voltar"; rota: string; destino: string; origem: OrigemVoltar }
  | { tipo: "busca"; termo: string; resultados: number; escolhido?: string }
  | { tipo: "menu"; rota: string; rotulo: string };

export const CATEGORIA_NAVEGACAO = "navegacao";

export function registrarEventoNavegacao(
  evento: EventoNavegacao,
  userId?: string,
): Promise<void> {
  return enviarTelemetria(
    {
      severity: "info",
      category: CATEGORIA_NAVEGACAO,
      message: evento.tipo,
      metadata: { ...evento },
    },
    userId,
  );
}
