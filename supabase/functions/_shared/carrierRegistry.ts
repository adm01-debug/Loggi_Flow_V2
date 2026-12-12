// Registro de adaptadores do `carrier-gateway` (etapa 026).
//
// Enquanto as etapas 027+ não escrevem adaptadores nativos, cada transportadora
// com edge própria entra por um adaptador de repasse: o gateway fala o contrato
// da etapa 025 e a `invokeFunction` leva o corpo até a edge que já funciona
// hoje. Assim o front pode migrar para o gateway antes de as APIs serem
// encapsuladas, sem duas versões de cada chamada.
//
// O corpo enviado a cada edge não é inventado aqui: as ações abaixo são as que
// existem de fato em `rodonaves-api` (`case "..."`), `lalamove-api`
// (`ALLOWED_PATHS`/`ALLOWED_METHODS` em `parse.ts`) e `melhor-envio-api`
// (`case "..."`).
import {
  defineCarrierAdapter,
  type CarrierAdapter,
  type CarrierHandler,
  type CarrierOperation,
  type CarrierSlug,
} from "./carrierAdapter.ts";
import { invokeFunction } from "./invokeFunction.ts";
import { createRestCarrierAdapter } from "./genericRestCarrierAdapter.ts";
import {
  cubagemEmMetros,
  documentoOuCep,
  somenteDigitos,
  validarCep,
  validarCnpj,
  validarCpf,
} from "./documentoBr.ts";

type CorpoBuilder = (input: unknown) => Record<string, unknown>;

interface ProxyDefinition {
  slug: CarrierSlug;
  label: string;
  edge: string;
  routes: Partial<Record<CarrierOperation, CorpoBuilder>>;
}

function corpo(input: unknown): Record<string, unknown> {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return { ...(input as Record<string, unknown>) };
  }
  return {};
}

/** Id de pedido vindo do chamador: só passa se casar com o formato da edge. */
function idDoPedido(input: unknown, campo: string): string {
  const valor = corpo(input)[campo];
  if (typeof valor === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(valor)) {
    return valor;
  }
  const erro = new Error(`payload sem ${campo} válido`);
  (erro as Error & { code?: string }).code = "pedido_sem_id";
  throw erro;
}

/**
 * Adaptador de repasse: traduz operação do contrato em corpo da edge atual.
 * Falha de transporte vira exceção com `code` e `status`, que o `execute` do
 * contrato transforma em envelope (nunca em resposta de formato diferente).
 */
export function createProxyAdapter(def: ProxyDefinition): CarrierAdapter {
  const operations = Object.keys(def.routes) as CarrierOperation[];
  const handlers: Partial<Record<CarrierOperation, CarrierHandler>> = {};

  for (const operation of operations) {
    const build = def.routes[operation];
    if (!build) continue;
    handlers[operation] = async (input, context) => {
      const resultado = await invokeFunction(def.edge, build(input), {
        timeoutMs: context.timeoutMs,
      });
      if (!resultado.ok) {
        const erro = new Error(resultado.error) as Error & {
          code?: string;
          status?: number;
          detail?: unknown;
        };
        erro.code = resultado.reason === "timeout"
          ? "tempo_esgotado"
          : "transportadora_indisponivel";
        if (resultado.status !== undefined) erro.status = resultado.status;
        if (resultado.data !== undefined) erro.detail = resultado.data;
        throw erro;
      }
      return { data: resultado.data, raw: resultado.data };
    };
  }

  return defineCarrierAdapter({
    slug: def.slug,
    label: def.label,
    operations,
    handlers,
  });
}

export const rodonavesAdapter = createProxyAdapter({
  slug: "rodonaves",
  label: "Rodonaves",
  edge: "rodonaves-api",
  routes: {
    quote: (i) => ({ ...corpo(i), action: "quotation" }),
    book: (i) => ({ ...corpo(i), action: "pickup-create-by-quotation" }),
    pickup: (i) => ({ ...corpo(i), action: "pickup-create" }),
    track: (i) => ({ ...corpo(i), action: "track" }),
    proof: (i) => ({ ...corpo(i), action: "delivery-proof" }),
    cancel: (i) => ({ ...corpo(i), action: "pickup-cancel" }),
    coverage: (i) => ({ ...corpo(i), action: "check-coverage" }),
  },
});

