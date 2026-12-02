import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerPagination } from "@/hooks/common/useServerPagination";

/**
 * Histórico de execução do motor de regras (`rule_execution_logs`).
 *
 * Quem grava é `useBusinessRuleEngine.executeActions` (um INSERT em lote a cada 2s).
 * Até aqui **nenhuma tela lia a tabela**: regra que falha em produção (e-mail sem
 * destinatário, ação sem implementação) ficava invisível — ficha
 * `docs/pendencias/06-01-motor-regras.md`, item 4.
 *
 * Colunas conferidas no banco oficial (`information_schema.columns`, 2026-12-02):
 * id, rule_id, entity_type, entity_id, trigger_event, conditions_met,
 * actions_executed (jsonb), execution_time_ms, error_message, created_at.
 * **Não existe coluna de sucesso**: o resultado é derivado de `actions_executed`
 * e de `error_message` (ver `interpretarAcoes`).
 *
 * Leitura liberada pela policy `Authenticated users can view rule logs`
 * (SELECT, `auth.uid() IS NOT NULL`) — nada de DDL foi preciso.
 */

/** Falha de uma ação, como o motor grava em `actions_executed.falhas`. */
export interface AcaoFalha {
  type: string;
  error: string;
}

export type ResultadoExecucao = "sucesso" | "parcial" | "falha";

/** Uma execução já interpretada para a tela. */
export interface ExecucaoRegra {
  id: string;
  criadoEm: string;
  /** Nome da regra (vem do join com `business_rules`); `null` se o vínculo não existe mais. */
  regraNome: string | null;
  ruleId: string | null;
  entityType: string;
  entityId: string;
  triggerEvent: string;
  /** Tipos das ações que rodaram de fato. */
  executadas: string[];
  falhas: AcaoFalha[];
  erro: string | null;
  duracaoMs: number | null;
  resultado: ResultadoExecucao;
}

/** "todos" lista tudo; "falhas" só o que deu errado — é o que o dono olha primeiro. */
export type FiltroResultado = "todos" | "falhas";

const COLUNAS =
  "id, rule_id, entity_type, entity_id, trigger_event, conditions_met, actions_executed, execution_time_ms, error_message, created_at, business_rules(name)";

/**
 * Filtro de falha no servidor. O motor grava `actions_executed = { executadas, falhas }`,
 * então "deu erro" é `falhas` diferente de `[]`. Em texto (`->>`) o jsonb de um array vazio
 * é exatamente `[]` (medido: `('{"falhas":[]}'::jsonb ->> 'falhas') = '[]'` é true), e a
 * chave ausente vira NULL — linha de formato antigo (sem `falhas`) fica fora da visão de
 * falhas, como deve: o log antigo descartava o erro e não há como afirmar que falhou.
 */
const CAMINHO_FALHAS = "actions_executed->>falhas";

interface LinhaLog {
  id: string;
  rule_id: string | null;
  entity_type: string;
  entity_id: string;
  trigger_event: string;
  conditions_met: boolean;
  actions_executed: unknown;
  execution_time_ms: number | null;
  error_message: string | null;
  created_at: string;
  business_rules: { name: string } | null;
}

function textoDaFalha(item: unknown): AcaoFalha | null {
  if (typeof item !== "object" || item === null) return null;
  const registro = item as Record<string, unknown>;
  return {
    type: String(registro.type ?? "desconhecida"),
    error: String(registro.error ?? "sem mensagem"),
  };
}

function tipoDaAcao(item: unknown): string {
  if (typeof item !== "object" || item === null) return "desconhecida";
  return String((item as Record<string, unknown>).type ?? "desconhecida");
}

/**
 * Lê `actions_executed` sem supor formato. Hoje o motor grava
 * `{ executadas: [...], falhas: [{ type, error }] }`; o formato anterior era a lista
 * crua das ações da regra, sem distinguir o que rodou — nesse caso só dá para listar
 * os tipos, e `falhas` fica vazia.
 */
export function interpretarAcoes(valor: unknown): {
  executadas: string[];
  falhas: AcaoFalha[];
} {
  if (Array.isArray(valor)) {
    return { executadas: valor.map(tipoDaAcao), falhas: [] };
  }
  if (typeof valor !== "object" || valor === null) {
    return { executadas: [], falhas: [] };
  }
  const registro = valor as Record<string, unknown>;
  const executadas = Array.isArray(registro.executadas)
    ? registro.executadas.map(tipoDaAcao)
    : [];
  const falhas = Array.isArray(registro.falhas)
    ? registro.falhas
        .map(textoDaFalha)
        .filter((item): item is AcaoFalha => item !== null)
    : [];
  return { executadas, falhas };
}

