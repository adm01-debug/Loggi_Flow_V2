/**
 * Motor multicanal de frete (etapas 153, 155 e 156 do plano).
 *
 * Modulo puro: recebe o pedido e as opcoes ja cotadas (reais ou de tabela) e
 * devolve quem atende, quem fica de fora com motivo e a nota de cada um com a
 * explicacao. Quem fala com a transportadora e o `index.ts`.
 */
import type { CarrierSlug } from "./carrierAdapter.ts";

/** O que o pedido exige. Campo ausente = sem restricao. */
export interface PedidoDoFrete {
  pesoKg: number;
  valorNf?: number;
  cepDestino?: string;
  estadoDestino?: string;
  /** `PF` cota prazo de pessoa fisica, `PJ` de pessoa juridica. */
  tipoDestinatario?: "PF" | "PJ";
  /** Prazo que o cliente aceitou. */
  prazoMaxDias?: number;
  fragil?: boolean;
  /** Dimensoes em cm, usadas quando a transportadora limita tamanho. */
  alturaCm?: number;
  larguraCm?: number;
  comprimentoCm?: number;
}

/** Limites cadastrados da transportadora. */
export interface RestricoesDaTransportadora {
  pesoMaxKg?: number;
  valorNfMax?: number;
  alturaMaxCm?: number;
  larguraMaxCm?: number;
  comprimentoMaxCm?: number;
  aceitaPF?: boolean;
  aceitaPJ?: boolean;
  estadosAtendidos?: readonly string[];
  prazoMaxDias?: number;
  aceitaFragil?: boolean;
}

/** Uma opcao cotada. `fonte` diz se veio da transportadora ou da tabela. */
export interface CandidatoDoFrete {
  carrierId: string;
  carrierSlug?: CarrierSlug | string;
  nome: string;
  custo: number;
  prazoDias: number;
  /** % de entregas no prazo medida no historico (0-100). */
  desempenhoPct?: number;
  /**
   * Etapa 162: desvio medio em dias entre a entrega real e a previsao
   * (`data_entrega_efetiva - previsao_entrega`). Positivo = atrasa.
   */
  desvioPrazoDias?: number;
  fonte: "real" | "tabela";
  restricoes?: RestricoesDaTransportadora;
}

/** Pesos da nota. `freight_selection_rules` guarda os mesmos campos. */
export interface PesosDaNota {
  custo: number;
  prazo: number;
  desempenho: number;
}

export const PESOS_PADRAO: PesosDaNota = {
  custo: 0.5,
  prazo: 0.3,
  desempenho: 0.2,
};

export interface OpcaoPontuada extends CandidatoDoFrete {
  nota: number;
  explicacao: string[];
  /** Etapa 162: prazo que a transportadora prometeu na cotacao. */
  prazoPrometido: number;
  /** Etapa 162: prazo prometido corrigido pelo desvio do historico. */
  prazoRealMedio?: number;
}

export interface ResultadoDoMotor {
  /** Opcoes que atendem, da melhor para a pior. */
  opcoes: OpcaoPontuada[];
  /** Opcoes barradas por restricao, com o motivo legivel. */
  descartadas: Array<CandidatoDoFrete & { motivo: string }>;
}

function numero(valor: unknown): number | undefined {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : undefined;
}

/** Soma os pesos e normaliza; soma zero cai no padrao. */
export function normalizarPesos(
  pesos?: Partial<PesosDaNota> | null,
): PesosDaNota {
  const custo = Math.max(0, numero(pesos?.custo) ?? PESOS_PADRAO.custo);
  const prazo = Math.max(0, numero(pesos?.prazo) ?? PESOS_PADRAO.prazo);
  const desempenho = Math.max(
    0,
    numero(pesos?.desempenho) ?? PESOS_PADRAO.desempenho,
  );
  const soma = custo + prazo + desempenho;
  if (soma <= 0) return { ...PESOS_PADRAO };
  return {
    custo: custo / soma,
    prazo: prazo / soma,
    desempenho: desempenho / soma,
  };
}