export const lalamoveAdapter = createProxyAdapter({
  slug: "lalamove",
  label: "Lalamove",
  edge: "lalamove-api",
  routes: {
    quote: (i) => ({ ...corpo(i), path: "/quotations", method: "POST" }),
    book: (i) => ({ ...corpo(i), path: "/orders", method: "POST" }),
    track: (i) => ({
      ...corpo(i),
      path: `/orders/${idDoPedido(i, "orderId")}`,
      method: "GET",
    }),
    cancel: (i) => ({
      ...corpo(i),
      path: `/orders/${idDoPedido(i, "orderId")}/cancel`,
      method: "PUT",
    }),
  },
});

export const melhorEnvioAdapter = createProxyAdapter({
  slug: "melhor-envio",
  label: "Melhor Envio",
  edge: "melhor-envio-api",
  routes: {
    quote: (i) => ({ action: "calcularFrete", params: corpo(i) }),
    book: (i) => ({ action: "comprarFretes", params: corpo(i) }),
    track: (i) => ({ action: "rastrearEnvios", params: corpo(i) }),
    cancel: (i) => ({ action: "cancelarEtiquetas", params: corpo(i) }),
  },
});

/**
 * Receita para uma transportadora nova com API REST simples (Basic/Bearer/
 * header fixo + JSON) — pedido de 2026-12-11 para o sistema aceitar qualquer
 * transportadora sem edge function nova. Ver `genericRestCarrierAdapter.ts`
 * para o contrato completo. Nenhum destes passos mexe em `carrier-gateway` ou
 * em `index.ts`: o gateway já expõe a transportadora assim que ela entra em
 * `DEFAULT_CARRIER_ADAPTERS`, mais abaixo.
 *
 * 1. `carrierAdapter.ts`: acrescentar o slug em `CarrierSlug`.
 * 2. `carrierRetry.ts`: o compilador vai pedir um perfil em
 *    `PERFIS_RETENTATIVA` para o slug novo — escolher por quão cara/instável é
 *    a chamada (ver o comentário da constante).
 * 3. `carrierCredentials.ts`: acrescentar as chaves de `Deno.env` em
 *    `SEGREDOS_POR_TRANSPORTADORA`, para a tela mostrar "configurado".
 * 4. Aqui: `createRestCarrierAdapter({ slug, label, baseUrlEnv, auth, env,
 *    operations })` e acrescentar o resultado em `DEFAULT_CARRIER_ADAPTERS`.
 *
 * Exemplo (não ligado — só documentação; a transportadora real nasce em uma
 * PR própria, com a credencial já liberada pelo dono):
 *
 * ```ts
 * export const exemploAdapter = createRestCarrierAdapter({
 *   slug: "exemplo",
 *   label: "Exemplo Transportes",
 *   baseUrlEnv: "EXEMPLO_BASE_URL",
 *   auth: { type: "basic", userEnv: "EXEMPLO_USER", passEnv: "EXEMPLO_PASS" },
 *   env: Deno.env.toObject(),
 *   operations: {
 *     quote: { method: "POST", path: () => "/v1/cotacao", body: corpo },
 *     track: { method: "GET", path: (i) => `/v1/rastreio/${idDoPedido(i, "pedidoId")}` },
 *   },
 * });
 * ```
 *
 * Transportadora com fluxo fora do padrão REST simples (SOAP, assinatura
 * própria, paginação exótica) continua escrevendo um adaptador dedicado como
 * os de Rodonaves/Lalamove acima. `createRestCarrierAdapter` fica disponível
 * em `./genericRestCarrierAdapter.ts` para quando a transportadora real for
 * acrescentada (import só nessa PR, para não sobrar import sem uso aqui).
 */

/**
 * Braspress — primeira transportadora real usando `createRestCarrierAdapter`
 * (decisão registrada em 2026-12-11,
 * `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`, Fase 1–3).
 *
 * Cobre só `quote` e `track`: é tudo que a API oficial da Braspress expõe
 * (cotação e rastreio v1/v2/v3); coleta, comprovante e fatura continuam por
 * canal manual (ADR da etapa 018, ainda não escrito).
 *
 * `BRASPRESS_BASE_URL`/`BRASPRESS_USER`/`BRASPRESS_PASS` são secrets de edge —
 * nenhum valor fixo no código (corrige o achado B1 da auditoria do MCP
 * enviado: token de produção hard-coded). Sem a secret configurada, o
 * adaptador falha com `credencial_ausente` antes de qualquer chamada de rede;
 * é o estado esperado até o dono trocar a senha exposta (etapa 001) e cadastrar
 * a nova no Supabase (etapa 006).
 */
