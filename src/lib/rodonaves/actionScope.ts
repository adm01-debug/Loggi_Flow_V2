/**
 * Escopo e despacho das ações da Rodonaves (R13).
 *
 * `capabilities.ts` diz qual rota está liberada; aqui fica a decisão de UI:
 * qual ação altera dados (escrita), qual botão pode sair hoje, qual motivo
 * mostrar no botão desabilitado e como aplicar liberações descobertas em
 * produção sem esperar deploy.
 */
import {
  CAPABILITY_STATUS_LABELS,
  capabilityReason,
  getCapability,
  type RTECapability,
  type RTECapabilityStatus,
  type RTEEscopoTipo,
} from "./capabilities";

/** `true` quando a ação altera dados na RTE (POST/PUT/DELETE). */
export function isWriteAction(action: string): boolean {
  return getCapability(action)?.escopo === "escrita";
}

/** Natureza da ação; ações não mapeadas contam como leitura (fail-open). */
export function actionScope(action: string): RTEEscopoTipo {
  return getCapability(action)?.escopo ?? "leitura";
}

/**
 * `true` quando a ação pode ser disparada pelo front.
 *
 * Diferente de `isActionAvailable` (rota nativa liberada), aqui a rota
 * bloqueada que possui `fallback` conta como despachável: o gateway troca a
 * chamada pela alternativa e devolve o payload marcado. Só a ação bloqueada
 * sem alternativa conhecida fica impedida de sair.
 */
export function canDispatch(action: string): boolean {
  const capability = getCapability(action);
  if (!capability) return true;
  if (capability.status === "bloqueado") return Boolean(capability.fallback);
  // `instavel` (defeito conhecido na RTE) e `offline` (gateway morto) ficam
  // impedidos: o botão mostra o motivo em vez de falhar em runtime.
  return capability.status === "liberado" || capability.status === "nao_testado";
}

/** Motivo exibido no botão desabilitado; `null` quando a ação pode sair. */
export function dispatchBlockReason(action: string): string | null {
  if (canDispatch(action)) return null;
  return capabilityReason(action);
}

/**
 * Aviso para ação que sai mas nunca foi validada em produção (`nao_testado`).
 * Não desabilita o botão; `instavel` já aparece no motivo do bloqueio.
 */
export function capabilityWarning(action: string): string | null {
  const capability = getCapability(action);
  if (!capability) return null;
  if (capability.status === "nao_testado") {
    return capability.note ?? CAPABILITY_STATUS_LABELS[capability.status];
  }
  return null;
}

/** Liberação descoberta em produção (etapa 112) a aplicar sobre a matriz. */
export interface LiberacaoObservada {
  readonly action: string;
  readonly status: RTECapabilityStatus;
  readonly note?: string;
  /** ISO-8601 do momento em que a liberação foi observada. */
  readonly observadoEm: string;
}

/**
 * Aplica liberações observadas em produção sobre a matriz versionada.
 *
 * A matriz é estática; quando a RTE liberar um escopo, a etapa 112 descobre
 * isso por probing e passa as liberações aqui — os botões passam a sair sem
 * esperar deploy. A matriz original não é mutada e o fallback sai fora,
 * porque a rota nativa voltou a responder.
 */
export function aplicarLiberacoes(
  matriz: readonly RTECapability[],
  liberacoes: readonly LiberacaoObservada[],
): readonly RTECapability[] {
  if (liberacoes.length === 0) return matriz;
  const porAcao = new Map(liberacoes.map((l) => [l.action, l]));
  return matriz.map((capability) => {
    const liberacao = porAcao.get(capability.action);
    if (!liberacao) return capability;
    return {
      action: capability.action,
      gateway: capability.gateway,
      status: liberacao.status,
      escopo: capability.escopo,
      note: liberacao.note ?? capability.note,
    };
  });
}

/** `canDispatch` considerando as liberações observadas. */
export function canDispatchCom(
  matriz: readonly RTECapability[],
  action: string,
  liberacoes: readonly LiberacaoObservada[],
): boolean {
  if (liberacoes.length === 0) return canDispatch(action);
  const efetiva = aplicarLiberacoes(matriz, liberacoes).find(
    (c) => c.action === action,
  );
  if (!efetiva) return canDispatch(action);
  if (efetiva.status === "bloqueado") return Boolean(efetiva.fallback);
  return efetiva.status === "liberado" || efetiva.status === "nao_testado";
}
