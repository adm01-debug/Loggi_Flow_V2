/**
 * Etapas 116-119: negociacao de versao para webhooks de terceiro.
 *
 * O guard le o corpo uma unica vez; este modulo classifica a versao a partir dos
 * cabecalhos (e, se preciso, do corpo) e devolve o payload ja em v2. Os handlers
 * continuam processando os mesmos campos de sempre: `paraV2` preserva tudo, so
 * acrescenta o envelope.
 */
import type { NomeContrato, VersaoContrato } from "./registry.ts";
import { registroDe, versaoDepreciada } from "./registry.ts";
import { paraV2 } from "./webhookV2.ts";
import {
  negociarVersao,
  type NegociacaoDeVersao,
  type VersaoDepreciada,
} from "./version.ts";

export interface ResultadoDaVersao<T> {
  versao: string;
  negociacao: NegociacaoDeVersao;
  /** Payload em v2 (identico ao original em v1, so com o envelope). */
  payload: T;
  /** `true` quando o parceiro ja esta usando v2. */
  emV2: boolean;
}

/** Versao que o cliente pediu: cabecalho vence a query string. */
export function versaoPedida(req: Request): string | undefined {
  const cabecalho = req.headers.get("x-contract-version")?.trim();
  if (cabecalho) return cabecalho;
  const parametro = new URL(req.url).searchParams.get("v")?.trim();
  return parametro || undefined;
}

/**
 * Resolve a versao do request. Sem versao pedida assume a padrao do registro, que
 * e `v1` — o formato que os parceiros mandam hoje.
 */
export function resolverVersao<T>(
  req: Request,
  parceiro: NomeContrato,
  corpo: Record<string, unknown>,
): ResultadoDaVersao<T> {
  const registro = registroDe(parceiro);
  const depreciadas: Record<string, VersaoDepreciada> = {};
  for (const versao of ["v1", "v2"] as const) {
    const dados = versaoDepreciada(parceiro, versao);
    if (dados) depreciadas[versao] = dados;
  }
  // Corpo que nao e objeto (o fuzzer da etapa 108 manda `null`, texto, numero)
  // nao chega ao adaptador: `paraV2` leria `corpo[null]` e estouraria antes da
  // validacao de contrato, virando 500. Segue como veio e quem recusa e o
  // contrato da funcao (400), como em qualquer outro corpo pela metade.
  const objeto = corpo !== null && typeof corpo === "object" &&
      !Array.isArray(corpo)
    ? corpo
    : {};
  const negociacao = negociarVersao(req, registro.versoes, depreciadas);

  if (!negociacao.aceita) {
    return {
      versao: negociacao.version,
      negociacao,
      payload: objeto as T,
      emV2: false,
    };
  }

  // `negociacao.version` ja vem canonicalizada (`2` -> `v2`), mas na ausencia de
  // pedido ela e a mais antiga aceita; quem manda no formato e o `padrao`.
  const pedida = versaoPedida(req);
  const alvo = (pedida ? negociacao.version : registro.padrao) as VersaoContrato;
  return {
    versao: negociacao.version,
    negociacao,
    payload: paraV2(parceiro, objeto, alvo) as T,
    emV2: alvo === "v2",
  };
}
