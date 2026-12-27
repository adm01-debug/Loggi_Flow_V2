import {
  optionalString,
  requireNumber,
  requireString,
  ValidationError,
} from "../_shared/validate.ts";

/** Campos do corpo que nao sao parametro de acao: ficam fora da validacao. */
const RESERVADOS = new Set(["action", "cnpjRemetente", "cnpjs"]);

export interface OpcoesDeAcao {
  /** Acoes que exigem `cnpjRemetente` (o remetente padrao da env nao vale). */
  exigeCnpj?: boolean;
}

/** O `cnpjRemetente` e obrigatorio nas acoes que o handler resolve por ele. */
export function parseAcao(
  action: string,
  params: Record<string, unknown>,
  opcoes: OpcoesDeAcao = {},
): void {
  opcoes = { ...opcoes };
  // Etapa 054 cobre rastreio, coleta, ocorrencias e frete. As outras acoes
  // (cliente, cotacao digital, body livre) seguem como estavam.
  if (!ACOES_COM_REGRA.has(action) && !ACOES_EXTRAS.has(action)) return;

  for (const [campo] of Object.entries(params)) {
    if (RESERVADOS.has(campo) || camposPermitidos.has(campo)) continue;
    throw new ValidationError(
      campo,
      `campo ${campo} nao pertence a acao ${action}`,
    );
  }
  switch (action) {
    case "track":
      // A chave da NF-e so segue para a RTE com 44 caracteres: o front manda
      // o campo com o nome que o handler le.
      validarOpcional(params, "invoiceKey", { minLength: 44, maxLength: 44 });
      return;
    case "delivery-receipt-batch":
      parseBodyDeComprovante(params);
      return;
    case "delivery-receipt-by-protocols":
      parseBodyDeComprovante(params);
      if (params.protocols === undefined) {
        throw new ValidationError(
          "protocols",
          "protocols is required and must be a non-empty list",
        );
      }
      return;
    case "retry-comprovantes":
      parseRepeticaoDeComprovante(params);
      return;
    case "track-batch":
    case "track-batch-paginated":
    case "track-batch-by-params":
    case "scan-tracking":
    case "track-batch-by-occurrence":
    case "orders":
    case "cubage-factor":
      opcoes = { ...opcoes, exigeCnpj: true };
      break;
  }

  if (opcoes.exigeCnpj) parseCnpjRemetente(params);

  for (const [campo, valor] of Object.entries(params)) {
    if (RESERVADOS.has(campo)) continue;
    if (valor === null || valor === undefined) continue;
    if (CAMPOS_TEXTO.has(campo) && typeof valor !== "string") {
      throw new ValidationError(campo, `campo ${campo} must be a string`);
    }
    if (CAMPOS_NUMERICO_OU_TEXTO.has(campo) && typeof valor === "object") {
      throw new ValidationError(campo, `campo ${campo} tem tipo invalido`);
    }
    if (CAMPOS_NUMERICOS.has(campo)) {
      // O handler aplica `Number(...)` em page e amountByPage: texto livre
      // viraria `page=NaN` na URL do gateway.
      requireNumber(params, campo, { min: 1 });
      continue;
    }
    if (CAMPOS_LISTA.has(campo)) {
      if (!Array.isArray(valor)) {
        throw new ValidationError(campo, `campo ${campo} must be a list`);
      }
      if (valor.length > 100) {
        throw new ValidationError(campo, `${campo} accepts up to 100 items`);
      }
      continue;
    }
    if (typeof valor === "object") {
      throw new ValidationError(campo, `campo ${campo} tem tipo invalido`);
    }
  }

  for (const [campo, regra] of Object.entries(regrasDe(action))) {
    // page/amountByPage chegam como numero do front (ja conferidos acima): a
    // regra de formato vale para o texto do numero.
    const alvo =
      CAMPOS_NUMERICOS.has(campo) && typeof params[campo] === "number"
        ? { [campo]: String(params[campo]) }
        : params;
    if (regra.exigido) requireString(alvo, campo, regra.opcoes);
    else validarOpcional(alvo, campo, regra.opcoes);
  }
}

/**
 * `optionalString` de `_shared/validate.ts` so confere o tipo: a regra 054
 * fecha formato e tamanho, e a checagem tem de valer para o valor enviado.
 */
