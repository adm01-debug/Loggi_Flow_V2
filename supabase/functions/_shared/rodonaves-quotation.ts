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
  /** Sempre enviado: sem ele a API recusa a simulacao (etapa 037). */
  TotalPackages: number;
  /** Sempre enviado, mesmo vazio: e o formato que a API aceita. */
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
    // Etapa 037 item 2: a API recusa a simulacao sem `TotalPackages`. Ausente ou
    // invalido no pedido, vai 1 — o mesmo criterio de `TotalWeight`.
    TotalPackages:
      Number.isInteger(totalPackages) && totalPackages > 0 ? totalPackages : 1,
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

/**
 * Etapa 039: a RTE avisa que a cotação foi calculada pela cubagem. Os nomes
 * variam entre os gateways (`Cubed`, `CubedWeight`, `CubicWeight`,
 * `FreightCubed`, `IsCubed`), então todos são lidos. Só `true` ou peso cubado
 * maior que zero contam como cobrança por volume.
 */
export function indicadorDeCubagem(item: unknown): boolean {
  const corpo = (item ?? {}) as Record<string, unknown>;
  for (const chave of ["Cubed", "cubed", "FreightCubed", "IsCubed", "isCubed"]) {
    const valor = corpo[chave];
    if (valor === true || valor === "true" || valor === "True") return true;
  }
  for (const chave of ["CubedWeight", "cubedWeight", "CubicWeight", "cubicWeight"]) {
    const peso = numeroBrasileiro(corpo[chave]);
    if (peso !== undefined && peso > 0) return true;
  }
  return false;
}

/** Valor e prazo da resposta, aceitando `Data[]` ou o item único. */
export function resumoCotacao(resposta: unknown): {
  protocolo?: number;
  frete?: number;
  prazoDias?: number;
  cubado?: boolean;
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
    cubado: indicadorDeCubagem(primeiro) || undefined,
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
  /** Prazo da resposta para destinatário pessoa física, quando a RTE separa. */
  PrazoPF?: number;
  /** Prazo da resposta para destinatário pessoa jurídica, quando a RTE separa. */
  PrazoPJ?: number;
  /** Tipo do destinatário reconhecido pelo documento enviado. */
  PrazoDestinatario?: TipoDestinatario;
  /** Dias que a RTE soma ao prazo base por causa do tipo de destinatário. */
  AcrescimoPrazoDias?: number;
  /** Validade da cotação em ISO (`ExpirationDay` da resposta). */
  ValidadeEm?: string;
  /** Dias corridos até a validade; negativo quando já venceu. */
  DiasAteVencer?: number;
  /** Distância rodoviária da rota em km (etapa 047). */
  DistanciaKm?: number;
  /** Etapa 039: a RTE calculou o frete pela cubagem — revisar a embalagem. */
  Cubado?: boolean;
  Protocolo?: number;
}

/**
 * Item da resposta de cotação: `Data[]` no gateway v3, objeto único na
 * simulação antiga. Sem item não há prazo, validade nem desconto a ler.
 */
function itemDaCotacao(
  resposta: unknown,
): Record<string, unknown> | undefined {
  const corpo = (resposta ?? {}) as Record<string, unknown>;
  if (Array.isArray(corpo.Data)) {
    return corpo.Data[0] as Record<string, unknown> | undefined;
  }
  return corpo.Data !== null && typeof corpo.Data === "object"
    ? (corpo.Data as Record<string, unknown>)
    : undefined;
}

export type TipoDestinatario = "PF" | "PJ";

/** CPF (11 dígitos) cota como PF, CNPJ (14) como PJ; outro documento é neutro. */
export function tipoPorDocumento(
  documento: unknown,
): TipoDestinatario | undefined {
  const digitos = String(documento ?? "").replace(ONLY_DIGITS, "");
  if (digitos.length === 11) return "PF";
  if (digitos.length === 14) return "PJ";
  return undefined;
}

export interface PrazosCotacao {
  base?: number;
  pf?: number;
  pj?: number;
}

