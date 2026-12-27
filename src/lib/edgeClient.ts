/**
 * Cliente tipado de edge function (etapa 082 do
 * `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`).
 *
 * O `supabase.functions.invoke` resume qualquer recusa em um erro generico cujo
 * `message` e "Edge Function returned a non-2xx status code". O corpo que a
 * funcao escreveu — `{ code, message, fields, version, requestId }` do
 * `_shared/contracts/errors.ts` — fica em `error.context`, sem ninguem ler. O
 * resultado na tela: o operador ve "erro inesperado" e nao sabe qual campo
 * corrigir, e o suporte nao recebe o `requestId` que liga a ocorrencia ao log.
 *
 * `invokeEdge` faz tres coisas, todas no mesmo ponto:
 * 1. le o corpo do erro (o envelope de contrato, o legado `{ error }` ou texto
 *    puro) e monta um `EdgeContractError` com `code`, `fields` e `requestId`;
 * 2. traduz o envelope de sucesso `{ data, version, requestId }` para o valor
 *    que o chamador espera — hoje quase nenhuma edge usa esse envelope, entao
 *    resposta ja "crua" passa intacta;
 * 3. opcionalmente valida entrada e saida com um schema, para o erro de
 *    contrato aparecer no chamador e nao numa tela vazia mais adiante.
 *
 * Nada aqui depende de `zod`: o schema e `{ safeParse }`, a mesma interface que
 * o zod ja expoe, para o cliente aceitar qualquer validador do projeto.
 */
import { supabase } from "@/integrations/supabase/client";

/** Item de `fields` no envelope de erro da edge. */
export interface EdgeFieldError {
  path: string;
  code: string;
  message: string;
}

/** Validacao minima — o que o zod e qualquer validador compativel ja expoem. */
export interface EdgeSchema<T> {
  safeParse(dados: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: {
          issues: ReadonlyArray<{
            path: ReadonlyArray<string | number>;
            message: string;
            code?: string;
          }>;
        };
      };
}

/** Erro tipado de uma chamada de edge function. */
export class EdgeContractError extends Error {
  /** Codigo do catalogo (`VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`...). */
  readonly code: string;
  /** Status HTTP da resposta (`0` quando a chamada nem chegou ao servidor). */
  readonly status: number;
  /** Campos recusados, prontos para o formulario marcar. */
  readonly fields: EdgeFieldError[];
  /** Id da requisicao na edge — o mesmo que aparece no log. */
  readonly requestId: string | null;
  /** Versao do contrato que respondeu (`v1`). */
  readonly version: string | null;
  /** Segundos que o servidor pediu para esperar (cabecalho `Retry-After`). */
  readonly retryAfter: number | null;

  constructor(init: {
    message: string;
    code?: string;
    status?: number;
    fields?: EdgeFieldError[];
    requestId?: string | null;
    version?: string | null;
    retryAfter?: number | null;
    cause?: unknown;
  }) {
    super(init.message);
    this.name = "EdgeContractError";
    this.code = init.code ?? "INTERNAL_ERROR";
    this.status = init.status ?? 0;
    this.fields = init.fields ?? [];
    this.requestId = init.requestId ?? null;
    this.version = init.version ?? null;
    this.retryAfter = init.retryAfter ?? null;
    if (init.cause !== undefined)
      (this as { cause?: unknown }).cause = init.cause;
  }

  /** Resumo curto para o campo `description` do toast. */
  get resumo(): string {
    if (this.fields.length === 0) return this.message;
    const campos = this.fields.map((f) => `${f.path}: ${f.message}`).join("; ");
    return `${this.message} (${campos})`;
  }
}

/** Envelope de sucesso que `_shared/contracts/respond.ts` escreve. */
function desembrulhar(dados: unknown): unknown {
  if (
    dados &&
    typeof dados === "object" &&
    "data" in dados &&
    "version" in dados &&
    Object.keys(dados).length <= 3
  ) {
    return (dados as { data: unknown }).data;
  }
  return dados;
}

function camposDoCorpo(corpo: unknown): EdgeFieldError[] {
  const bruto = (corpo as { fields?: unknown } | null)?.fields;
  if (!Array.isArray(bruto)) return [];
  return bruto
    .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
    .map((f) => ({
      path: String(f.path ?? ""),
      code: String(f.code ?? "invalid"),
      message: String(f.message ?? "Valor invalido"),
    }));
}

/** Codigo de catalogo para um status HTTP sem `code` no corpo. */
const CODIGO_POR_STATUS: Record<number, string> = {
  400: "INTERNAL_ERROR",
  401: "UNAUTHORIZED",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "VALIDATION_FAILED",
  429: "RATE_LIMITED",
};

function codigoDoStatus(status: number): string {
  if (status >= 500) return "UPSTREAM_ERROR";
  return CODIGO_POR_STATUS[status] ?? "INTERNAL_ERROR";
}

/** Texto que a edge escreveu, na ordem em que as edges o escrevem. */
function textoDoCorpo(corpo: unknown): string {
  if (typeof corpo === "string") return corpo.trim();
  const objeto = (corpo ?? {}) as Record<string, unknown>;
  for (const chave of ["message", "error"]) {
    const valor = objeto[chave];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
  }
  return "";
}

