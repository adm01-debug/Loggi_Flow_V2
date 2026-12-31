/**
 * Estado compartilhado do Melhor Envio (extraído de `useMelhorEnvio.tsx`).
 *
 * Todas as instâncias do hook compartilham um único health check: sem isto, N
 * componentes usando `useMelhorEnvio()` disparavam N chamadas simultâneas à
 * edge function. A flag vive no módulo (não no componente) e é publicada por
 * `useSyncExternalStore`, e o resultado persiste em `sessionStorage` para não
 * refazer o teste a cada navegação.
 */
import { assertCircuitoFechado } from "@/lib/circuitoAberto";
import { invokeEdge } from "@/lib/edgeClient";

const CHAVE_SESSAO = "me-available";

/** Chave fixa do health check. Era atribuída durante o render a uma variável de
 * módulo (`_healthCheckQueryKey`), o que o React proíbe — e era sempre o mesmo
 * valor: o React Query já deduplica pela chave. */
export const CHAVE_SAUDE = ["me-health"];

const cacheInicial = (() => {
  if (typeof window === "undefined") return { fetched: false, ok: false };
  try {
    const guardado = window.sessionStorage.getItem(CHAVE_SESSAO);
    return { fetched: true, ok: guardado !== "false" };
  } catch {
    return { fetched: false, ok: false };
  }
})();

let meDisponivel = cacheInicial.ok;

/** `true` quando o `sessionStorage` pôde ser lido na carga do módulo. O health
 * check só dispara nesse caso — sem storage legível, a primeira chamada tomava
 * 500 e o usuário via erro antes de usar a tela. */
export const SESSAO_LEGIVEL = cacheInicial.fetched;

const assinantes = new Set<() => void>();
const notificar = () => assinantes.forEach((s: () => void) => s());

function gravarSessao(ok: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CHAVE_SESSAO, ok ? "true" : "false");
  } catch {
    // Aba privada com storage bloqueado: segue em memória.
  }
}

/** Atualiza a flag e notifica todas as instâncias do hook. */
export function setMeAvailable(ok: boolean) {
  meDisponivel = ok;
  gravarSessao(ok);
  notificar();
}

export function subscribe(fn: () => void) {
  assinantes.add(fn);
  return () => assinantes.delete(fn);
}

export function getSnapshot() {
  return meDisponivel;
}

/** E106: a edge recusa compra sem `valor`; o teto é conferido lá, não na tela. */
export type CompraDeFrete = { orders: string[]; valor: number };

/**
 * Chama a edge `melhor-envio-api`. O ambiente (produção/teste) é decisão do
 * servidor (etapa 008), nunca do corpo da request.
 */
export async function meApi(action: string, params: Record<string, unknown>) {
  const data = await invokeEdge("melhor-envio-api", { action, params });
  assertCircuitoFechado(data, "Melhor Envio");
  if (data?.error) {
    if (
      typeof data.error === "string" &&
      data.error.toLowerCase().includes("melhor_envio_token not configured")
    ) {
      setMeAvailable(false);
      throw new Error(
        "Melhor Envio indisponível: token não configurado no Supabase.",
      );
    }
    throw new Error(data.error);
  }
  return data;
}
