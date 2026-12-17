/**
 * Etapas 093, 094 e 102 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS, na
 * parte que precisa olhar o banco: o que abrir, o que fechar e quando a recusa
 * vira logistica reversa.
 *
 * `ocorrenciasAutomaticas.ts` sabe classificar o evento e montar o texto. Aqui
 * fica a decisao que depende do que ja esta gravado (nao abrir a mesma
 * ocorrencia duas vezes, fechar a antiga quando o frete volta a andar). Puro:
 * recebe a lista de ocorrencias abertas e devolve o plano; quem grava e a
 * `braspress-sync`.
 */
import type { FaseCanonica } from "./carrierStatusCanonico.ts";
import {
  classificarExcecao,
  ehFaseComExcecao,
  deveFecharOcorrencias,
  montarOcorrenciaAutomatica,
  montarPedidoDeReversa,
  motivoDoFechamento,
  type OcorrenciaParaGravar,
  type ReversaParaGravar,
} from "./ocorrenciasAutomaticas.ts";

/** O que a fila ja tem aberto para a entrega. */
export interface OcorrenciaAberta {
  readonly id: string;
  readonly tipo_ocorrencia: string;
  readonly acao_tomada: string | null;
}

export interface EntradaDoPlano {
  readonly entregaId: string;
  readonly clienteId?: string | null;
  readonly fase: FaseCanonica | null;
  readonly faseAnterior: FaseCanonica | null;
  readonly descricaoDoEvento: string | null;
  readonly codigoNormalizado?: string | null;
  readonly transportadora: string;
  readonly valorNf?: number | null;
  readonly abertas: readonly OcorrenciaAberta[];
  readonly agora?: Date;
}

export interface FechamentoDeOcorrencia {
  readonly id: string;
  readonly acao_tomada: string;
}

export interface PlanoDeOcorrencias {
  /** Registro novo a inserir, ou `null` quando nada muda. */
  readonly abrir: OcorrenciaParaGravar | null;
  /** Ocorrencias a resolver, com o texto que explica o fechamento. */
  readonly fechar: readonly FechamentoDeOcorrencia[];
  /** Pedido de logistica reversa (etapa 102), ou `null`. */
  readonly reversa: ReversaParaGravar | null;
  /** Por que o plano ficou assim; vai para o log da edge. */
  readonly motivo: string;
}

const VAZIO: PlanoDeOcorrencias = {
  abrir: null,
  fechar: [],
  reversa: null,
  motivo: "",
};

function vazio(motivo: string): PlanoDeOcorrencias {
  return { ...VAZIO, motivo };
}

/** Fecha as abertas preservando o texto anterior em `acao_tomada`. */
function fecharTodas(
  abertas: readonly OcorrenciaAberta[],
  fase: FaseCanonica | null,
): readonly FechamentoDeOcorrencia[] {
  const motivo = motivoDoFechamento(fase);
  return abertas.map((ocorrencia) => ({
    id: ocorrencia.id,
    acao_tomada: ocorrencia.acao_tomada
      ? `${motivo} | Antes: ${ocorrencia.acao_tomada}`
      : motivo,
  }));
}

/**
 * Decide o plano do envio depois de uma sincronizacao.
 *
 * - fase de excecao: abre a ocorrencia do tipo classificado (uma por tipo);
 * - fase normal com ocorrencia aberta: fecha tudo (etapa 094);
 * - recusa/devolucao: monta o pedido de reversa (etapa 102).
 */
export function planejarOcorrencias(entrada: EntradaDoPlano): PlanoDeOcorrencias {
  if (ehFaseComExcecao(entrada.fase)) {
    const classificacao = classificarExcecao({
      fase: entrada.fase,
      descricao: entrada.descricaoDoEvento,
      codigoNormalizado: entrada.codigoNormalizado ?? null,
    });
    if (classificacao === null) {
      return vazio("Fase de excecao sem tipo reconhecido.");
    }

    const jaAberta = entrada.abertas.some(
      (ocorrencia) => ocorrencia.tipo_ocorrencia === classificacao.tipo,
    );
    if (jaAberta) {
      return vazio(`Ja existe ocorrencia aberta do tipo ${classificacao.tipo}.`);
    }

    const abrir = montarOcorrenciaAutomatica({
      entregaId: entrada.entregaId,
      classificacao,
      descricaoDoEvento: entrada.descricaoDoEvento,
      fase: entrada.fase,
      transportadora: entrada.transportadora,
      valorNf: entrada.valorNf ?? null,
      agora: entrada.agora,
    });
    const reversa = montarPedidoDeReversa({
      entregaId: entrada.entregaId,
      clienteId: entrada.clienteId ?? null,
      tipo: classificacao.tipo,
      descricaoDoEvento: entrada.descricaoDoEvento,
      agora: entrada.agora,
    });

    return {
      abrir,
      fechar: [],
      reversa,
      motivo: `Excecao ${entrada.fase} classificada como ${classificacao.tipo}.`,
    };
  }

  if (!deveFecharOcorrencias(entrada.fase)) {
    return vazio("Envio sem fase: nada a decidir.");
  }

  if (entrada.abertas.length === 0) {
    return vazio("Frete normal e nenhuma ocorrencia aberta.");
  }

  return {
    abrir: null,
    fechar: fecharTodas(entrada.abertas, entrada.fase),
    reversa: null,
    motivo: `Frete voltou a andar (${entrada.fase ?? "fase desconhecida"}): ${entrada.abertas.length} ocorrencia(s) fechada(s).`,
  };
}
