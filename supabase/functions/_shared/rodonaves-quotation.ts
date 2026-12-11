/**
 * Cotação Rodonaves (`POST /api/v1/simula-cotacao`, quotation gateway 1.33.26.0).
 *
 * O front envia nomes legados em português (`cepOrigem`, `peso`…). A API v3
 * recusa o corpo legado com 400 "OriginCityId obrigatório" — o gateway passou a
 * exigir o id da cidade de origem e destino (R1 do plano de transportadoras).
 */

export interface PackRequest {
  AmountPackages: number;
  Weight: number;
  Length?: number;
  Height?: number;
  Width?: number;
}

export interface QuotationInput {
  cepOrigem: unknown;
  cepDestino: unknown;
  peso: unknown;
  volumes?: unknown;
  valorMercadoria?: unknown;
  cnpjRemetente?: unknown;
  /** Ids de cidade do TMS (campo `CityId` da ação `city-by-zipcode`). */
  originCityId?: unknown;
  destinationCityId?: unknown;
  packs?: unknown;
  ncm?: unknown;
}

export interface QuotationBody {
  OriginZipCode: string;
  OriginCityId: number;
  DestinationZipCode: string;
  DestinationCityId: number;
  TotalWeight: number;
  EletronicInvoiceValue: number;
  CustomerTaxIdRegistration?: string;
  TotalPackages?: number;
  Packs: PackRequest[];
  NcmCode?: string;
}

const ONLY_DIGITS = /\D/g;
const CNPJ_CPF = /^\d{11,14}$/;

/** CityId genérico da RTE para "cidade não encontrada". */
const CITY_ID_GENERICO = 99999;

export function normalizaCep(valor: unknown): string {
  return String(valor ?? "").replace(ONLY_DIGITS, "");
}

/** Aceita número, string numérica ou o objeto `{ CityId }` da busca por CEP. */
export function normalizaCityId(valor: unknown): number | undefined {
  const bruto =
    valor !== null && typeof valor === "object"
      ? (valor as Record<string, unknown>).CityId
      : valor;
  const numero = Number(bruto);
  // 99999 é o CityId genérico que a API devolve quando não acha a cidade: usá-lo
  // faz a cotação falhar lá na frente com erro obscuro (bug conhecido da RTE).
  if (numero === CITY_ID_GENERICO) return undefined;
  return Number.isInteger(numero) && numero > 0 ? numero : undefined;
}

const textoDe = (valor: unknown): string =>
  typeof valor === "string" ? valor.trim() : "";

/**
 * Cidade e UF da resposta de `city/zipcode` (etapa 042), para gravar no cache
 * `rte_city_ids`: os nomes de campo variam entre `CityName`/`City` e
 * `StateAbbreviation`/`StateCode`/`UF`. Sem cidade ou UF o cache não é gravado.
 */
export function cidadeDoItem(
  valor: unknown,
): { cidade: string; uf: string } | undefined {
  if (valor === null || typeof valor !== "object") return undefined;
  const item = valor as Record<string, unknown>;
  const cidade =
    textoDe(item.CityName) || textoDe(item.City) || textoDe(item.Cidade);
  const uf =
    textoDe(item.StateAbbreviation) ||
    textoDe(item.StateCode) ||
    textoDe(item.UF) ||
    textoDe(item.Uf);
  if (!cidade || uf.length !== 2) return undefined;
  return { cidade, uf: uf.toUpperCase() };
}

