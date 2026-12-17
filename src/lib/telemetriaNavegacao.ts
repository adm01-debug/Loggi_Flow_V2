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
  | { tipo: "menu"; rota: string; rotulo: string }
  | {
      tipo: "acao";
      elemento: string;
      texto: string;
      repetiu: boolean;
      rota: string;
    }
  | { tipo: "formulario"; fluxo: string; campo: string };

const MAX_TEXTO = 60;

function textoDoElemento(alvo: Element): string {
  const cru =
    alvo.getAttribute("aria-label") ??
    alvo.getAttribute("title") ??
    alvo.textContent ??
    "";
  let linha = "";
  for (const caractere of cru) {
    linha += caractere === "\n" || caractere === "\r" || caractere === "\t"
      ? " "
      : caractere;
  }
  return linha.split(" ").filter((parte) => parte.length > 0).join(" ").slice(0, MAX_TEXTO);
}

/**
 * Etapa 195: cliques e erros de formulario. Serve os indicadores de "tempo ate
 * a primeira acao", "repeticao de clique no mesmo elemento" e "erro por campo".
 * `alvo` e o elemento clicado; a repeticao e decidida por quem chama.
 */
export function registrarAcao(
  alvo: Element,
  repetiu: boolean,
  rota: string,
  userId?: string,
): Promise<void> {
  const sufixo = alvo.id ? "#" + alvo.id : "";
  const elemento = alvo.tagName.toLowerCase() + sufixo;
  return registrarEventoNavegacao(
    { tipo: "acao", elemento, texto: textoDoElemento(alvo), repetiu, rota },
    userId,
  );
}

export function registrarErroCampo(
  fluxo: string,
  campo: string,
  userId?: string,
): Promise<void> {
  return registrarEventoNavegacao({ tipo: "formulario", fluxo, campo }, userId);
}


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