function validarOpcional(
  params: Record<string, unknown>,
  campo: string,
  opcoes: Regra["opcoes"] = {},
): void {
  const valor = optionalString(params, campo);
  if (valor === undefined || !opcoes) return;
  if (opcoes.minLength !== undefined && valor.length < opcoes.minLength) {
    throw new ValidationError(
      campo,
      `${campo} must have at least ${opcoes.minLength} characters`,
    );
  }
  if (opcoes.maxLength !== undefined && valor.length > opcoes.maxLength) {
    throw new ValidationError(
      campo,
      `${campo} accepts up to ${opcoes.maxLength} characters`,
    );
  }
  if (opcoes.pattern && !opcoes.pattern.test(valor)) {
    throw new ValidationError(campo, `${campo} has an invalid format`);
  }
}

function parseCnpjRemetente(params: Record<string, unknown>): void {
  if (params.cnpjRemetente === undefined) return;
  requireString(params, "cnpjRemetente", { minLength: 11, maxLength: 20 });
}

/**
 * O corpo do recebimento vai inteiro para a RTE: sem limite, um cliente
 * autenticado empurra megabytes pelo gateway e pelo log de erro.
 */
function parseBodyDeComprovante(params: Record<string, unknown>): void {
  const body = params.body;
  if (body !== undefined) {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new ValidationError("body", "body must be an object");
    }
    const tamanho = JSON.stringify(body).length;
    if (tamanho > 256 * 1024) {
      throw new ValidationError("body", "body exceeds 256 KB");
    }
  }

  const protocols = params.protocols;
  if (protocols === undefined) return;
  if (!Array.isArray(protocols) || protocols.length === 0) {
    throw new ValidationError(
      "protocols",
      "protocols must be a non-empty list",
    );
  }
  if (protocols.length > 100) {
    throw new ValidationError("protocols", "protocols accepts up to 100 items");
  }
  protocols.forEach((protocolo, indice) => {
    if (typeof protocolo !== "string" || protocolo.trim() === "") {
      throw new ValidationError(
        `protocols[${indice}]`,
        "protocol must be a non-empty string",
      );
    }
    if (protocolo.length > 64) {
      throw new ValidationError(
        `protocols[${indice}]`,
        "protocol exceeds 64 characters",
      );
    }
  });
}

function parseRepeticaoDeComprovante(params: Record<string, unknown>): void {
  if (params.limite !== undefined) {
    requireNumber(params, "limite", { min: 1, max: 200 });
  }

  const ids = params.entregaIds;
  if (ids === undefined) return;
  if (!Array.isArray(ids)) {
    throw new ValidationError("entregaIds", "entregaIds must be a list");
  }
  if (ids.length > 200) {
    throw new ValidationError(
      "entregaIds",
      "entregaIds accepts up to 200 items",
    );
  }
  ids.forEach((id, indice) => {
    if (typeof id !== "string") {
      throw new ValidationError(
        `entregaIds[${indice}]`,
        "delivery id must be a string",
      );
    }
    requireUuid(`entregaIds[${indice}]`, id);
  });
}

function requireUuid(campo: string, valor: string): void {
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(valor)) {
    throw new ValidationError(campo, `${campo} must be a uuid`);
  }
}

interface Regra {
  exigido?: boolean;
  opcoes?: { minLength?: number; maxLength?: number; pattern?: RegExp };
}

const CEP = /^\d{5}-?\d{3}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

const RODAPE = {
  page: { opcoes: { minLength: 1, maxLength: 10, pattern: /^\d+$/ } },
  amountByPage: {
    opcoes: { minLength: 1, maxLength: 10, pattern: /^\d+$/ },
  },
} satisfies Record<string, Regra>;

