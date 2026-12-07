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
 * `total-express` e `frota` ainda não têm edge nem API neste repositório
 * (medido em 2026-12-09: nenhum `supabase/functions/*total*`, `*frota*`).
 * Ficam registrados sem operação para o gateway responder "não faz esta
 * operação" com o nome certo, em vez de "transportadora desconhecida": quem
 * abrir a tela vê que a transportadora existe e que a integração dela ainda não
 * foi instalada. Trocar por adaptador nativo não muda o contrato do gateway.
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
  totalExpressAdapter,
  frotaAdapter,
];