type DenoEnvGlobal = { env: { get(chave: string): string | undefined } };

/**
 * Leitura preguiçosa do ambiente, mesmo padrão de `invokeFunction.ts:readEnv`.
 * `createRestCarrierAdapter` guarda o `env` recebido e só lê as chaves dentro
 * do handler (em tempo de chamada); um `Proxy` aqui faz essa leitura cair
 * sempre em `globalThis.Deno` no momento da chamada, não no import do módulo —
 * necessário porque `Deno` não existe no vitest antes do `beforeEach` rodar
 * (`tests/contracts/carrier-suite-comum.spec.ts` só o define lá, via
 * `vi.stubGlobal`, depois que este módulo já foi importado).
 */
const BRASPRESS_ENV: Record<string, string | undefined> = new Proxy(
  {},
  {
    get: (_alvo, chave: string) =>
      (globalThis as { Deno?: DenoEnvGlobal }).Deno?.env.get(chave),
  },
) as Record<string, string | undefined>;

function erroPayloadInvalido(mensagem: string): Error & { code: string } {
  const erro = new Error(mensagem) as Error & { code: string };
  erro.code = "payload_invalido";
  return erro;
}

interface BraspressCubagem {
  comprimento: number;
  largura: number;
  altura: number;
  volumes: number;
  /** `cm` quando a medida vem do cadastro de caixa do Loggi Flow (etapa 023). */
  unidade?: "cm" | "m";
}

interface BraspressCotacaoInput {
  cnpjRemetente?: unknown;
  cnpjDestinatario?: unknown;
  modal?: "R" | "A";
  // Payload vem de um `Record<string, unknown>` não confiável (corpo da
  // requisição) — a validação de verdade acontece em tempo de execução logo
  // abaixo; o tipo aqui só documenta o formato esperado.
  tipoFrete?: unknown;
  cepOrigem?: unknown;
  cepDestino?: unknown;
  vlrMercadoria?: unknown;
  peso?: unknown;
  volumes?: unknown;
  cubagem?: BraspressCubagem[];
  cnpjConsignado?: unknown;
}

/**
 * Corpo de `/v1/cotacao/calcular/json` — valida localmente o que a API
 * recusaria de qualquer forma (etapas 024/026/027), para não gastar uma
 * chamada de rede com um pedido já sabido inválido.
 *
 * Documento com dígito verificador errado, CEP de 7 dígitos, cubagem fora de
 * unidade e soma de volumes divergente do total são os erros que a API devolve
 * como "payload inválido" genérico — aqui cada um vira mensagem em português
 * que o operador entende.
 */
function corpoCotacaoBraspress(input: unknown): Record<string, unknown> {
  const dados = corpo(input) as BraspressCotacaoInput;
  if (!dados.cubagem || dados.cubagem.length === 0) {
    throw erroPayloadInvalido("cotação braspress exige ao menos um item de cubagem");
  }

  const documento = (valor: unknown, campo: string): string => {
    const digitos = documentoOuCep(valor, somenteDigitos(valor).length === 11 ? 11 : 14);
    if (!validarCnpj(digitos) && !validarCpf(digitos)) {
      throw erroPayloadInvalido(`${campo} inválido: confira o dígito verificador`);
    }
    return digitos;
  };
  const cep = (valor: unknown, campo: string): string => {
    const digitos = documentoOuCep(valor, 8);
    if (!validarCep(digitos)) {
      throw erroPayloadInvalido(`${campo} inválido: informe os 8 dígitos do CEP`);
    }
    return digitos;
  };

  const tipoFrete = Number(dados.tipoFrete);
  if (!Number.isFinite(tipoFrete) || ![1, 2, 3].includes(tipoFrete)) {
    throw erroPayloadInvalido("tipoFrete deve ser 1 (CIF), 2 (FOB) ou 3 (consignado)");
  }

  const cubagem = cubagemEmMetros(dados.cubagem);
  if (cubagem.some((item) => item.comprimento === 0 || item.largura === 0 || item.altura === 0)) {
    throw erroPayloadInvalido("cubagem exige comprimento, largura e altura maiores que zero");
  }
  const volumesDaCubagem = cubagem.reduce((total, item) => total + item.volumes, 0);
  const volumesInformados = Number(dados.volumes);
  if (Number.isFinite(volumesInformados) && volumesInformados > 0 && volumesInformados !== volumesDaCubagem) {
    throw erroPayloadInvalido(
      `soma dos volumes da cubagem (${volumesDaCubagem}) diverge do total informado (${volumesInformados})`,
    );
  }

  const corpoFinal: Record<string, unknown> = {
    cnpjRemetente: documento(dados.cnpjRemetente, "CNPJ do remetente"),
    // FOB (2) e consignado (3) só são aceitos com destinatário identificado:
    // sem documento a Braspress recusa depois da chamada (etapa 026).
    cnpjDestinatario: documento(
      dados.cnpjDestinatario,
      tipoFrete === 1 ? "documento do destinatário" : "documento do destinatário (exigido em FOB/consignado)",
    ),
    modal: dados.modal ?? "R",
    tipoFrete: String(tipoFrete),
    cepOrigem: cep(dados.cepOrigem, "CEP de origem"),
    cepDestino: cep(dados.cepDestino, "CEP de destino"),
    vlrMercadoria: dados.vlrMercadoria,
    peso: dados.peso,
    volumes: Number.isFinite(volumesInformados) && volumesInformados > 0
      ? volumesInformados
      : volumesDaCubagem,
    cubagem,
  };
  if (tipoFrete === 3) {
    if (!dados.cnpjConsignado) {
      throw erroPayloadInvalido("frete consignado (tipoFrete 3) exige cnpjConsignado");
    }
    corpoFinal.cnpjConsignado = documento(dados.cnpjConsignado, "CNPJ do consignado");
  }
  return corpoFinal;
}

