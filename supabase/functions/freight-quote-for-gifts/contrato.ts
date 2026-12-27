/**
 * `freight-quote-for-gifts` — lado Loggi do contrato de cotação de frete que o
 * Promo Gifts V4 chama (`docs/frete/contrato-cotacao-loggi.md` no repo do
 * Gifts; quem chama é a edge `freight-quote` de lá).
 *
 * Esta função NÃO calcula frete: valida o pedido, converte para a entrada do
 * `smart-carrier-selection` (UF pelo CEP, peso somado dos volumes) e traduz a
 * resposta dele para o formato do contrato. Puro de propósito (nada de
 * `https://` nem `Deno.serve`): o teste roda em vitest com dependências falsas.
 */
import { ufDoCep } from "../_shared/coberturaEstados.ts";
import { corsResponse } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";

/**
 * Formatos, teto e `dataExiste` vem de `./limites.ts` e sao reexportados aqui
 * para quem ja importava deste arquivo (o spec do vitest, `contract.test.ts`).
 * O `contract.ts` importa `./limites.ts` DIRETO, e nao este arquivo: medido,
 * importar daqui arrastava `_shared/logger.ts` (`export enum LogLevel`) e
 * quebrava `npm run openapi:check`, que le o contrato com o Node em modo
 * strip-only. Constante de limite com um dono so, sem copia em dois arquivos.
 */
import { CEP, DATA_ISO, dataExiste, MAX_VOLUMES } from "./limites.ts";
export { CEP, DATA_ISO, dataExiste, MAX_VOLUMES };
export const TEMPO_LIMITE_PADRAO_MS = 7_500;

export type CodigoDeErro =
  | "invalid_request"
  | "unauthorized"
  | "rate_limited"
  | "carrier_error"
  | "carrier_timeout";

export interface VolumeDoPedido {
  height_cm: number;
  width_cm: number;
  length_cm: number;
  weight_g: number;
}

export interface PedidoDoGifts {
  origin_cep: string;
  destination_cep: string;
  declared_value_brl: number;
  volumes: VolumeDoPedido[];
  ready_date?: string;
}

/** Entrada que o `smart-carrier-selection` já aceita (parse.ts + body). */
export interface EntradaDoMotor {
  estado_destino: string;
  peso_kg: number;
  cep_destino: string;
  valor_nf: number;
}

export interface OpcaoDoContrato {
  carrier: string;
  service: string;
  price_brl: number;
  transit_business_days: number;
  option_id: string;
}

export interface CotacaoDoContrato {
  quote_id: string;
  options: OpcaoDoContrato[];
  computed_at: string;
}

export interface DependenciasDaCotacao {
  /** Valor de `GIFTS_FREIGHT_SERVICE_KEY`; ausente = ninguém entra (fail-closed). */
  chaveEsperada: string | undefined;
  /** Limite de 60 pedidos/minuto do contrato. */
  limitar: (req: Request) => Promise<{ allowed: boolean }>;
  /** Chama o `smart-carrier-selection` existente. */
  selecionar: (
    entrada: EntradaDoMotor,
    sinal: AbortSignal,
  ) => Promise<Response>;
  /**
   * Contrato de entrada (`contract.ts`): devolve a resposta de recusa ja no
   * envelope unico (422 `VALIDATION_FAILED` com `fields[].path`) ou `null`
   * quando o corpo passa. Vem de fora porque o schema importa
   * `https://deno.land/x/zod` e ESTE arquivo tambem roda no vitest, que nao
   * resolve especificador do Deno — medido: nenhum spec de `tests/` importa um
   * `contract.ts`, e a config do vitest nao tem alias para `deno.land`.
   *
   * OBRIGATORIO de proposito: como opcional, tirar o schema do `index.ts`
   * passava despercebido (o codigo caia no `validarPedido` e voltava a
   * responder 400), e nenhum teste via. Agora `deno check` recusa o handler sem
   * contrato de entrada.
   */
  validarCorpo: (corpo: unknown) => Response | null;
  requestId: string;
  agora?: () => Date;
  tempoLimiteMs?: number;
}

function json(requestId: string, status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json", "X-Request-Id": requestId },
  });
}

export function erroDoContrato(
  requestId: string,
  status: number,
  error: CodigoDeErro,
  message: string,
): Response {
  return json(requestId, status, { error, message, request_id: requestId });
}

/**
 * Compara a chave em tempo constante: os dois lados viram SHA-256 (mesmo
 * tamanho sempre), então nem o conteúdo nem o comprimento vazam pelo tempo.
 */
