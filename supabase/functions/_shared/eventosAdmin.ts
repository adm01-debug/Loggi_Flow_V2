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
  | "reprocessar_inbox"
  | "testar_rota";

export interface ChamadaRpc {
  /** Nome da função no schema `public`. */
  rpc: string;
  /** Argumentos nomeados, do jeito que o PostgREST espera. */
  args: Record<string, string | number>;
}

export type Decisao =
  { ok: true; chamada: ChamadaRpc } | { ok: false; erro: string };

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// `evento_destinos.nome` é a PK do cadastro e a FK de `outbox_entregas.destino`.
// Não há CHECK no banco sobre o formato, então o limite aqui é de sanidade: um
// nome curto, sem espaço, para não virar filtro aberto na consulta.
export const DESTINO = /^[a-z][a-z0-9_.-]{1,62}$/; // o cadastro usa `sistema.fila`

const ACOES: readonly AcaoEventos[] = [
  "reenfileirar",
  "reenviar_janela",
  "reprocessar_entrada",
  "reprocessar_inbox",
  "testar_rota",
];

/** Como este sistema assina os eventos que publica. */
const ORIGEM_LOGGI = "loggi_flow";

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

  if (acao === "testar_rota") {
    const destino = corpo.destino;
    if (typeof destino !== "string" || !DESTINO.test(destino)) {
      return { ok: false, erro: "DESTINO_INVALIDO" };
    }
    return {
      ok: true,
      chamada: {
        rpc: "eventos_rota_testar",
        args: { p_origem: ORIGEM_LOGGI, p_destino: destino },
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

// ---------------------------------------------------------------------------
// Leitura dos painéis
//
// Medido em 2026-12-17 no snapshot do banco ao vivo
// (`docs/contexto/supabase/snapshot.json`): `evento_destinos`, `evento_inbox`,
// `evento_publicacao_falha`, `outbox` e `outbox_entregas` têm RLS habilitada e
// **zero policies**, e o único grant de tabela é para `service_role`. A view
// `evento_fila_saude` também só tem grant para `service_role`. Resultado: com o
// papel `authenticated` o PostgREST recusa toda leitura — a tela do barramento
// mostraria erro de permissão em todos os painéis.
//
// Por isso a leitura passa pela mesma function das ações: `service_role` do lado
// do servidor, papel `admin` exigido na entrada. Alternativa seria abrir policy
// de SELECT para admin nas cinco tabelas — DDL em produção, decisão do dono, e
// mais superfície exposta ao navegador do que esta ponte.

/** Painéis que a tela de barramento sabe pedir. */
export type LeituraEventos =
  "fila" | "entregas" | "entradas" | "falhas" | "destinos" | "rotas";

export interface ConsultaLeitura {
  /** Tabela ou view no schema `public`. */
  de: string;
  /** Lista de colunas do jeito que o PostgREST espera. */
  colunas: string;
  ordem: { coluna: string; ascendente: boolean } | null;
  limite: number;
  /** Filtro `.in("status", …)`, só para `entregas`. */
  statusEm: string[] | null;
  /** Filtro `.is("processado_em", null)`, só para `entradas`. */
  somenteNaoProcessado: boolean;
}

export type DecisaoLeitura =
  { ok: true; consulta: ConsultaLeitura } | { ok: false; erro: string };

const LEITURAS: readonly LeituraEventos[] = [
  "fila",
  "entregas",
  "entradas",
  "falhas",
  "destinos",
  "rotas",
];

/** Status válidos de `outbox_entregas` — fail-closed contra filtro inventado. */
export const STATUS_VALIDOS: readonly string[] = [
  "pendente",
  "enviando",
  "erro",
  "morto",
  "entregue",
];

/** Reconhece o painel pedido; devolve `null` para qualquer outra coisa. */
export function leituraAceita(valor: unknown): LeituraEventos | null {
  if (typeof valor !== "string") return null;
  return (LEITURAS as readonly string[]).includes(valor)
    ? (valor as LeituraEventos)
    : null;
}

function limiteAceito(bruto: unknown, padrao: number): number | null {
  const limite = bruto === undefined ? padrao : Number(bruto);
  if (!Number.isInteger(limite) || limite < 1 || limite > 500) return null;
  return limite;
}

/** Traduz o painel pedido na consulta que a function executa com `service_role`. */
export function decidirLeitura(corpo: Record<string, unknown>): DecisaoLeitura {
  const leitura = leituraAceita(corpo.acao);
  if (!leitura) return { ok: false, erro: "LEITURA_DESCONHECIDA" };

  if (leitura === "fila") {
    return {
      ok: true,
      consulta: {
        de: "evento_fila_saude",
        colunas:
          "destino, ativo, pendentes, com_erro, mortos, sem_destino, idade_minutos",
        ordem: null,
        limite: 200,
        statusEm: null,
        somenteNaoProcessado: false,
      },
    };
  }

  if (leitura === "entregas") {
    const bruto = corpo.status;
    const status =
      bruto === undefined ? ["pendente", "enviando", "erro", "morto"] : bruto;
    if (
      !Array.isArray(status) ||
      status.length === 0 ||
      !status.every((s) => typeof s === "string" && STATUS_VALIDOS.includes(s))
    ) {
      return { ok: false, erro: "STATUS_INVALIDO" };
    }
    const limite = limiteAceito(corpo.limite, 200);
    if (limite === null) return { ok: false, erro: "LIMITE_INVALIDO" };
    return {
      ok: true,
      consulta: {
        de: "outbox_entregas",
        colunas:
          "evento_id, destino, status, tentativas, proxima_tentativa_em, ultimo_erro, entregue_em, outbox!outbox_entregas_evento_id_fkey(tipo, origem, ocorrido_em)",
        ordem: { coluna: "proxima_tentativa_em", ascendente: true },
        limite,
        statusEm: status as string[],
        somenteNaoProcessado: false,
      },
    };
  }

  if (leitura === "entradas") {
    const limite = limiteAceito(corpo.limite, 200);
    if (limite === null) return { ok: false, erro: "LIMITE_INVALIDO" };
    return {
      ok: true,
      consulta: {
        de: "evento_inbox",
        colunas: "evento_id, tipo, origem, ocorrido_em, recebido_em",
        ordem: { coluna: "recebido_em", ascendente: true },
        limite,
        statusEm: null,
        somenteNaoProcessado: true,
      },
    };
  }

  if (leitura === "falhas") {
    const limite = limiteAceito(corpo.limite, 100);
    if (limite === null) return { ok: false, erro: "LIMITE_INVALIDO" };
    return {
      ok: true,
      consulta: {
        de: "evento_publicacao_falha",
        colunas:
          "id, evento_id, tipo, chave_negocio, origem, motivo, criado_em",
        ordem: { coluna: "criado_em", ascendente: false },
        limite,
        statusEm: null,
        somenteNaoProcessado: false,
      },
    };
  }

  if (leitura === "rotas") {
    return {
      ok: true,
      consulta: {
        de: "evento_rota_saude",
        colunas:
          "destino, ativo, situacao, ultimo_teste_em, ultimo_teste_erro, ultima_entrega_real_em",
        ordem: { coluna: "destino", ascendente: true },
        limite: 200,
        statusEm: null,
        somenteNaoProcessado: false,
      },
    };
  }

  // destinos: o cadastro é pequeno e a tela usa a lista inteira nos seletores.
  // `segredo_env` e `nome_chave` são NOMES de variável/chave, nunca o valor.
  return {
    ok: true,
    consulta: {
      de: "evento_destinos",
      colunas:
        "nome, url, tipos, ativo, max_tentativas, segredo_env, nome_chave",
      ordem: { coluna: "nome", ascendente: true },
      limite: 200,
      statusEm: null,
      somenteNaoProcessado: false,
    },
  };
}