function rotuloDeValor(valor: number): string {
  return `R$ ${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
}

/**
 * Restricoes duras (etapa 156): devolve os motivos de barreira, vazio quando
 * a transportadora atende o pedido.
 */
export function motivosDeRestricao(
  candidato: CandidatoDoFrete,
  pedido: PedidoDoFrete,
): string[] {
  // Restricoes do cliente (prazo aceito, cobertura) valem mesmo quando a
  // transportadora nao tem limites cadastrados.
  const r = candidato.restricoes ?? {};
  const motivos: string[] = [];
  if (r.pesoMaxKg !== undefined && pedido.pesoKg > r.pesoMaxKg) {
    motivos.push(`peso ${pedido.pesoKg} kg acima do limite ${r.pesoMaxKg} kg`);
  }
  if (r.valorNfMax !== undefined && (pedido.valorNf ?? 0) > r.valorNfMax) {
    motivos.push(
      `valor da NF ${rotuloDeValor(pedido.valorNf ?? 0)} acima do limite ${rotuloDeValor(r.valorNfMax)}`,
    );
  }
  if (r.alturaMaxCm !== undefined && (pedido.alturaCm ?? 0) > r.alturaMaxCm) {
    motivos.push(`altura acima de ${r.alturaMaxCm} cm`);
  }
  if (r.larguraMaxCm !== undefined && (pedido.larguraCm ?? 0) > r.larguraMaxCm) {
    motivos.push(`largura acima de ${r.larguraMaxCm} cm`);
  }
  if (
    r.comprimentoMaxCm !== undefined &&
    (pedido.comprimentoCm ?? 0) > r.comprimentoMaxCm
  ) {
    motivos.push(`comprimento acima de ${r.comprimentoMaxCm} cm`);
  }
  if (pedido.tipoDestinatario === "PF" && r.aceitaPF === false) {
    motivos.push("nao atende destinatario pessoa fisica");
  }
  if (pedido.tipoDestinatario === "PJ" && r.aceitaPJ === false) {
    motivos.push("nao atende destinatario pessoa juridica");
  }
  if (pedido.estadoDestino && r.estadosAtendidos?.length) {
    const uf = pedido.estadoDestino.trim().toUpperCase();
    const atende = r.estadosAtendidos.some(
      (coberta) => coberta.trim().toUpperCase() === uf,
    );
    if (!atende) motivos.push(`sem cobertura em ${pedido.estadoDestino}`);
  }
  if (r.prazoMaxDias !== undefined && candidato.prazoDias > r.prazoMaxDias) {
    motivos.push(
      `prazo de ${candidato.prazoDias} dias acima do limite ${r.prazoMaxDias}`,
    );
  }
  if (
    pedido.prazoMaxDias !== undefined &&
    candidato.prazoDias > pedido.prazoMaxDias
  ) {
    motivos.push(
      `prazo de ${candidato.prazoDias} dias acima do aceito pelo cliente (${pedido.prazoMaxDias})`,
    );
  }
  if (pedido.fragil && r.aceitaFragil === false) {
    motivos.push("nao aceita carga fragil");
  }
  return motivos;
}

/** 0 = pior, 100 = melhor. Empate devolve 100 para todas. */
function notaProporcional(pior: number, melhor: number, valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  if (pior === melhor) return 100;
  return ((pior - valor) / (pior - melhor)) * 100;
}

/**
 * Pontua as opcoes que passam nas restricoes (etapas 155 e 156). A explicacao
 * lista o que puxou a nota, para a tela mostrar por que a opcao venceu.
 */
export function pontuarOpcoes(
  candidatos: readonly CandidatoDoFrete[],
  pedido: PedidoDoFrete,
  pesos?: Partial<PesosDaNota> | null,
): ResultadoDoMotor {
  const peso = normalizarPesos(pesos);
  const aceitos: CandidatoDoFrete[] = [];
  const descartadas: Array<CandidatoDoFrete & { motivo: string }> = [];

  for (const candidato of candidatos) {
    const motivos = motivosDeRestricao(candidato, pedido);
    if (motivos.length > 0) {
      descartadas.push({ ...candidato, motivo: motivos.join("; ") });
    } else if (
      Number.isFinite(candidato.custo) &&
      Number.isFinite(candidato.prazoDias)
    ) {
      aceitos.push(candidato);
    }
  }

  if (aceitos.length === 0) return { opcoes: [], descartadas };

  const custos = aceitos.map((c) => c.custo);
  // Etapa 162: a nota de prazo usa a previsao corrigida pelo historico.
  const prazosParaNota = aceitos.map((c) => prazoCorrigido(c));
  const piorCusto = Math.max(...custos);
  const melhorCusto = Math.min(...custos);
  const piorPrazo = Math.max(...prazosParaNota);
  const melhorPrazo = Math.min(...prazosParaNota);
  const melhorDesempenho = Math.max(...aceitos.map((c) => c.desempenhoPct ?? 0));

  const opcoes = aceitos.map((candidato) => {
    const notaCusto = notaProporcional(piorCusto, melhorCusto, candidato.custo);
    const prazoDoCandidato = prazoCorrigido(candidato);
    const notaPrazo = notaProporcional(
      piorPrazo,
      melhorPrazo,
      prazoDoCandidato,
    );
    const desempenho = candidato.desempenhoPct ?? 0;
    const notaDesempenho =
      melhorDesempenho > 0 ? (desempenho / melhorDesempenho) * 100 : 0;
    const nota =
      notaCusto * peso.custo +
      notaPrazo * peso.prazo +
      notaDesempenho * peso.desempenho;

    const explicacao: string[] = [];
    if (candidato.custo === melhorCusto) explicacao.push("menor custo");
    if (prazoDoCandidato === melhorPrazo) explicacao.push("menor prazo");
    if (candidato.desvioPrazoDias !== undefined && candidato.desvioPrazoDias !== 0) {
      const sinal = candidato.desvioPrazoDias > 0 ? "atrasa" : "adianta";
      explicacao.push(
        `${sinal} ${Math.abs(candidato.desvioPrazoDias).toFixed(1)} dia(s) vs. o prometido no historico`,
      );
    }
    if (candidato.desempenhoPct !== undefined && desempenho > 0) {
      explicacao.push(`${Math.round(desempenho)}% no prazo no historico`);
    }
    explicacao.push(
      candidato.fonte === "real"
        ? "preco cotado hoje"
        : "preco de tabela (reserva)",
    );
    explicacao.push(
      `nota = custo ${Math.round(notaCusto)} x ${peso.custo.toFixed(2)} + prazo ${Math.round(notaPrazo)} x ${peso.prazo.toFixed(2)} + desempenho ${Math.round(notaDesempenho)} x ${peso.desempenho.toFixed(2)}`,
    );

    return {
      ...candidato,
      nota: Math.round(nota),
      explicacao,
      prazoPrometido: candidato.prazoDias,
      prazoRealMedio:
        candidato.desvioPrazoDias !== undefined ? prazoDoCandidato : undefined,
    };
  });

  opcoes.sort((a, b) => b.nota - a.nota || a.custo - b.custo);
  return { opcoes, descartadas };
}

/**
 * Etapa 162: prazo da cotacao corrigido pelo desvio medio do historico.
 * Sem historico devolve o prazo prometido, e nunca abaixo de 1 dia.
 */
export function prazoCorrigido(candidato: CandidatoDoFrete): number {
  const prometido = candidato.prazoDias;
  if (candidato.desvioPrazoDias === undefined) return prometido;
  if (!Number.isFinite(candidato.desvioPrazoDias)) return prometido;
  if (!Number.isFinite(prometido)) return prometido;
  return Math.max(1, Math.round(prometido + candidato.desvioPrazoDias));
}

/** Melhor opcao, ou `null` quando ninguem atende. */
export function escolherMelhor(
  resultado: ResultadoDoMotor,
): OpcaoPontuada | null {
  return resultado.opcoes[0] ?? null;
}

export interface FalhaDeCotacao {
  carrierId: string;
  motivo: string;
  nome?: string;
}

/**
 * Etapa 159: traduz o motivo tecnico da falha de cotacao real para o texto que
 * aparece na tela, antes de mostrar o preco de tabela.
 */
export function explicarFalhaDeCotacao(motivo: string): string {
  if (motivo === "tempo_esgotado") return "nao respondeu no tempo limite";
  if (motivo === "cotacao_real_sem_valor") {
    return "a API respondeu sem preco ou prazo";
  }
  if (motivo.includes("401") || motivo.includes("403")) {
    return "credencial recusada pela transportadora";
  }
  if (motivo.includes("timeout") || motivo.includes("abort")) {
    return "conexao interrompida";
  }
  return "cotacao real indisponivel";
}

/**
 * Cota em paralelo com tempo maximo por transportadora (etapa 153). Quem nao
 * responder em `tempoLimiteMs` sai com motivo `tempo_esgotado` e nao trava o
 * resto do lote.
 */
export async function cotarEmParalelo<T, R>(
  pedidos: readonly T[],
  cotar: (pedido: T, sinal: AbortSignal) => Promise<R>,
  opcoes: { tempoLimiteMs?: number; concorrencia?: number } = {},
): Promise<Array<{ pedido: T; resultado?: R; erro?: string }>> {
  const tempoLimiteMs = Math.max(1, opcoes.tempoLimiteMs ?? 8000);
  const concorrencia = Math.max(
    1,
    Math.trunc(opcoes.concorrencia ?? pedidos.length),
  );
  const saida: Array<{ pedido: T; resultado?: R; erro?: string }> = new Array(
    pedidos.length,
  );
  let proximo = 0;

  const trabalhar = async () => {
    while (proximo < pedidos.length) {
      const indice = proximo;
      proximo += 1;
      const pedido = pedidos[indice];
      const controlador = new AbortController();
      let estourou = false;
      const relogio = setTimeout(() => {
        estourou = true;
        controlador.abort();
      }, tempoLimiteMs);
      try {
        const resultado = await cotar(pedido, controlador.signal);
        saida[indice] = { pedido, resultado };
      } catch (erro) {
        saida[indice] = {
          pedido,
          erro: estourou
            ? "tempo_esgotado"
            : erro instanceof Error
              ? erro.message
              : "falha_desconhecida",
        };
      } finally {
        clearTimeout(relogio);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concorrencia, pedidos.length) }, trabalhar),
  );
  return saida;
}

/**
 * Combina o resultado real com a tabela de reserva: usa o preco real de quem
 * respondeu e cai na tabela so para quem falhou (etapa 153 item 3).
 */
export function mesclarFontes(
  reais: readonly CandidatoDoFrete[],
  tabelas: readonly CandidatoDoFrete[],
  falhas: readonly FalhaDeCotacao[] = [],
): CandidatoDoFrete[] {
  const comReal = new Set(reais.map((c) => c.carrierId));
  const reserva = tabelas.filter((c) => !comReal.has(c.carrierId));
  const naoRespondeu = new Set(falhas.map((f) => f.carrierId));
  // So entra tabela de quem realmente falhou: transportadora sem tabela e sem
  // cotacao fica de fora, em vez de aparecer com preco velho.
  const reservaSegura =
    naoRespondeu.size === 0
      ? reserva
      : reserva.filter((c) => naoRespondeu.has(c.carrierId));
  return [...reais, ...reservaSegura];
}