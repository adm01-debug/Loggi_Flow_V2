import { lerFila, removerDaFila, type OperacaoPendente } from "./filaPendencias";

/**
 * Reenvio da fila de operacoes feitas sem conexao. O aviso, a tela de
 * pendencias e a gravacao ja existiam; o reenvio (o "ponto unico de
 * reconexao" citado na tela) nunca foi escrito, entao a operacao ficava no
 * aparelho para sempre. Aqui fica a regra de reenvio.
 *
 * Lista fechada de tabelas: entidade desconhecida NAO vira escrita arbitraria,
 * a operacao continua na fila e aparece em /pendencias como falha.
 */
const TABELAS_REENVIAVEIS = new Set(["ocorrencias", "coletas"]);

/** Disparado pelo botao "Reenviar agora" de /pendencias. */
export const EVENTO_DRENAR = "loggi:drenar-fila";

interface ResultadoEscrita {
  error: { message?: string } | null;
  count?: number | null;
}

interface Filtro extends PromiseLike<ResultadoEscrita> {
  eq(coluna: string, valor: string | number): Filtro;
}

interface Tabela {
  insert(dados: Record<string, unknown>): PromiseLike<ResultadoEscrita>;
  update(
    dados: Record<string, unknown>,
    opcoes?: { count: "exact" },
  ): Filtro;
  delete(): Filtro;
}

export interface ClienteDaFila {
  from(tabela: string): Tabela;
}

export interface ResumoDreno {
  enviadas: number;
  falhas: number;
  restantes: number;
}

function comoId(valor: unknown): string | null {
  if (typeof valor === "string") return valor;
  if (typeof valor === "number") return String(valor);
  return null;
}

/** Separa `id` dos outros campos; update/delete precisam do id. */
function separarId(dados: unknown): {
  id: string | null;
  campos: Record<string, unknown>;
} {
  if (!dados || typeof dados !== "object") return { id: null, campos: {} };
  const { id, ...campos } = dados as Record<string, unknown>;
  return { id: comoId(id), campos };
}

/** Reenvia uma operacao. Devolve true so quando o servidor confirmou. */
async function reenviar(
  cliente: ClienteDaFila,
  operacao: OperacaoPendente,
): Promise<boolean> {
  if (!TABELAS_REENVIAVEIS.has(operacao.entity)) return false;

  const tabela = cliente.from(operacao.entity);
  const { id, campos } = separarId(operacao.data);

  if (operacao.type === "create") {
    const { error } = await tabela.insert(campos);
    return !error;
  }
  if (!id) return false;
  if (operacao.type === "update") {
    const guarda = operacao.guarda;
    if (!guarda) {
      const { error } = await tabela.update(campos).eq("id", id);
      return !error;
    }
    // Com guarda, "sem erro" nao basta: o filtro da versao pode nao casar
    // nenhuma linha, e ai o servidor devolve sucesso sem ter gravado nada.
    // Zero linhas = o registro mudou desde que o aparelho ficou offline:
    // falha de proposito, para a operacao seguir visivel em /pendencias.
    const { error, count } = await tabela
      .update(campos, { count: "exact" })
      .eq("id", id)
      .eq(guarda.coluna, guarda.valor);
    return !error && (count ?? 0) > 0;
  }
  const { error } = await tabela.delete().eq("id", id);
  return !error;
}

/**
 * Percorre a fila em ordem (mais antiga primeiro) e remove do aparelho o que
 * o servidor confirmou. Falha continua na fila, sem perder o que o usuario
 * digitou.
 */
export async function drenarFila(
  cliente: ClienteDaFila,
): Promise<ResumoDreno> {
  const operacoes = lerFila().sort((a, b) => a.timestamp - b.timestamp);
  let enviadas = 0;
  let falhas = 0;

  for (const operacao of operacoes) {
    let confirmada = false;
    try {
      confirmada = await reenviar(cliente, operacao);
    } catch {
      confirmada = false;
    }
    if (confirmada) {
      removerDaFila(operacao.id);
      enviadas += 1;
    } else {
      falhas += 1;
    }
  }

  return { enviadas, falhas, restantes: lerFila().length };
}