/** Sem coluna de sucesso no banco: o resultado sai das falhas e de `error_message`. */
function classificar(
  executadas: string[],
  falhas: AcaoFalha[],
  erro: string | null,
): ResultadoExecucao {
  if (falhas.length === 0 && !erro) return "sucesso";
  return executadas.length > 0 ? "parcial" : "falha";
}

export function mapearExecucao(linha: LinhaLog): ExecucaoRegra {
  const { executadas, falhas } = interpretarAcoes(linha.actions_executed);
  return {
    id: linha.id,
    criadoEm: linha.created_at,
    regraNome: linha.business_rules?.name ?? null,
    ruleId: linha.rule_id,
    entityType: linha.entity_type,
    entityId: linha.entity_id,
    triggerEvent: linha.trigger_event,
    executadas,
    falhas,
    erro: linha.error_message,
    duracaoMs: linha.execution_time_ms,
    resultado: classificar(executadas, falhas, linha.error_message),
  };
}

export interface ContagensExecucao {
  total: number;
  falhas: number;
}

/**
 * Página do histórico de execução, com filtro de resultado e contagem no servidor.
 *
 * A paginação segue o contrato de `src/hooks/common/useServerPagination.ts`: a página
 * virou faixa `.range(from, to)`, o total vem de `{ count: "exact" }` e a ordenação tem
 * desempate por `id` (sem ele a faixa repete e some linha entre páginas, porque
 * `created_at` repete no INSERT em lote do motor).
 */
export function useRuleExecutionLogs(
  filtro: FiltroResultado = "falhas",
  pageSize = 10,
) {
  const buscarPagina = useCallback(
    async ({ from, to }: { from: number; to: number }) => {
      let query = supabase
        .from("rule_execution_logs")
        .select(COLUNAS, { count: "exact" });
      if (filtro === "falhas") query = query.not(CAMINHO_FALHAS, "eq", "[]");
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      return {
        data: (data ?? []) as unknown as LinhaLog[],
        count,
        error,
      };
    },
    [filtro],
  );

  // O filtro entra na chave: trocar "todos"/"falhas" volta para a página 1.
  const pagina = useServerPagination<LinhaLog>(
    ["rule_execution_logs", { filtro }],
    buscarPagina,
    { pageSize },
  );

  // A contagem da página não serve para o cabeçalho: "N falhas de X execuções" é do
  // conjunto inteiro, e é o número que diz ao dono se o motor está quebrado.
  const {
    data: contagens = { total: 0, falhas: 0 },
    // `contagensFalhou` existe para a tela NAO dizer "nenhuma com falha" quando o que
    // houve foi erro na contagem. Sem isto, o default `{ total: 0, falhas: 0 }` virava
    // um zero tranquilizador no unico numero que o dono le — tela mentindo.
    isError: contagensFalhou,
    refetch: recarregarContagens,
  } = useQuery({
    queryKey: ["rule_execution_logs", "contagens"],
    queryFn: async (): Promise<ContagensExecucao> => {
      const [todas, comFalha] = await Promise.all([
        supabase
          .from("rule_execution_logs")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("rule_execution_logs")
          .select("id", { count: "exact", head: true })
          .not(CAMINHO_FALHAS, "eq", "[]"),
      ]);
      if (todas.error) throw todas.error;
      if (comFalha.error) throw comFalha.error;
      return { total: todas.count ?? 0, falhas: comFalha.count ?? 0 };
    },
  });

  return {
    ...pagina,
    execucoes: pagina.rows.map(mapearExecucao),
    contagens,
    contagensFalhou,
    // "Recarregar" tem de renovar os DOIS: a pagina e o cabecalho. A contagem tem
    // chave propria e, com `staleTime` de 60s no QueryClient, ficava velha enquanto a
    // tabela mudava — o "N de X" desencontrava da lista.
    recarregar: async () => {
      await Promise.all([pagina.refetch(), recarregarContagens()]);
    },
  };
}

export default useRuleExecutionLogs;
