// Montagem da cotação Braspress a partir do formulário do multicanal — etapas
// 041/044/045/046/049 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
//
// Módulo puro (sem React, sem Supabase): o vitest cobre cada regra sem rede, e a
// tela só chama o `carrier-gateway` com o payload pronto. As regras de
// validação são as mesmas do adaptador (`_shared/documentoBr.ts`), reusadas
// aqui para o operador ver o erro **antes** de gastar uma chamada.
import {
  cubagemEmMetros,
  documentoValido,
  somenteDigitos,
  validarCep,
} from "../../../supabase/functions/_shared/documentoBr.ts";
import { parseLocaleNumber } from "@/lib/formatters";

/** 1 = CIF (por conta do remetente), 2 = FOB, 3 = consignado. */
export type TipoFreteBraspress = 1 | 2 | 3;

/** Modal da API: R = rodoviário, A = aéreo. */
export type ModalBraspress = "R" | "A";

/**
 * Fatores de cubagem do setor em kg/m³. A etapa 015 do plano vai mover esses
 * valores para `transportadoras` (fator por modal); enquanto a coluna não
 * existe, ficam aqui como padrão documentado, não como número mágico na tela.
 */
export const FATOR_CUBAGEM_POR_MODAL: Record<ModalBraspress, number> = {
  R: 300,
  A: 167,
};

/**
 * Origem declarada que atende cada UF de saída (`src/lib/rodonaves/origens.ts`):
 * a Promo despacha de São Paulo (filial 207) e de Goiás. UF sem origem
 * declarada não cota por Braspress — melhor recusar do que cotar com o CNPJ
 * errado (etapa 044).
 */
export const ORIGEM_POR_UF: Readonly<Record<string, string>> = {
  SP: "207",
  GO: "goias",
};

export interface MedidasVolumes {
  comprimentoCm: number;
  larguraCm: number;
  alturaCm: number;
}

export interface CotacaoBraspressInput {
  cepOrigem: string;
  cepDestino: string;
  cnpjRemetente: string;
  documentoDestinatario: string;
  pesoKg: number;
  volumes: number;
  valorMercadoria: number;
  medidas: MedidasVolumes;
  tipoFrete: TipoFreteBraspress;
  modal: ModalBraspress;
  /**
   * Fator de cubagem em kg/m³ (rodoviário 300, aéreo 167 por convenção do
   * setor). Lido do cadastro da transportadora, nunca fixo no código.
   */
  fatorCubagem: number;
}

export interface PayloadBraspress {
  cepOrigem: string;
  cepDestino: string;
  cnpjRemetente: string;
  cnpjDestinatario: string;
  peso: number;
  volumes: number;
  vlrMercadoria: number;
  tipoFrete: string;
  modal: ModalBraspress;
  cubagem: Array<{
    comprimento: number;
    largura: number;
    altura: number;
    volumes: number;
  }>;
}

export type ResultadoPayload =
  { ok: true; payload: PayloadBraspress } | { ok: false; erros: string[] };

/** Peso cubado em kg (m³ × fator). Arredondado a duas casas, como o frete real. */
export function pesoCubado(
  medidas: MedidasVolumes,
  volumes: number,
  fatorCubagem: number,
): number {
  const [cub] = cubagemEmMetros([
    {
      comprimento: medidas.comprimentoCm,
      largura: medidas.larguraCm,
      altura: medidas.alturaCm,
      volumes,
      unidade: "cm",
    },
  ]);
  if (!cub) return 0;
  const metrosCubicos =
    cub.comprimento * cub.largura * cub.altura * Math.max(1, cub.volumes);
  return Math.round(metrosCubicos * fatorCubagem * 100) / 100;
}

/** O que a transportadora cobra: o maior entre o peso real e o cubado. */
export function pesoTaxavel(
  input: Pick<
    CotacaoBraspressInput,
    "pesoKg" | "volumes" | "medidas" | "fatorCubagem"
  >,
): { real: number; cubado: number; taxavel: number; pagaVolume: boolean } {
  const cubado = pesoCubado(input.medidas, input.volumes, input.fatorCubagem);
  const real = Number.isFinite(input.pesoKg) ? input.pesoKg : 0;
  const taxavel = Math.max(real, cubado);
  return { real, cubado, taxavel, pagaVolume: cubado > real };
}