const REGRAS: Record<string, Record<string, Regra>> = {
  track: {
    nfNumero: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
  },
  "track-batch": {
    startDate: { exigido: true, opcoes: { pattern: DATA } },
    endDate: { exigido: true, opcoes: { pattern: DATA } },
    ...RODAPE,
  },
  "track-batch-paginated": {
    startDate: { exigido: true, opcoes: { pattern: DATA } },
    endDate: { exigido: true, opcoes: { pattern: DATA } },
    ...RODAPE,
  },
  "track-batch-by-params": {
    nfNumero: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
    ...RODAPE,
  },
  "scan-tracking": {
    startDate: { opcoes: { pattern: DATA } },
    endDate: { opcoes: { pattern: DATA } },
    operationType: { opcoes: { maxLength: 40 } },
    ...RODAPE,
  },
  "tracking-steps": {
    nfNumero: { opcoes: { maxLength: 20 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
  },
  "track-batch-by-occurrence": {
    startDate: { exigido: true, opcoes: { pattern: DATA } },
    endDate: { exigido: true, opcoes: { pattern: DATA } },
    ...RODAPE,
  },
  "delivery-proof": {
    nfNumero: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
  },
  "delivery-proof-hq": {
    nfNumero: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
  },
  "delivery-info": {
    nfNumero: { opcoes: { maxLength: 20 } },
    protocolNumber: { opcoes: { maxLength: 40 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
  },
  "delivery-receipt-by-protocols": {},
  "comprovantes-pendentes": { ...RODAPE },
  "validar-comprovante": {
    entregaId: { exigido: true, opcoes: { minLength: 36, maxLength: 36 } },
  },
  "occurrence-receipt": {
    billOfLadingId: { opcoes: { maxLength: 20 } },
    occurrenceCode: { opcoes: { maxLength: 10 } },
  },
  "occurrence-receipt-list": {
    billOfLadingId: { opcoes: { maxLength: 20 } },
    occurrenceCode: { opcoes: { maxLength: 10 } },
  },
  "occurrence-receipt-image": {
    billOfLadingId: { opcoes: { maxLength: 20 } },
    occurrenceCode: { opcoes: { maxLength: 10 } },
  },
  orders: {
    startDate: { exigido: true, opcoes: { pattern: DATA } },
    endDate: { exigido: true, opcoes: { pattern: DATA } },
    invoiceNumber: { opcoes: { maxLength: 20 } },
    cTeNumber: { opcoes: { maxLength: 20 } },
    ...RODAPE,
  },
  quotation: {
    cepOrigem: { exigido: true, opcoes: { pattern: CEP } },
    cepDestino: { exigido: true, opcoes: { pattern: CEP } },
    documentoDestinatario: { opcoes: { maxLength: 20 } },
    ncm: { opcoes: { maxLength: 10 } },
  },
  deadline: {
    cepOrigem: { exigido: true, opcoes: { pattern: CEP } },
    cepDestino: { exigido: true, opcoes: { pattern: CEP } },
  },
};

/** Acoes de rastreio, coleta e ocorrencias cobertas pela etapa 054. */
const ACOES_COM_REGRA = new Set(Object.keys(REGRAS));

/** Acoes com checagem propria, sem tabela de campos. */
const ACOES_EXTRAS = new Set([
  "delivery-receipt-batch",
  "retry-comprovantes",
  "delivery-receipt-by-protocols",
]);

function regrasDe(action: string): Record<string, Regra> {
  return REGRAS[action] ?? {};
}

/** Campos que cada acao aceita — o handler le so estes. */
const camposPermitidos = new Set<string>([
  "nfNumero",
  "protocolNumber",
  "cTeNumber",
  "invoiceKey",
  "startDate",
  "endDate",
  "operationType",
  "page",
  "amountByPage",
  "billOfLadingId",
  "occurrenceCode",
  "loadImageContent",
  "removeImageUrlExpire",
  "entregaId",
  "limite",
  "entregaIds",
  "body",
  "protocols",
  "customerType",
  "invoiceNumber",
  "cepOrigem",
  "cepDestino",
  "documentoDestinatario",
  "originCityId",
  "destinationCityId",
  "peso",
  "volumes",
  "valorMercadoria",
  "packs",
  "ncm",
  "cnpjRemetente",
  "cnpjs",
]);

const CAMPOS_NUMERICOS = new Set([
  "page",
  "amountByPage",
  "limite",
  "customerType",
]);

/** Datas, textos e ids que o handler repassa ao gateway como string. */
const CAMPOS_TEXTO = new Set([
  "nfNumero",
  "protocolNumber",
  "cTeNumber",
  "invoiceKey",
  "startDate",
  "endDate",
  "operationType",
  "occurrenceCode",
  "entregaId",
  "cepOrigem",
  "cepDestino",
  "documentoDestinatario",
  "invoiceNumber",
  "ncm",
  "cnpjRemetente",
]);

/** Numero que o front manda como texto (`"123"`) ou como numero. */
const CAMPOS_NUMERICO_OU_TEXTO = new Set([
  "originCityId",
  "destinationCityId",
  "peso",
  "volumes",
  "valorMercadoria",
]);

const CAMPOS_LISTA = new Set(["protocols", "entregaIds", "packs", "cnpjs"]);

export const _interno = { ACOES_COM_REGRA, camposPermitidos };