export async function chaveConfere(
  recebida: string | null,
  esperada: string | undefined,
): Promise<boolean> {
  if (!esperada || !recebida) return false;
  const codificar = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", codificar.encode(recebida)),
    crypto.subtle.digest("SHA-256", codificar.encode(esperada)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diferenca = 0;
  for (let i = 0; i < x.length; i++) diferenca |= x[i] ^ y[i];
  return diferenca === 0;
}

const positivo = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0;

export type ResultadoDaValidacao =
  { ok: true; pedido: PedidoDoGifts } | { ok: false; message: string };

/**
 * Mesmas regras do `RequestSchema` da edge `freight-quote` do Gifts.
 *
 * Em producao o `contract.ts` ja recusou este mesmo conjunto antes daqui
 * (`responderCotacao` chama `deps.validarCorpo` primeiro), entao os ramos
 * `{ ok: false }` sao inalcancaveis la. Ficam porque e esta funcao que estreita
 * `unknown` para `PedidoDoGifts` — a tipagem do resto do arquivo depende dela —
 * e porque no vitest, sem o schema do Deno, ela continua sendo a unica recusa.
 */
export function validarPedido(corpo: unknown): ResultadoDaValidacao {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    return { ok: false, message: "o corpo precisa ser um objeto JSON" };
  }
  const d = corpo as Record<string, unknown>;
  for (const campo of ["origin_cep", "destination_cep"] as const) {
    if (typeof d[campo] !== "string" || !CEP.test(d[campo] as string)) {
      return {
        ok: false,
        message: `${campo}: o CEP deve estar no formato 00000-000`,
      };
    }
  }
  if (!positivo(d.declared_value_brl)) {
    return {
      ok: false,
      message: "declared_value_brl: deve ser maior que zero",
    };
  }
  if (!Array.isArray(d.volumes) || d.volumes.length === 0) {
    return { ok: false, message: "volumes: precisa de ao menos um item" };
  }
  if (d.volumes.length > MAX_VOLUMES) {
    return { ok: false, message: `volumes: no máximo ${MAX_VOLUMES} itens` };
  }
  const volumes: VolumeDoPedido[] = [];
  for (const [i, bruto] of d.volumes.entries()) {
    const v = (bruto ?? {}) as Record<string, unknown>;
    for (const medida of ["height_cm", "width_cm", "length_cm"] as const) {
      if (!positivo(v[medida])) {
        return {
          ok: false,
          message: `volumes.${i}.${medida}: deve ser maior que zero`,
        };
      }
    }
    if (!positivo(v.weight_g) || !Number.isInteger(v.weight_g)) {
      return {
        ok: false,
        message: `volumes.${i}.weight_g: deve ser inteiro maior que zero (gramas)`,
      };
    }
    volumes.push({
      height_cm: v.height_cm as number,
      width_cm: v.width_cm as number,
      length_cm: v.length_cm as number,
      weight_g: v.weight_g as number,
    });
  }
  if (d.ready_date !== undefined) {
    if (
      typeof d.ready_date !== "string" ||
      !DATA_ISO.test(d.ready_date) ||
      !dataExiste(d.ready_date)
    ) {
      return {
        ok: false,
        message: "ready_date: deve ser uma data AAAA-MM-DD que existe",
      };
    }
  }
  return {
    ok: true,
    pedido: {
      origin_cep: d.origin_cep as string,
      destination_cep: d.destination_cep as string,
      declared_value_brl: d.declared_value_brl as number,
      volumes,
      ready_date: d.ready_date as string | undefined,
    },
  };
}

/**
 * Pedido do Gifts -> entrada do motor. O motor cota por UF de destino e peso
 * total; medidas e CEP de origem não entram na conta dele hoje (a origem é a
 * configurada nas credenciais de cada transportadora).
 */
export function paraEntradaDoMotor(
  pedido: PedidoDoGifts,
): EntradaDoMotor | null {
  const uf = ufDoCep(pedido.destination_cep);
  if (!uf) return null;
  const pesoG = pedido.volumes.reduce((soma, v) => soma + v.weight_g, 0);
  return {
    estado_destino: uf,
    peso_kg: pesoG / 1000,
    cep_destino: pedido.destination_cep.replace(/\D/g, ""),
    valor_nf: pedido.declared_value_brl,
  };
}

interface RecomendacaoDoMotor {
  id?: unknown;
  nome?: unknown;
  valorTotal?: unknown;
  prazoDias?: unknown;
  fonte?: unknown;
}

/**
 * Resposta do `smart-carrier-selection` -> opções do contrato. Opção sem preço
 * positivo ou sem prazo é descartada: o contrato exige `price_brl > 0` e o
 * Gifts recusaria a cotação inteira por causa de uma linha ruim.
 */
