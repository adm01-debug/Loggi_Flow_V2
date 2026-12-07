import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerPagination } from "@/hooks/common/useServerPagination";

/**
 * Ações automáticas disparadas por webhook de transportadora (`automation_audit_logs`).
 *
 * Quem grava é `supabase/functions/carrier-webhook-receiver/index.ts:419` — a mesma
 * requisição que, logo depois, **muda `entregas.status` sozinha** e pode abrir
 * `ocorrencias` (linhas 446-470 do mesmo arquivo). Até aqui nenhuma tela lia a tabela:
 * a operação via a entrega mudar de status sem nenhum lugar que dissesse que foi a
 * transportadora, qual evento chegou e quando.
 *
 * A falha de recebimento já tem tela (`webhook_inbound_failures`, em
 * `src/components/integrations/WebhookManager.tsx`); o que faltava era o **sucesso**,
 * isto é, o que o sistema efetivamente fez com o evento aceito.
 *
 * Colunas conferidas no banco oficial (`docs/contexto/supabase/tables/public/automation_audit_logs.md`,
 * coleta de 2026-12-06): id, rule_id, entity_id, entity_type, action_taken, payload (jsonb),
 * status, error_message, execution_time_ms, created_at.
 *
 * Leitura liberada pela policy `Authenticated read automation_audit_logs`
 * (SELECT, `USING true`) — nenhum DDL foi preciso.
 *
 * O `payload` é o corpo cru do webhook e pode trazer `recebedor` (nome de pessoa).
 * Por isso o hook **não** devolve o payload inteiro: extrai só identificadores
 * (transportadora, evento, rastreio, nº da entrega). LGPD: `docs/SOFT_DELETE_POLICY.md`
 * e o comentário de `contract_test_logs`, que já deixou de guardar payload bruto.
 */

/** Resultado de uma ação automática, como a tela precisa dele. */
export interface AcaoAutomatica {
  id: string;
  criadoEm: string;
  acao: string;
  status: string;
  /** `true` quando `status` é de sucesso e não há `error_message`. */
  ok: boolean;
  entidade: string | null;
  entidadeId: string | null;
  erro: string | null;
  duracaoMs: number | null;
  /** Identificadores extraídos do payload — nunca o payload inteiro. */
  transportadora: string | null;
  evento: string | null;
  rastreio: string | null;
}

/** "todas" lista tudo; "falhas" só o que não terminou em sucesso. */
export type FiltroAcao = "todas" | "falhas";

const COLUNAS =
  "id, rule_id, entity_id, entity_type, action_taken, payload, status, error_message, execution_time_ms, created_at";

/**
 * `status` não tem enum nem CHECK no banco (lacuna registrada em
 * `docs/contexto/regras/11-GLOSSARIO-E-LACUNAS.md`). O receptor grava `"success"`;
 * qualquer outro valor, ou um `error_message` presente, conta como falha.
 */
const STATUS_SUCESSO = "success";

interface LinhaAuditoria {
  id: string;
  rule_id: string | null;
  entity_id: string | null;
  entity_type: string | null;
  action_taken: string | null;
  payload: unknown;
  status: string | null;
  error_message: string | null;
  execution_time_ms: number | null;
  created_at: string;
}

function texto(valor: unknown): string | null {
  if (typeof valor === "string" && valor.trim() !== "") return valor;
  if (typeof valor === "number") return String(valor);
  return null;
}

/**
 * Lê do payload só o que identifica o evento. Qualquer outro campo (inclusive
 * `recebedor`) é descartado de propósito — ver o bloco de LGPD no topo do arquivo.
 */
export function identificadoresDoPayload(payload: unknown): {
  transportadora: string | null;
  evento: string | null;
  rastreio: string | null;
} {
  if (typeof payload !== "object" || payload === null) {
    return { transportadora: null, evento: null, rastreio: null };
  }
  const registro = payload as Record<string, unknown>;
  return {
    transportadora: texto(registro.carrier_id),
    evento: texto(registro.event_type) ?? texto(registro.status),
    rastreio:
      texto(registro.tracking_code) ??
      texto(registro.codigo_rastreamento) ??
      texto(registro.numero_entrega),
  };
}

export function mapearAcao(linha: LinhaAuditoria): AcaoAutomatica {
  const { transportadora, evento, rastreio } = identificadoresDoPayload(
    linha.payload,
  );
  return {
    id: linha.id,
    criadoEm: linha.created_at,
    acao: linha.action_taken ?? "ação não identificada",
    status: linha.status ?? "desconhecido",
    ok: linha.status === STATUS_SUCESSO && !linha.error_message,
    entidade: linha.entity_type,
    entidadeId: linha.entity_id,
    erro: linha.error_message,
    duracaoMs: linha.execution_time_ms,
    transportadora,
    evento,
    rastreio,
  };
}

export interface ContagensAcao {
  total: number;
  falhas: number;
}

/**
 * Página do histórico de ações automáticas, com filtro e contagem no servidor.
 *
 * Segue o contrato de `src/hooks/common/useServerPagination.ts`: faixa `.range(from, to)`,
 * total de `{ count: "exact" }` e ordenação com desempate por `id` — o receptor grava
 * vários eventos no mesmo instante, e sem o desempate a faixa repete e some linha
 * entre páginas.
 */
export function useAutomationAuditLogs(
  filtro: FiltroAcao = "todas",
  pageSize = 10,
) {
  const buscarPagina = useCallback(
    async ({ from, to }: { from: number; to: number }) => {
      let query = supabase
        .from("automation_audit_logs")
        .select(COLUNAS, { count: "exact" });
      if (filtro === "falhas") query = query.neq("status", STATUS_SUCESSO);
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      return {
        data: (data ?? []) as unknown as LinhaAuditoria[],
        count,
        error,
      };
    },
    [filtro],
  );

  const pagina = useServerPagination<LinhaAuditoria>(
    ["automation_audit_logs", { filtro }],
    buscarPagina,
    { pageSize },
  );

  // O "N de X" do cabeçalho é do conjunto inteiro, não da página: é o número que diz
  // se a automação das transportadoras está quebrada.
  const {
    data: contagens = { total: 0, falhas: 0 },
    // Sem esta flag o default `{ total: 0, falhas: 0 }` virava um zero tranquilizador
    // quando a contagem falhava — tela mentindo. Mesmo cuidado de
    // `useRuleExecutionLogs.contagensFalhou`.
    isError: contagensFalhou,
    refetch: recarregarContagens,
  } = useQuery({
    queryKey: ["automation_audit_logs", "contagens"],
    queryFn: async (): Promise<ContagensAcao> => {
      const [todas, comFalha] = await Promise.all([
        supabase
          .from("automation_audit_logs")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("automation_audit_logs")
          .select("id", { count: "exact", head: true })
          .neq("status", STATUS_SUCESSO),
      ]);
      if (todas.error) throw todas.error;
      if (comFalha.error) throw comFalha.error;
      return { total: todas.count ?? 0, falhas: comFalha.count ?? 0 };
    },
  });

  return {
    ...pagina,
    acoes: pagina.rows.map(mapearAcao),
    contagens,
    contagensFalhou,
    // Recarregar renova os dois: a página e o cabeçalho. A contagem tem chave própria e,
    // com `staleTime` de 60s no QueryClient, ficaria velha enquanto a tabela muda.
    recarregar: async () => {
      await Promise.all([pagina.refetch(), recarregarContagens()]);
    },
  };
}

export default useAutomationAuditLogs;
