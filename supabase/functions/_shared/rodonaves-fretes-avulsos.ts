import type { FreteDoLote } from "./rodonaves-batch.ts";

/**
 * Etapa 054 — descoberta de fretes não cadastrados.
 *
 * O lote do rastreio traz CT-e de frete que não existe como pedido no sistema.
 * Antes esse frete era simplesmente ignorado: a mercadoria viajava sem dono e
 * ninguém sabia. Aqui ficam as decisões puras — quais fretes não estão
 * vinculados e qual entrega é o vínculo mais provável.
 */
export interface CandidataEntrega {
  readonly id: string;
  readonly nfRemessa: string | null;
  /** CNPJ/CPF do cliente da entrega, quando conhecido. */
  readonly documento: string | null;
}

export interface VinculoSugerido {
  readonly entregaId: string;
  readonly motivo: string;
}

/** Só os dígitos, para comparar NF/CNPJ com pontuação diferente. */
export function apenasDigitos(valor: string | null | undefined): string {
  return (valor ?? "").replace(/\D/g, "");
}

/** NF comparável: sem zeros à esquerda (a RTE às vezes manda `000123`). */
export function nfNormalizada(valor: string | null | undefined): string {
  const digitos = apenasDigitos(valor);
  return digitos.replace(/^0+(?=\d)/, "");
}

/**
 * Frete do lote que não tem entrega nem envio correspondente: entra como
 * pendência "frete sem pedido".
 */
export function freteNaoVinculado(
  frete: FreteDoLote,
  conhecidos: {
    protocolos: ReadonlySet<string>;
    ctes: ReadonlySet<string>;
    nfs: ReadonlySet<string>;
  },
): boolean {
  if (frete.protocolo && conhecidos.protocolos.has(frete.protocolo)) return false;
  if (frete.cte && conhecidos.ctes.has(frete.cte)) return false;
  if (frete.nf && conhecidos.nfs.has(nfNormalizada(frete.nf))) return false;
  return true;
}

/**
 * Vínculo mais provável para o frete avulso, na ordem: NF idêntica, NF sem
 * zeros à esquerda, destinatário igual ao CNPJ do cliente. `null` quando não há
 * candidata — a pendência fica aberta para a operação decidir.
 */
export function sugerirVinculo(
  frete: FreteDoLote,
  candidatas: readonly CandidataEntrega[],
): VinculoSugerido | null {
  if (candidatas.length === 0) return null;
  const nf = frete.nf?.trim() ?? "";
  if (nf !== "") {
    const exata = candidatas.find((c) => (c.nfRemessa ?? "").trim() === nf);
    if (exata) return { entregaId: exata.id, motivo: `NF ${nf}` };
  }
  const nfSemZeros = nfNormalizada(nf);
  if (nfSemZeros !== "") {
    const normalizada = candidatas.find(
      (c) => nfNormalizada(c.nfRemessa) === nfSemZeros,
    );
    if (normalizada) {
      return { entregaId: normalizada.id, motivo: `NF ${nf} (zeros à esquerda)` };
    }
  }
  const documento = apenasDigitos(frete.destinatarioDocumento);
  if (documento !== "") {
    const porDestinatario = candidatas.find(
      (c) => apenasDigitos(c.documento) === documento,
    );
    if (porDestinatario) {
      return {
        entregaId: porDestinatario.id,
        motivo: `destinatário ${documento}`,
      };
    }
  }
  return null;
}

/**
 * Documento no formato em que o cadastro costuma guardar: CNPJ pontuado ou CPF
 * pontuado. A RTE manda só dígitos; sem isso a busca no cadastro não casa.
 */
export function documentoFormatado(valor: string | null | undefined): string | null {
  const digitos = apenasDigitos(valor);
  if (digitos.length === 14) {
    return digitos.replace(
      /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
      "$1.$2.$3/$4-$5",
    );
  }
  if (digitos.length === 11) {
    return digitos.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  }
  return null;
}

/** Linha pronta para upsert em `fretes_sem_pedido`. */
export interface LinhaFreteAvulso {
  readonly transportadora_id: string;
  readonly chave: string;
  readonly numero_cte: string | null;
  readonly protocolo: string | null;
  readonly nf: string | null;
  readonly destinatario_documento: string | null;
  readonly destinatario_nome: string | null;
  readonly cidade: string | null;
  readonly uf: string | null;
  readonly ocorrido_em: string | null;
  readonly sugestao_entrega_id: string | null;
  readonly sugestao_motivo: string | null;
}

/** Pendências a gravar a partir dos fretes avulsos e das entregas candidatas. */
export function linhasDeFretesAvulsos(
  transportadoraId: string,
  avulsos: readonly FreteDoLote[],
  candidatas: readonly CandidataEntrega[],
): LinhaFreteAvulso[] {
  return avulsos.map((frete) => {
    const sugestao = sugerirVinculo(frete, candidatas);
    return {
      transportadora_id: transportadoraId,
      chave: frete.chave,
      numero_cte: frete.cte,
      protocolo: frete.protocolo,
      nf: frete.nf,
      destinatario_documento: frete.destinatarioDocumento ?? null,
      destinatario_nome: frete.destinatarioNome ?? null,
      cidade: frete.cidade ?? null,
      uf: frete.uf ?? null,
      ocorrido_em: frete.ocorridoEm ?? null,
      sugestao_entrega_id: sugestao?.entregaId ?? null,
      sugestao_motivo: sugestao?.motivo ?? null,
    };
  });
}