export function paraOpcoesDoContrato(corpo: unknown): OpcaoDoContrato[] {
  const recs = (corpo as { recommendations?: unknown })?.recommendations;
  if (!Array.isArray(recs)) return [];
  const opcoes: OpcaoDoContrato[] = [];
  for (const bruto of recs as RecomendacaoDoMotor[]) {
    const preco = Number(bruto?.valorTotal);
    const prazo = Number(bruto?.prazoDias);
    const nome = typeof bruto?.nome === "string" ? bruto.nome.trim() : "";
    const id = typeof bruto?.id === "string" ? bruto.id : "";
    if (!nome || !id || !Number.isFinite(preco) || preco <= 0) continue;
    if (!Number.isFinite(prazo) || prazo < 0) continue;
    const real = bruto.fonte === "real";
    opcoes.push({
      carrier: nome,
      service: real ? "Cotação na transportadora" : "Tabela de frete",
      price_brl: Math.round(preco * 100) / 100,
      transit_business_days: Math.ceil(prazo),
      option_id: `${id}-${real ? "real" : "tabela"}`,
    });
  }
  return opcoes;
}

export async function responderCotacao(
  req: Request,
  deps: DependenciasDaCotacao,
): Promise<Response> {
  const { requestId } = deps;
  // Preflight do navegador antes de saber que o metodo e POST: sem isso o
  // chamador do front recebe "Use POST" como se fosse erro de negocio.
  if (req.method === "OPTIONS") return corsResponse(req);

  if (req.method !== "POST") {
    return erroDoContrato(
      requestId,
      400,
      "invalid_request",
      "Use POST para cotar o frete.",
    );
  }

  if (!deps.chaveEsperada) {
    log.error("freight-quote-for-gifts: GIFTS_FREIGHT_SERVICE_KEY ausente", {
      requestId,
    });
  }
  if (
    !(await chaveConfere(req.headers.get("x-service-key"), deps.chaveEsperada))
  ) {
    return erroDoContrato(
      requestId,
      401,
      "unauthorized",
      "x-service-key ausente ou inválida.",
    );
  }

  const limite = await deps.limitar(req);
  if (!limite.allowed) {
    return erroDoContrato(
      requestId,
      429,
      "rate_limited",
      "Mais de 60 cotações por minuto. Tente de novo em instantes.",
    );
  }

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return erroDoContrato(
      requestId,
      400,
      "invalid_request",
      "O corpo do pedido não é JSON válido.",
    );
  }
  // Contrato de entrada DEPOIS da chave de servico e do limite de taxa: quem
  // nao prova identidade recebe 401, nao um 422 que confirmaria o formato
  // esperado. Nao ha adaptador de versao nesta funcao para valer antes.
  const recusaDeContrato = deps.validarCorpo(corpo);
  if (recusaDeContrato) return recusaDeContrato;
  const validado = validarPedido(corpo);
  if (!validado.ok) {
    return erroDoContrato(requestId, 400, "invalid_request", validado.message);
  }
  const entrada = paraEntradaDoMotor(validado.pedido);
  if (!entrada) {
    return erroDoContrato(
      requestId,
      400,
      "invalid_request",
      "destination_cep: o CEP não corresponde a nenhum estado",
    );
  }

  let resposta: Response;
  try {
    resposta = await deps.selecionar(
      entrada,
      AbortSignal.timeout(deps.tempoLimiteMs ?? TEMPO_LIMITE_PADRAO_MS),
    );
  } catch (err) {
    // DOMException nem sempre herda de Error (jsdom): confere só o nome.
    const nome = (err as { name?: unknown } | null)?.name;
    const estourou = nome === "TimeoutError" || nome === "AbortError";
    log.error("freight-quote-for-gifts: falha ao chamar o motor", {
      requestId,
      estourou,
      erro: err instanceof Error ? err.message : String(err),
    });
    return estourou
      ? erroDoContrato(
          requestId,
          504,
          "carrier_timeout",
          "A cotação não respondeu a tempo.",
        )
      : erroDoContrato(
          requestId,
          502,
          "carrier_error",
          "A cotação de frete falhou.",
        );
  }

  if (!resposta.ok) {
    log.error("freight-quote-for-gifts: motor respondeu com erro", {
      requestId,
      status: resposta.status,
    });
    return erroDoContrato(
      requestId,
      502,
      "carrier_error",
      "A cotação de frete falhou.",
    );
  }

  let corpoDoMotor: unknown;
  try {
    corpoDoMotor = await resposta.json();
  } catch {
    return erroDoContrato(
      requestId,
      502,
      "carrier_error",
      "A cotação de frete falhou.",
    );
  }

  const options = paraOpcoesDoContrato(corpoDoMotor);
  if (options.length === 0) {
    log.warn("freight-quote-for-gifts: nenhuma opção com preço", {
      requestId,
      estado_destino: entrada.estado_destino,
      peso_kg: entrada.peso_kg,
    });
    return erroDoContrato(
      requestId,
      502,
      "carrier_error",
      "Nenhuma transportadora devolveu preço para este destino e peso.",
    );
  }

  const cotacao: CotacaoDoContrato = {
    quote_id: `q_${requestId}`,
    options,
    computed_at: (deps.agora?.() ?? new Date()).toISOString(),
  };
  log.info("freight-quote-for-gifts: cotação ok", {
    requestId,
    opcoes: options.length,
  });
  return json(requestId, 200, cotacao);
}
