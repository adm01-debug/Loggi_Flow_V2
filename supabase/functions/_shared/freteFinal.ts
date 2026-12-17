// Decisão da edge `frete-final-apurar`: valida o pedido da tela antes de chamar
// `public.loggi_apurar_frete_final`.
//
// Por que existe: medido no snapshot do banco ao vivo em 2026-12-17
// (`docs/contexto/supabase/snapshot.json`), a RPC tem EXECUTE só para
// `service_role`. Chamada direto do navegador, com o papel `authenticated`, ela
// devolve `permission denied` — a tela não conseguiria apurar frete nenhum.
//
// Aqui fica só a validação, sem rede e sem banco, para o teste cobrir as bordas.

export interface ChamadaApuracao {
  rpc: "loggi_apurar_frete_final";
  args: {
    p_entrega_id: string;
    p_frete_real: number;
    p_frete_estimado?: number;
  };
}

export type DecisaoApuracao =
  { ok: true; chamada: ChamadaApuracao } | { ok: false; erro: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Teto de sanidade: nenhum frete de uma entrega passa de R$ 1.000.000. A RPC já
// recusa negativo; aqui o limite superior evita que um dedo errado grave um
// valor absurdo em `entregas.valor_frete`, que alimenta todo relatório de custo.
const TETO = 1_000_000;

function dinheiro(valor: unknown): number | null {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return null;
  if (valor < 0 || valor > TETO) return null;
  return Math.round(valor * 100) / 100;
}

/**
 * Traduz o corpo do pedido na chamada da RPC.
 * FAIL-CLOSED: qualquer campo fora do formato derruba a apuração inteira.
 */
export function decidirApuracao(
  corpo: Record<string, unknown>,
): DecisaoApuracao {
  const entregaId = corpo.entrega_id;
  if (typeof entregaId !== "string" || !UUID.test(entregaId)) {
    return { ok: false, erro: "ENTREGA_ID_INVALIDO" };
  }

  const freteReal = dinheiro(corpo.frete_real);
  if (freteReal === null) return { ok: false, erro: "FRETE_REAL_INVALIDO" };

  const args: ChamadaApuracao["args"] = {
    p_entrega_id: entregaId,
    p_frete_real: freteReal,
  };

  // `frete_estimado` é opcional: ausente ou nulo deixa a RPC manter o que já
  // está gravado (`coalesce(p_frete_estimado, frete_estimado)`).
  if (corpo.frete_estimado !== undefined && corpo.frete_estimado !== null) {
    const estimado = dinheiro(corpo.frete_estimado);
    if (estimado === null) {
      return { ok: false, erro: "FRETE_ESTIMADO_INVALIDO" };
    }
    args.p_frete_estimado = estimado;
  }

  return { ok: true, chamada: { rpc: "loggi_apurar_frete_final", args } };
}
