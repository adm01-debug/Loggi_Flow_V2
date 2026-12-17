// Decisão da edge `eventos-admin`: qual RPC do barramento de eventos executar e
// com quais argumentos, a partir do corpo que a tela manda.
//
// Medido antes desta function (docs/contexto/supabase/functions.md): as RPCs
// `eventos_reenfileirar`, `eventos_reenviar_janela` e `eventos_reprocessar_entrada`
// têm EXECUTE só para `service_role` — o navegador não alcança nenhuma delas. Sem
// esta ponte, a fila de entrega da outbox não tinha como ser destravada pela UI:
// só por SQL manual.
//
// Aqui fica apenas a validação, sem rede e sem banco, para o teste cobrir as
// bordas (UUID inválido, janela invertida, destino fora do padrão do cadastro).

/** Ações que a tela de barramento pode pedir. */
export type AcaoEventos =
  | "reenfileirar"
  | "reenviar_janela"
  | "reprocessar_entrada"
  | "reprocessar_inbox";

export interface ChamadaRpc {
  /** Nome da função no schema `public`. */
  rpc: string;
  /** Argumentos nomeados, do jeito que o PostgREST espera. */
  args: Record<string, string | number>;
}

export type Decisao =
  { ok: true; chamada: ChamadaRpc } | { ok: false; erro: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// `evento_destinos.nome` é a PK do cadastro e a FK de `outbox_entregas.destino`.
// Não há CHECK no banco sobre o formato, então o limite aqui é de sanidade: um
// nome curto, sem espaço, para não virar filtro aberto na consulta.
const DESTINO = /^[a-z][a-z0-9_-]{1,62}$/;

const ACOES: readonly AcaoEventos[] = [
  "reenfileirar",
  "reenviar_janela",
  "reprocessar_entrada",
  "reprocessar_inbox",
];

/** Reconhece a ação pedida; devolve `null` para qualquer outra coisa. */
export function acaoAceita(valor: unknown): AcaoEventos | null {
  if (typeof valor !== "string") return null;
  return (ACOES as readonly string[]).includes(valor)
    ? (valor as AcaoEventos)
    : null;
}

function instante(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.length < 10) return null;
  const ms = Date.parse(valor);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/**
 * Traduz o corpo do pedido na chamada de RPC correspondente.
 * FAIL-CLOSED: qualquer campo fora do formato derruba a ação inteira.
 */
export function decidirChamada(corpo: Record<string, unknown>): Decisao {
  const acao = acaoAceita(corpo.acao);
  if (!acao) return { ok: false, erro: "ACAO_DESCONHECIDA" };

  if (acao === "reenfileirar") {
    const eventoId = corpo.evento_id;
    const destino = corpo.destino;
    if (typeof eventoId !== "string" || !UUID.test(eventoId)) {
      return { ok: false, erro: "EVENTO_ID_INVALIDO" };
    }
    if (typeof destino !== "string" || !DESTINO.test(destino)) {
      return { ok: false, erro: "DESTINO_INVALIDO" };
    }
    return {
      ok: true,
      chamada: {
        rpc: "eventos_reenfileirar",
        args: { p_evento_id: eventoId, p_destino: destino },
      },
    };
  }

  if (acao === "reenviar_janela") {
    const destino = corpo.destino;
    if (typeof destino !== "string" || !DESTINO.test(destino)) {
      return { ok: false, erro: "DESTINO_INVALIDO" };
    }
    const de = instante(corpo.de);
    const ate = instante(corpo.ate);
    if (!de || !ate) return { ok: false, erro: "JANELA_INVALIDA" };
    if (Date.parse(de) >= Date.parse(ate)) {
      return { ok: false, erro: "JANELA_INVERTIDA" };
    }
    return {
      ok: true,
      chamada: {
        rpc: "eventos_reenviar_janela",
        args: { p_destino: destino, p_de: de, p_ate: ate },
      },
    };
  }

  if (acao === "reprocessar_entrada") {
    const eventoId = corpo.evento_id;
    if (typeof eventoId !== "string" || !UUID.test(eventoId)) {
      return { ok: false, erro: "EVENTO_ID_INVALIDO" };
    }
    return {
      ok: true,
      chamada: {
        rpc: "eventos_reprocessar_entrada",
        args: { p_evento_id: eventoId },
      },
    };
  }

  // reprocessar_inbox: varre o `evento_inbox` ainda não processado. O limite
  // existe para a varredura não travar a transação; 500 é o teto do cadastro.
  const bruto = corpo.limite;
  const limite = bruto === undefined ? 100 : Number(bruto);
  if (!Number.isInteger(limite) || limite < 1 || limite > 500) {
    return { ok: false, erro: "LIMITE_INVALIDO" };
  }
  return {
    ok: true,
    chamada: { rpc: "loggi_reprocessar_inbox", args: { p_limite: limite } },
  };
}
