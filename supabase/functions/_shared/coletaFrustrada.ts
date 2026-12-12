/**
 * Etapa 082 do PLANO_TRANSPORTADORAS_200_ETAPAS: coleta que nao aconteceu.
 *
 * A RTE expoe `pickupreschedulingorfinalizingoccurrence`, que recebe o motivo
 * de baixa (`writeoffId`) e diz se a coleta esta sendo finalizada. Duas coisas
 * precisam de regra: quais campos sao obrigatorios (o operador nao pode mandar
 * ocorrencia sem motivo) e quando a coleta frustrada vira uma nova coleta.
 *
 * Modulo puro: nao conversa com a RTE, nao grava nada.
 */

export interface EntradaDaOcorrencia {
  /** Id da coleta na RTE (`PickupId`). */
  pickupId?: number | string | null;
  /** Codigo do motivo de baixa aceito pela RTE. */
  writeoffId?: number | string | null;
  /** Texto livre do operador. */
  writeoffObservation?: string | null;
  /** `true` encerra a coleta; `false` mantem aberta para reagendar. */
  finalizingOccurrence?: boolean;
}

export interface OcorrenciaDeColeta {
  pickupId: number;
  writeoffId: number;
  writeoffObservation: string | null;
  finalizingOccurrence: boolean;
}

export interface ConfiguracaoDeReposicao {
  /** Configuracao do dono: coleta frustrada gera nova coleta automaticamente. */
  reporColetaFrustrada?: boolean;
}

function inteiro(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) return Math.trunc(valor);
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor.trim());
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  return null;
}

/** Mensagens no vocabulario do operador; lista vazia = pode enviar. */
export function validarOcorrenciaDeColeta(
  entrada: EntradaDaOcorrencia,
): string[] {
  const erros: string[] = [];
  if (inteiro(entrada.pickupId) === null) {
    erros.push("Informe a coleta da RTE (id da coleta)");
  }
  if (inteiro(entrada.writeoffId) === null) {
    erros.push("Escolha o motivo da baixa");
  }
  return erros;
}

/** Corpo pronto para a RTE, ou `null` quando falta obrigatorio. */
export function montarOcorrenciaDeColeta(
  entrada: EntradaDaOcorrencia,
): OcorrenciaDeColeta | null {
  if (validarOcorrenciaDeColeta(entrada).length > 0) return null;

  const observacao = entrada.writeoffObservation?.trim();
  return {
    pickupId: inteiro(entrada.pickupId) as number,
    writeoffId: inteiro(entrada.writeoffId) as number,
    writeoffObservation: observacao && observacao !== "" ? observacao : null,
    finalizingOccurrence: entrada.finalizingOccurrence === true,
  };
}

/**
 * Coleta finalizada como ocorrencia so vira nova coleta quando o dono ligou a
 * reposicao — reagendar (nao finalizar) nao cria coleta nenhuma.
 */
export function precisaReporColeta(
  entrada: EntradaDaOcorrencia,
  config: ConfiguracaoDeReposicao = {},
): boolean {
  if (config.reporColetaFrustrada !== true) return false;
  if (entrada.finalizingOccurrence !== true) return false;
  return inteiro(entrada.writeoffId) !== null;
}