/**
 * Prazos por tipo de destinatário (etapa 045). A RTE devolve o prazo base em
 * `DeliveryTime` e, quando a praça diferencia PF de PJ, campos próprios. Sem
 * eles o prazo de PF e PJ é o base — nunca inventamos acréscimo.
 */
export function prazosPorTipo(resposta: unknown): PrazosCotacao {
  const item = itemDaCotacao(resposta);
  if (!item) return {};
  const base = numeroBrasileiro(item.DeliveryTime ?? item.DeliveryTimeDays);
  const pf = numeroBrasileiro(
    item.DeliveryTimePF ??
      item.DeliveryTimePessoaFisica ??
      item.DeliveryTimePf,
  );
  const pj = numeroBrasileiro(
    item.DeliveryTimePJ ??
      item.DeliveryTimePessoaJuridica ??
      item.DeliveryTimePj,
  );
  return { base, pf: pf ?? base, pj: pj ?? base };
}

export interface PrazoDestinatario {
  tipo?: TipoDestinatario;
  dias?: number;
  acrescimoDias: number;
}

/** Prazo que vale para o destinatário e quanto ele acrescenta ao prazo base. */
export function prazoDoDestinatario(
  prazos: PrazosCotacao,
  tipo?: TipoDestinatario,
): PrazoDestinatario {
  const base = prazos.base;
  const escolhido = tipo === "PF" ? prazos.pf : tipo === "PJ" ? prazos.pj : base;
  const dias = escolhido ?? base;
  const acrescimoDias =
    dias !== undefined && base !== undefined ? Math.max(0, dias - base) : 0;
  return { tipo, dias, acrescimoDias };
}

/**
 * Validade da cotação. `ExpirationDay` vem em dias a partir de hoje; datas em
 * texto (ISO ou `dd/mm/aaaa`) também são aceitas. Sem validade devolvida pela
 * RTE não há como avisar o vencimento — a tela simplesmente não mostra prazo.
 */
export function validadeDaCotacao(
  resposta: unknown,
  base: Date = new Date(),
): string | undefined {
  const item = itemDaCotacao(resposta);
  if (!item) return undefined;
  const bruto = item.ExpirationDay ?? item.ExpirationDate ?? item.ValidityDate;
  if (bruto === undefined || bruto === null || bruto === "") return undefined;
  const dias = numeroBrasileiro(bruto);
  if (dias !== undefined) {
    if (dias < 0 || dias > 365) return undefined;
    const data = new Date(base.getTime());
    data.setDate(data.getDate() + Math.floor(dias));
    return data.toISOString();
  }
  const texto = String(bruto).trim();
  const brasileira = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  const data = brasileira
    ? new Date(
      Number(brasileira[3]),
      Number(brasileira[2]) - 1,
      Number(brasileira[1]),
    )
    : new Date(texto);
  return Number.isNaN(data.getTime()) ? undefined : data.toISOString();
}

/** Dias corridos até a validade; negativo quando já venceu. */
export function diasAte(
  validadeEm: string | undefined,
  base: Date = new Date(),
): number | undefined {
  if (!validadeEm) return undefined;
  const alvo = new Date(validadeEm);
  if (Number.isNaN(alvo.getTime())) return undefined;
  return Math.ceil((alvo.getTime() - base.getTime()) / 86_400_000);
}

/** Etapa 045: avisa o operador a partir de 2 dias antes do vencimento. */
export const DIAS_AVISO_VENCIMENTO = 2;

export function validadeAVencer(
  validadeEm: string | undefined,
  base: Date = new Date(),
): boolean {
  const dias = diasAte(validadeEm, base);
  return dias !== undefined && dias <= DIAS_AVISO_VENCIMENTO;
}

/**
 * Etapa 047: distancia rodoviaria da rota devolvida pela cotacao. Sem o campo
 * na resposta nao existe custo por km - a tela esconde a coluna em vez de
 * estimar por CEP.
 */
export function distanciaDaCotacao(resposta: unknown): number | undefined {
  const item = itemDaCotacao(resposta);
  if (!item) return undefined;
  const km = numeroBrasileiro(
    item.Distance ?? item.DistanceKm ?? item.TotalDistance ?? item.Km,
  );
  return km !== undefined && km > 0 ? km : undefined;
}