/**
 * Valida e monta o corpo de `/v1/cotacao/calcular/json`. Devolve todos os
 * erros de uma vez (não só o primeiro) para o operador corrigir o formulário
 * numa passada.
 */
export function montarPayloadCotacao(
  input: CotacaoBraspressInput,
): ResultadoPayload {
  const erros: string[] = [];

  const cepOrigem = somenteDigitos(input.cepOrigem);
  if (!validarCep(cepOrigem)) erros.push("CEP de origem deve ter 8 dígitos");
  const cepDestino = somenteDigitos(input.cepDestino);
  if (!validarCep(cepDestino)) erros.push("CEP de destino deve ter 8 dígitos");

  const cnpjRemetente = somenteDigitos(input.cnpjRemetente);
  if (!documentoValido(cnpjRemetente)) {
    erros.push("CNPJ do remetente inválido: confira o dígito verificador");
  }
  // Etapa 045: o destinatário pode ser PF (CPF) ou PJ (CNPJ); a API aceita os
  // dois, mas não aceita documento inventado.
  const documentoDestinatario = somenteDigitos(input.documentoDestinatario);
  if (!documentoValido(documentoDestinatario)) {
    erros.push(
      "Documento do destinatário inválido: informe CPF ou CNPJ válido",
    );
  }

  if (!Number.isFinite(input.pesoKg) || input.pesoKg <= 0) {
    erros.push("Informe o peso em kg (maior que zero)");
  }
  if (!Number.isInteger(input.volumes) || input.volumes <= 0) {
    erros.push("Informe a quantidade de volumes (número inteiro, mínimo 1)");
  }
  if (!Number.isFinite(input.valorMercadoria) || input.valorMercadoria <= 0) {
    erros.push("Informe o valor da mercadoria (maior que zero)");
  }
  const medidas = input.medidas;
  if (
    ![medidas.comprimentoCm, medidas.larguraCm, medidas.alturaCm].every(
      (valor) => Number.isFinite(valor) && valor > 0,
    )
  ) {
    erros.push("Cubagem exige comprimento, largura e altura em cm");
  }
  // Etapa 046: o tipo de frete vem da escolha do pedido, nunca fixo.
  if (![1, 2, 3].includes(input.tipoFrete)) {
    erros.push("Tipo de frete deve ser CIF, FOB ou consignado");
  }
  if (input.fatorCubagem <= 0) {
    erros.push("Fator de cubagem da transportadora não configurado");
  }

  if (erros.length > 0) return { ok: false, erros };

  const [cubagem] = cubagemEmMetros([
    {
      comprimento: medidas.comprimentoCm,
      largura: medidas.larguraCm,
      altura: medidas.alturaCm,
      volumes: input.volumes,
      unidade: "cm",
    },
  ]);

  return {
    ok: true,
    payload: {
      cepOrigem,
      cepDestino,
      cnpjRemetente,
      cnpjDestinatario: documentoDestinatario,
      // A API cobra o maior entre peso real e cubado; mandar o peso real e a
      // cubagem deixa o cálculo do lado dela, que é a fonte da verdade.
      peso: input.pesoKg,
      volumes: input.volumes,
      vlrMercadoria: input.valorMercadoria,
      tipoFrete: String(input.tipoFrete),
      modal: input.modal,
      cubagem: cubagem
        ? [
            {
              comprimento: cubagem.comprimento,
              largura: cubagem.largura,
              altura: cubagem.altura,
              volumes: cubagem.volumes,
            },
          ]
        : [],
    },
  };
}

/**
 * Origem declarada para a UF de saída da cotação, já com CEP e CNPJ remetente
 * (etapa 044). Devolve `null` quando a UF não tem origem cadastrada no app.
 * Origem do cadastro da empresa traz a própria UF (E137); com mais de uma na
 * mesma UF, vale a do CEP informado e, sem coincidência, a primeira cadastrada.
 */