/** A API recusa `Packs` vazio com medidas, mas aceita `[]` sem medidas. */
export function normalizaPacks(valor: unknown): PackRequest[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((item) => {
    const pack = item as Record<string, unknown>;
    const weight = Number(pack.Weight ?? pack.weight);
    if (!Number.isFinite(weight) || weight <= 0) return [];
    const amount = Number(pack.AmountPackages ?? pack.amountPackages ?? 1);
    const dimensao = (chave: string) => {
      const n = Number(pack[chave] ?? pack[chave.toLowerCase()]);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    return [
      {
        AmountPackages: Number.isInteger(amount) && amount > 0 ? amount : 1,
        Weight: weight,
        Length: dimensao("Length"),
        Height: dimensao("Height"),
        Width: dimensao("Width"),
      },
    ];
  });
}

/**
 * Monta o corpo v3. Devolve `undefined` quando falta CEP ou id de cidade, para o
 * chamador responder 422 explicando qual campo resolver antes de cotar.
 */
export function montaSimulacaoCotacao(
  entrada: QuotationInput,
): QuotationBody | undefined {
  const originZip = normalizaCep(entrada.cepOrigem);
  const destinationZip = normalizaCep(entrada.cepDestino);
  const originCityId = normalizaCityId(entrada.originCityId);
  const destinationCityId = normalizaCityId(entrada.destinationCityId);
  if (!originZip || !destinationZip || !originCityId || !destinationCityId) {
    return undefined;
  }

  const peso = Number(entrada.peso);
  const totalPackages = Number(entrada.volumes);
  const cnpj = String(entrada.cnpjRemetente ?? "").replace(ONLY_DIGITS, "");
  const ncm = String(entrada.ncm ?? "").replace(ONLY_DIGITS, "");
  const valor = Number(entrada.valorMercadoria);

  return {
    OriginZipCode: originZip,
    OriginCityId: originCityId,
    DestinationZipCode: destinationZip,
    DestinationCityId: destinationCityId,
    TotalWeight: Number.isFinite(peso) && peso > 0 ? peso : 1,
    EletronicInvoiceValue: Number.isFinite(valor) && valor > 0 ? valor : 0,
    CustomerTaxIdRegistration: CNPJ_CPF.test(cnpj) ? cnpj : undefined,
    TotalPackages:
      Number.isInteger(totalPackages) && totalPackages > 0
        ? totalPackages
        : undefined,
    Packs: normalizaPacks(entrada.packs),
    NcmCode: ncm || undefined,
  };
}

/** Campos obrigatórios do spec 1.33.26.0 (quotation gateway). */
export const CAMPOS_OBRIGATORIOS = [
  "OriginZipCode",
  "OriginCityId",
  "DestinationZipCode",
  "DestinationCityId",
  "TotalWeight",
  "EletronicInvoiceValue",
  "CustomerTaxIdRegistration",
] as const;

/** Campos obrigatórios do spec que o corpo não conseguiu preencher. */
export function camposObrigatoriosFaltando(body: QuotationBody): string[] {
  const preenchidos = body as unknown as Record<string, unknown>;
  return CAMPOS_OBRIGATORIOS.filter((campo) => preenchidos[campo] === undefined);
}

/** Numero aceitando "1.234,56" (pt-BR) e "1234.56" (en-US). */
export function numeroBrasileiro(valor: unknown): number | undefined {
  if (valor === undefined || valor === null || valor === "") return undefined;
  const texto = String(valor).trim();
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : undefined;
}

/** Valor e prazo da resposta, aceitando `Data[]` ou o item único. */
export function resumoCotacao(resposta: unknown): {
  protocolo?: number;
  frete?: number;
  prazoDias?: number;
} {
  const corpo = (resposta ?? {}) as Record<string, unknown>;
  const primeiro = Array.isArray(corpo.Data)
    ? (corpo.Data[0] as Record<string, unknown> | undefined)
    : undefined;
  if (!primeiro) return {};
  const numero = numeroBrasileiro;
  return {
    protocolo: numero(primeiro.ProtocolId),
    frete: numero(primeiro.FreightValue),
    prazoDias: numero(primeiro.DeliveryTime ?? primeiro.DeliveryTimeDays),
  };
}
/**
 * Campos legados que a tela de cotação já consome (`QuotationResult.data` em
 * `useRodonavesTracking.tsx`). A resposta v3 traz `Data[]`; sem este envelope a
 * tela mostraria "a Rodonaves não retornou cotação" mesmo com frete calculado.
 */
export interface EnvelopeLegado {
  Valor: number;
  ValorFrete: number;
  PrazoEntrega?: number;
  Protocolo?: number;
}

export function envelopeLegado(resposta: unknown): EnvelopeLegado | undefined {
  const resumo = resumoCotacao(resposta);
  if (resumo.frete === undefined) return undefined;
  const corpo = (resposta ?? {}) as Record<string, unknown>;
  const primeiro = Array.isArray(corpo.Data)
    ? (corpo.Data[0] as Record<string, unknown> | undefined)
    : undefined;
  const desconto = numeroBrasileiro(primeiro?.Discount);
  const valor = desconto !== undefined && desconto > 0
    ? Math.max(0, resumo.frete - desconto)
    : resumo.frete;
  return {
    Valor: valor,
    ValorFrete: resumo.frete,
    PrazoEntrega: resumo.prazoDias,
    Protocolo: resumo.protocolo,
  };
}
/**
 * Data prevista de entrega a partir do prazo em dias úteis devolvido pela
 * cotação. Conta seg–sex a partir do dia seguinte; feriados não entram (a RTE
 * devolve o prazo já líquido e não publica calendário de feriados por praça).
 */
export function dataPrevistaEntrega(
  prazoDias: number,
  base: Date = new Date(),
): string | undefined {
  if (!Number.isFinite(prazoDias) || prazoDias <= 0) return undefined;
  const data = new Date(base.getTime());
  let restantes = Math.floor(prazoDias);
  while (restantes > 0) {
    data.setDate(data.getDate() + 1);
    const dia = data.getDay();
    if (dia !== 0 && dia !== 6) restantes -= 1;
  }
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}