export function envelopeLegado(
  resposta: unknown,
  documentoDestinatario?: unknown,
): EnvelopeLegado | undefined {
  const resumo = resumoCotacao(resposta);
  if (resumo.frete === undefined) return undefined;
  const primeiro = itemDaCotacao(resposta);
  const desconto = numeroBrasileiro(primeiro?.Discount);
  const valor = desconto !== undefined && desconto > 0
    ? Math.max(0, resumo.frete - desconto)
    : resumo.frete;
  const prazos = prazosPorTipo(resposta);
  const tipo = tipoPorDocumento(documentoDestinatario);
  const prazo = prazoDoDestinatario(prazos, tipo);
  const validadeEm = validadeDaCotacao(resposta);
  return {
    Valor: valor,
    ValorFrete: resumo.frete,
    PrazoEntrega: prazo.dias ?? resumo.prazoDias,
    PrazoPF: prazos.pf,
    PrazoPJ: prazos.pj,
    PrazoDestinatario: tipo,
    AcrescimoPrazoDias: prazo.acrescimoDias,
    ValidadeEm: validadeEm,
    DiasAteVencer: diasAte(validadeEm),
    DistanciaKm: distanciaDaCotacao(resposta),
    Cubado: resumo.cubado,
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

/** Cobertura mínima que a decisão da etapa 048 precisa enxergar. */
export interface CoberturaConsultada {
  zipCode?: string | null;
  covered: boolean | null;
  unitName?: string | null;
  reason?: string | null;
}

/**
 * Etapa 048: só bloqueia a cotação quando a malha respondeu "não atende".
 * `covered === null` significa malha indisponível — cotar é melhor que negar
 * por causa de uma consulta que falhou.
 */
export function coberturaBloqueiaCotacao(
  cobertura: CoberturaConsultada | null | undefined,
): boolean {
  return cobertura?.covered === false;
}

/** Mensagem para o operador quando o CEP está fora da malha Rodonaves. */
export function mensagemForaDeCobertura(cep: string): string {
  const limpo = String(cep ?? "").replace(/\D/g, "");
  return limpo.length === 8
    ? `A Rodonaves não atende o CEP ${limpo} — cote com outra transportadora`
    : "A Rodonaves não atende este destino — cote com outra transportadora";
}
/** Entrada mínima para a chave de cache da simulação (etapa 038). */
export interface EntradaChaveSimulacao {
  cepOrigem: string;
  cepDestino: string;
  originCityId?: number | string | null;
  destinationCityId?: number | string | null;
  peso: number;
  volumes: number;
  valorMercadoria: number;
  documentoDestinatario?: string | null;
  packs?: unknown;
  ncm?: unknown;
}

/**
 * Chave de cache da simulação. Inclui as dimensões dos volumes: sem elas,
 * trocar a caixa do pedido devolvia a cotação da embalagem anterior por até
 * 10 min. Ordenar os packs faz dois cadastros equivalentes caírem na mesma
 * chave; ordem diferente só perderia cache, nunca daria valor errado.
 */
export function chaveDeSimulacao(entrada: EntradaChaveSimulacao): string {
  const digitos = (valor: unknown) => String(valor ?? "").replace(/\D/g, "");
  const packs = normalizaPacks(entrada.packs)
    .map((pack) =>
      [
        pack.AmountPackages,
        pack.Weight,
        pack.Length ?? 0,
        pack.Height ?? 0,
        pack.Width ?? 0,
      ].join("x"),
    )
    .sort()
    .join("|");
  return [
    "rodonaves_quote",
    digitos(entrada.cepOrigem),
    digitos(entrada.cepDestino),
    entrada.originCityId ?? "",
    entrada.destinationCityId ?? "",
    entrada.peso,
    entrada.volumes,
    entrada.valorMercadoria,
    digitos(entrada.documentoDestinatario),
    packs || "sem_packs",
    digitos(entrada.ncm) || "sem_ncm",
  ].join("_");
}