/**
 * Monta o `EdgeContractError` a partir do corpo que a edge devolveu.
 * Aceita o envelope de contrato, o legado `{ error, field, message }` das
 * edges escritas antes do `withContract` e uma string solta.
 */
export function erroDeCorpo(
  corpo: unknown,
  status: number,
  contexto: {
    requestId?: string | null;
    version?: string | null;
    retryAfter?: number | null;
  } = {},
): EdgeContractError {
  const objeto = (corpo ?? {}) as Record<string, unknown>;
  const texto = textoDoCorpo(corpo);
  const campos = camposDoCorpo(corpo);

  const campoLegado = objeto.field;
  if (campos.length === 0 && typeof campoLegado === "string" && campoLegado) {
    campos.push({
      path: campoLegado,
      code: "invalid",
      message: texto || "Valor invalido",
    });
  }

  const doCorpo = typeof objeto.code === "string" ? objeto.code : "";
  const padrao =
    status === 0
      ? "Nao foi possivel falar com o servidor. Verifique a conexao."
      : `A funcao respondeu ${status}.`;

  return new EdgeContractError({
    message: texto || padrao,
    code: doCorpo || codigoDoStatus(status),
    status,
    fields: campos,
    requestId:
      (typeof objeto.requestId === "string" ? objeto.requestId : null) ??
      contexto.requestId ??
      null,
    version:
      (typeof objeto.version === "string" ? objeto.version : null) ??
      contexto.version ??
      null,
    retryAfter: contexto.retryAfter ?? null,
  });
}

async function lerErro(erro: unknown): Promise<EdgeContractError> {
  const contexto = (erro as { context?: unknown } | null)?.context;
  if (contexto instanceof Response) {
    const retryAfterBruto = contexto.headers.get("retry-after");
    const retryAfter = retryAfterBruto ? Number(retryAfterBruto) : null;
    let corpo: unknown = null;
    try {
      corpo = await contexto.clone().json();
    } catch {
      try {
        corpo = await contexto.clone().text();
      } catch {
        corpo = null;
      }
    }
    return erroDeCorpo(corpo, contexto.status, {
      requestId: contexto.headers.get("x-request-id"),
      version: contexto.headers.get("x-contract-version"),
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : null,
    });
  }
  const mensagem =
    (erro as Error | null)?.message ?? "Falha ao chamar a funcao";
  return new EdgeContractError({ message: mensagem, cause: erro });
}

function erroDeValidacao<T>(
  esquema: string,
  falha: Extract<ReturnType<EdgeSchema<T>["safeParse"]>, { success: false }>,
): EdgeContractError {
  return new EdgeContractError({
    message: `Os dados de ${esquema} nao correspondem ao contrato.`,
    code: "VALIDATION_FAILED",
    status: 0,
    fields: falha.error.issues.map((i) => ({
      path: i.path.join("."),
      code: i.code ?? "invalid",
      message: i.message,
    })),
  });
}

export interface OpcoesDeInvocacao<TEntrada, TSaida> {
  /** Cabecalhos extras (o `Authorization` costuma vir do cliente supabase). */
  headers?: Record<string, string>;
  /** Verbo HTTP. Padrao `POST`; `GET` para funcoes de leitura como `health`. */
  method?: "GET" | "POST";
  /** Valida o corpo que vai. Falha antes de gastar a chamada. */
  entrada?: EdgeSchema<TEntrada>;
  /** Valida a resposta. Falha com `VALIDATION_FAILED` em vez de tela vazia. */
  saida?: EdgeSchema<TSaida>;
}

/**
 * Chama a edge function e devolve o corpo ja validado.
 *
 * Em caso de recusa, lanca `EdgeContractError` com `code`, `fields` e
 * `requestId` — o chamador decide entre mostrar o campo errado ou um toast.
 */
export async function invokeEdge<TSaida = any, TEntrada = unknown>(
  nome: string,
  corpo?: TEntrada,
  opcoes: OpcoesDeInvocacao<TEntrada, TSaida> = {},
): Promise<TSaida> {
  let envio: unknown = corpo ?? {};
  if (opcoes.entrada) {
    const analise = opcoes.entrada.safeParse(envio);
    if (!analise.success) throw erroDeValidacao(nome, analise);
    envio = analise.data;
  }

  let resultado;
  try {
    resultado = await supabase.functions.invoke(nome, {
      // GET com corpo faz o fetch lancar antes de sair do navegador.
      ...(opcoes.method === "GET"
        ? {}
        : { body: envio as Record<string, unknown> }),
      ...(opcoes.method ? { method: opcoes.method } : {}),
      ...(opcoes.headers ? { headers: opcoes.headers } : {}),
    });
  } catch (erro) {
    throw await lerErro(erro);
  }

  const { data, error } = resultado;
  if (error) throw await lerErro(error);

  const saida = desembrulhar(data);
  if (opcoes.saida) {
    const analise = opcoes.saida.safeParse(saida);
    if (!analise.success) throw erroDeValidacao(nome, analise);
    return analise.data;
  }
  return saida as TSaida;
}

/** `true` quando o erro veio do contrato (e nao de rede ou bug do chamador). */
export function ehErroDeContrato(erro: unknown): erro is EdgeContractError {
  return erro instanceof EdgeContractError;
}