export function origemDaCotacao<
  T extends { id: string; uf?: string; cep?: string },
>(ufOrigem: string, origens: readonly T[], cepOrigem = ""): T | null {
  const uf = ufOrigem.trim().toUpperCase();
  const daUf = uf ? origens.filter((origem) => origem.uf === uf) : [];
  if (daUf.length > 0) {
    const cep = somenteDigitos(cepOrigem);
    return daUf.find((origem) => origem.cep === cep) ?? daUf[0];
  }
  const id = ORIGEM_POR_UF[uf];
  if (!id) return null;
  return origens.find((origem) => origem.id === id) ?? null;
}

/** Cotação como a lista de resultados do multicanal mostra. */
export interface CotacaoBraspressNormalizada {
  valor: number | null;
  prazoDias: number | null;
  modal: ModalBraspress;
  /** Validade que a própria API manda (fim do dia em Brasília). */
  validade: string | null;
}

/**
 * Lê a resposta de `/v1/cotacao/calcular/json`. Os nomes variam entre a versão
 * publicada e a resposta de erro de negócio, então cada campo é procurado nas
 * grafias conhecidas em vez de assumir uma só.
 */
export function normalizarRespostaCotacao(
  envelope: unknown,
  modal: ModalBraspress,
): CotacaoBraspressNormalizada {
  const data = (envelope as { data?: unknown } | null)?.data;
  const bruto = (data ?? envelope ?? {}) as Record<string, unknown>;
  const primeiro = (
    ler: (valor: unknown) => unknown,
    ...chaves: string[]
  ): number | null => {
    for (const chave of chaves) {
      const convertido = ler(bruto[chave]);
      if (typeof convertido === "number" && Number.isFinite(convertido)) {
        return convertido;
      }
    }
    return null;
  };
  const texto = (...chaves: string[]): string | null => {
    for (const chave of chaves) {
      const valor = bruto[chave];
      if (typeof valor === "string" && valor.trim()) return valor;
    }
    return null;
  };
  return {
    valor: primeiro(
      parseLocaleNumber,
      "totalFrete",
      "valorFrete",
      "vlrFrete",
      "frete",
    ),
    prazoDias: primeiro(
      (valor) =>
        typeof valor === "string" ? Number(valor.replace(",", ".")) : valor,
      "prazo",
      "prazoEntrega",
      "diasEntrega",
    ),
    modal,
    validade: texto("validade", "dataValidade", "vigencia"),
  };
}

/**
 * Instante (ISO/UTC) em que a cotação vence, a partir da `validade` da API.
 * Texto sem fuso é horário de Brasília e só a data vale até 23:59:59 do dia:
 * ler como UTC venceria 3h antes. `null` = sem validade legível; quem chama
 * não inventa prazo.
 */
export function validadeEmIso(validade: string | null): string | null {
  const texto = validade?.trim() ?? "";
  // dd/mm/aaaa vira aaaa-mm-dd; o resto do texto segue igual.
  const iso = texto.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, "$3-$2-$1");
  const dia = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  // `Date` aceita 31/02 e rola para março: só vale o dia que volta igual.
  const calendario = new Date(`${dia}T00:00:00Z`);
  if (Number.isNaN(calendario.getTime())) return null;
  if (!calendario.toISOString().startsWith(dia)) return null;

  const resto = iso.slice(10);
  const fuso = /(?:Z|[+-]\d{2}:?\d{2})$/.exec(resto)?.[0] ?? "";
  const hora = resto.slice(0, resto.length - fuso.length);
  if (!hora && fuso) return null;
  if (hora && !/^[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(hora)) return null;
  const deslocamento = fuso.replace(/([+-]\d{2})(\d{2})$/, "$1:$2") || "-03:00";
  const instante = new Date(
    `${dia}T${hora.slice(1) || "23:59:59"}${deslocamento}`,
  );
  return Number.isNaN(instante.getTime()) ? null : instante.toISOString();
}
