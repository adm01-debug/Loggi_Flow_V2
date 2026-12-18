import { enfileirar } from "@/lib/filaPendencias";
import type { Coleta, ColetaStatus } from "./types";

/**
 * Ficha PWA-06: a fila de operações sem conexão foi ligada em Ocorrências
 * (`Ocorrencias.tsx:338`) e deixada de fora da conferência de coleta — e a
 * conferência é justamente a tela de doca, onde o celular costuma ficar sem
 * rede. Sem isto, o conferente perdia quantidade, peso, NF do fornecedor,
 * anexo, divergência e responsável num toast de erro.
 *
 * O corpo do UPDATE mora aqui para ser o mesmo nos dois caminhos (banco e
 * fila): corpo divergente entre eles seria conferência diferente conforme a
 * internet do momento.
 */

/**
 * Divergência entre o manifesto e o físico: volume conferido diferente do
 * declarado, ou peso fora de 5% / 2 kg do estimado. Regra pura, para o mesmo
 * julgamento valer com rede e sem rede.
 */
export function calcularDivergencia(
  pickup: Pick<Coleta, "qtd_volumes" | "peso_estimado_kg">,
  qtdRecebida: number,
  pesoEfetivo: number,
): { volumes: boolean; peso: boolean } {
  const pesoEsperado = Number(pickup.peso_estimado_kg);
  const variacao = Math.abs(pesoEfetivo - pesoEsperado);
  return {
    volumes: qtdRecebida !== Number(pickup.qtd_volumes),
    peso: variacao > pesoEsperado * 0.05 || (pesoEsperado > 0 && variacao > 2),
  };
}

export interface MedidasDaConferencia {
  qtdRecebida: number;
  pesoEfetivo: number;
  status: ColetaStatus;
  responsavel: string | null;
  nfFornecedor: string;
  nfAnexoUrl: string | null;
}

export function montarCamposDaConferencia(
  pickup: Pick<Coleta, "peso_estimado_kg">,
  medidas: MedidasDaConferencia,
) {
  const esperado = pickup.peso_estimado_kg;
  return {
    qtd_recebida: medidas.qtdRecebida,
    peso_efetivo: medidas.pesoEfetivo,
    status: medidas.status,
    data_recebimento: new Date().toISOString(),
    // Sem isto a conferência ficava sem dono: divergência de volume ou peso
    // era registrada e não havia como saber quem recebeu.
    responsavel_recebimento: medidas.responsavel,
    nf_fornecedor: medidas.nfFornecedor.trim() || null,
    nf_anexo_url: medidas.nfAnexoUrl,
    divergencia_percentual: esperado
      ? (Math.abs(medidas.pesoEfetivo - esperado) / esperado) * 100
      : 0,
  };
}

export const AVISO_GUARDADO_NO_APARELHO = {
  title: "Conferência salva no aparelho",
  description:
    "Ela vai ao servidor quando a internet voltar. Acompanhe em Pendências.",
} as const;

/**
 * Guarda a conferência no aparelho. A guarda leva a `version` que a tela leu:
 * se o manifesto mudar enquanto o aparelho esteve offline, o reenvio falha de
 * propósito (`drenarFila.ts`) e a operação segue visível em /pendencias, em vez
 * de gravar por cima de dado novo.
 */
export function guardarConferenciaNoAparelho(
  coletaId: string,
  versao: number | null | undefined,
  campos: Record<string, unknown>,
): void {
  enfileirar(
    "update",
    "coletas",
    { id: coletaId, ...campos },
    versao == null ? undefined : { coluna: "version", valor: versao },
  );
}
