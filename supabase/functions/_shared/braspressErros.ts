/**
 * Etapa 030 do PLANO_BRASPRESS: a API devolve o erro no corpo como
 * `{ statusCode, message, dateTime, errorList }` (ver
 * `ANALISE_EXAUSTIVA_API_BRASPRESS.md` §4.5). A mensagem crua nao serve para o
 * operador: "Authentication failed" nao diz que a senha esta errada e um 400
 * generico esconde qual campo a Braspress recusou.
 *
 * Aqui o corpo do erro vira uma frase em portugues com o motivo e o que fazer.
 * Sem `Deno.*` de proposito - o vitest importa direto.
 */

export interface ErroDaTransportadora {
  readonly code: string;
  readonly message: string;
  readonly carrierCode?: string;
}

/** Trechos conhecidos da doc (§5.2) -> o que o operador precisa ouvir. */
const TRADUCOES: ReadonlyArray<readonly [string, string]> = [
  [
    "authentication failed",
    "A Braspress recusou o usuario e a senha configurados - confira as secrets BRASPRESS_USER e BRASPRESS_PASS",
  ],
  [
    "unauthorized",
    "A Braspress recusou o usuario e a senha configurados - confira as secrets BRASPRESS_USER e BRASPRESS_PASS",
  ],
  [
    "cnpj nao cadastrado",
    "O CNPJ informado nao esta cadastrado como cliente Braspress - cadastre-o antes de cotar",
  ],
  [
    "cep origem invalido",
    "O CEP de origem nao existe - confira o CEP do remetente",
  ],
  [
    "cep destino sem cobertura",
    "A Braspress nao atende o CEP de destino - use outra transportadora para esta entrega",
  ],
  [
    "peso excede limite",
    "O peso informado passa do limite aceito pela Braspress neste modal",
  ],
];

/** Minusculas, sem acento e com espaco simples - o mesmo criterio do resto do repo. */
function normalizar(bruto: string): string {
  return bruto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/["'`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function objeto(json: unknown): Record<string, unknown> | null {
  if (json && typeof json === "object" && !Array.isArray(json)) {
    return json as Record<string, unknown>;
  }
  return null;
}

/** A `errorList` da doc e `string[] | null`; corpo de gateway pode trazer objeto. */
function detalhesDaLista(bruto: unknown): string[] {
  if (!Array.isArray(bruto)) return [];
  const textos: string[] = [];
  for (const item of bruto) {
    if (typeof item === "string" && item.trim()) {
      textos.push(item.trim());
      continue;
    }
    const campos = objeto(item);
    const texto = campos
      ? campos.message ?? campos.descricao ?? campos.mensagem
      : undefined;
    if (typeof texto === "string" && texto.trim()) textos.push(texto.trim());
  }
  return textos;
}

/** Status HTTP -> codigo do contrato comum, para a tela colorir do jeito certo. */
export function codigoDoStatus(status: number | undefined): string {
  if (status === 401 || status === 403) return "credencial_recusada";
  if (status === 400 || status === 422) return "payload_invalido";
  if (status === 429) return "limite_excedido";
  if (status !== undefined && status >= 500) return "transportadora_indisponivel";
  return "transportadora_recusou";
}

/**
 * Corpo de erro da Braspress -> erro do contrato comum. Devolve `null` quando o
 * corpo nao tem nada de erro (200 com `message` de sucesso, por exemplo), para
 * o adaptador nao transformar resposta boa em falha.
 */
export function interpretarErroBraspress(
  json: unknown,
  httpStatus?: number,
): ErroDaTransportadora | null {
  const campos = objeto(json);
  if (!campos) return null;

  const statusDoCorpo = Number(campos.statusCode);
  const bruto = Number.isFinite(statusDoCorpo) ? statusDoCorpo : httpStatus;
  // 2xx não é erro: um corpo de sucesso com `statusCode: 200` (ou o HTTP 200
  // repassado aqui) não pode virar falha na mão do adaptador.
  const status =
    bruto !== undefined && (bruto < 200 || bruto >= 300) ? bruto : undefined;
  const mensagemCrua =
    typeof campos.message === "string" ? campos.message.trim() : "";
  const detalhes = detalhesDaLista(campos.errorList);

  const tudo = normalizar([mensagemCrua, ...detalhes].join(" | "));
  const traduzida = TRADUCOES.find(([trecho]) => tudo.includes(trecho));

  if (!mensagemCrua && detalhes.length === 0 && status === undefined) {
    return null;
  }

  let mensagem: string;
  if (traduzida) {
    const extras = detalhes.filter(
      (item) => !normalizar(item).includes(traduzida[0]),
    );
    mensagem =
      extras.length > 0
        ? `${traduzida[1]}; detalhes da Braspress: ${extras.join("; ")}`
        : traduzida[1];
  } else if (mensagemCrua && detalhes.length > 0) {
    mensagem = `${mensagemCrua}; detalhes da Braspress: ${detalhes.join("; ")}`;
  } else if (mensagemCrua) {
    mensagem = mensagemCrua;
  } else if (detalhes.length > 0) {
    mensagem = detalhes.join("; ");
  } else {
    mensagem = `A Braspress respondeu ${status} sem dizer o motivo`;
  }

  return {
    code: codigoDoStatus(status),
    message: mensagem,
    ...(status !== undefined ? { carrierCode: String(status) } : {}),
  };
}