/**
 * Caminho de `/v3/tracking/...` — por NF quando o chamador manda `notaFiscal`,
 * por número de pedido quando manda `numeroPedido` (contrato único `track` do
 * gateway cobrindo as duas consultas oficiais).
 */
function caminhoTrackBraspress(input: unknown): string {
  const dados = corpo(input);
  const cnpj = documentoOuCep(dados.cnpj ?? dados.cnpjRemetente, 14);
  if (!validarCnpj(cnpj)) {
    throw erroPayloadInvalido("rastreio braspress exige CNPJ do tomador válido (14 dígitos)");
  }
  const notaFiscal = dados.notaFiscal;
  if (typeof notaFiscal === "string" || typeof notaFiscal === "number") {
    return `/v3/tracking/byNf/${cnpj}/${encodeURIComponent(String(notaFiscal))}/json`;
  }
  const numeroPedido = dados.numeroPedido;
  if (typeof numeroPedido === "string" || typeof numeroPedido === "number") {
    return `/v3/tracking/byNumPedido/${cnpj}/${encodeURIComponent(String(numeroPedido))}/json`;
  }
  throw erroPayloadInvalido("rastreio braspress exige notaFiscal ou numeroPedido");
}

export const braspressAdapter = createRestCarrierAdapter({
  slug: "braspress",
  label: "Braspress",
  baseUrlEnv: "BRASPRESS_BASE_URL",
  auth: { type: "basic", userEnv: "BRASPRESS_USER", passEnv: "BRASPRESS_PASS" },
  env: BRASPRESS_ENV,
  operations: {
    quote: {
      method: "POST",
      path: () => "/v1/cotacao/calcular/json",
      body: corpoCotacaoBraspress,
    },
    track: {
      method: "GET",
      path: caminhoTrackBraspress,
    },
  },
});

/**
 * `total-express` e `frota` ainda não têm edge nem API neste repositório
 * (medido em 2026-12-09: nenhum `supabase/functions/*total*`, `*frota*`).
 * Ficam registrados sem operação para o gateway responder "não faz esta
 * operação" com o nome certo, em vez de "transportadora desconhecida": quem
 * abrir a tela vê que a transportadora existe e que a integração dela ainda não
 * foi instalada. Trocar por adaptador nativo não muda o contrato do gateway —
 * pode usar `createRestCarrierAdapter` (acima) assim que vier a credencial.
 */
export const totalExpressAdapter = defineCarrierAdapter({
  slug: "total-express",
  label: "Total Express",
  operations: [],
  handlers: {},
});

export const frotaAdapter = defineCarrierAdapter({
  slug: "frota",
  label: "Frota própria",
  operations: [],
  handlers: {},
});

/** Registro usado pela function. A ordem é a que a tela mostra. */
export const DEFAULT_CARRIER_ADAPTERS: readonly CarrierAdapter[] = [
  rodonavesAdapter,
  lalamoveAdapter,
  melhorEnvioAdapter,
  braspressAdapter,
  totalExpressAdapter,
  frotaAdapter,
];
