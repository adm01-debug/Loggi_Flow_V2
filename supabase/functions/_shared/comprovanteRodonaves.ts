/**
 * Etapa 065 do plano de transportadoras: comprovante da Rodonaves no Storage.
 *
 * O `deliveryreceipt` devolve o comprovante em base64 (`File`/`Image`/
 * `ReceiptImage`). Aqui ele vira bytes + caminho do bucket `documents`, no
 * mesmo padrao do upload manual (`entregas/<arquivo>`). Funcoes puras para
 * poder testar sem Storage nem rede.
 */

export interface RespostaComprovante {
  data?: unknown;
}

export interface ComprovanteDecodificado {
  bytes: Uint8Array;
  extensao: string;
  contentType: string;
}

const CAMPOS_CONTEUDO = [
  "file",
  "File",
  "image",
  "Image",
  "receiptImage",
  "ReceiptImage",
  "imagem",
];

const CAMPOS_NOME = ["fileName", "FileName", "name", "Name", "arquivo"];

function objeto(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object"
    ? (valor as Record<string, unknown>)
    : null;
}

function primeiroTexto(
  dados: Record<string, unknown>,
  campos: string[],
): string | null {
  for (const campo of campos) {
    const valor = dados[campo];
    if (typeof valor === "string" && valor.trim() !== "") return valor.trim();
  }
  return null;
}

/** Aceita "data:image/jpeg;base64,xxx" e base64 puro; URL nao e comprovante. */
export function decodificarComprovante(
  resposta: RespostaComprovante | null | undefined,
): ComprovanteDecodificado | null {
  const dados = objeto(resposta?.data);
  if (!dados) return null;
  const conteudo = primeiroTexto(dados, CAMPOS_CONTEUDO);
  if (!conteudo) return null;
  if (/^https?:\/\//i.test(conteudo)) return null;

  const partes = conteudo.match(/^data:(image\/[a-z+]+);base64,(.*)$/is);
  const contentType = (partes?.[1] ?? "image/jpeg").toLowerCase();
  const base64 = (partes?.[2] ?? conteudo).replace(/\s/g, "");
  if (base64.length < 32) return null;

  try {
    const binario = atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
    return { bytes, extensao: extensaoDe(contentType), contentType };
  } catch {
    return null;
  }
}

function extensaoDe(contentType: string): string {
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  if (contentType.includes("pdf")) return "pdf";
  return "jpg";
}

/** `entregas/<entrega>_<timestamp>.<ext>` — pasta exigida pela policy do bucket. */
export function caminhoDoComprovante(
  entregaId: string,
  extensao: string,
  agora: number = Date.now(),
): string {
  const seguro = entregaId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `entregas/${seguro}_${agora}.${extensao}`;
}

/** Nome do arquivo que a RTE informou, quando informou. */
export function nomeInformado(
  resposta: RespostaComprovante | null | undefined,
): string | null {
  const dados = objeto(resposta?.data);
  return dados ? primeiroTexto(dados, CAMPOS_NOME) : null;
}

const EVENTOS_DE_ENTREGA = ["6", "1"];

/**
 * Etapa 065: baixar o comprovante quando o evento diz que entregou. EventCode
 * 6/1 e StepCode 1 sao entrega concluida no contrato da RTE.
 */
export function eventoIndicaEntrega(evento: {
  eventCode?: string | number | null;
  stepCode?: string | number | null;
}): boolean {
  const codigos = [evento.eventCode, evento.stepCode]
    .filter((valor) => valor !== null && valor !== undefined)
    .map((valor) => String(valor).trim());
  return codigos.some((codigo) => EVENTOS_DE_ENTREGA.includes(codigo));
}

/** Etapa 066: comprovante bloqueado pela RTE nao deve ser tentado de novo hoje. */
export function comprovanteBloqueado(
  resposta: RespostaComprovante | null | undefined,
): boolean {
  const dados = objeto(resposta?.data);
  if (!dados) return false;
  const valor = dados["IsDeliveryReceiptBlocked"] ??
    dados["isDeliveryReceiptBlocked"];
  return valor === true || valor === "true";
}
