import { useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  useBusinessRules,
  BusinessRule,
  RuleCondition,
} from "@/hooks/logistics/useBusinessRules";
import { Database, Json } from "@/integrations/supabase/types";
import { useTelemetry } from "@/hooks/analytics/useTelemetry";
import { assertGravou } from "@/lib/conflitoVersao";

/**
 * Envia o e-mail da acao `send_email` pela edge function `resend-email`
 * (contrato: `to`, `subject`, `html`). Antes esta acao era oferecida na UI e
 * **nao fazia nada** — e a regra ainda gravava `actions_executed` com ela
 * (ficha docs/pendencias/06-01-motor-regras.md). Funcao de modulo para nao
 * engordar a complexidade do `runAction`.
 */
async function sendRuleEmail(
  action: BusinessRule["actions"][number],
  rule: BusinessRule,
  entityId: string,
): Promise<void> {
  const to = String(action.config.to ?? "").trim();
  if (!to)
    throw new Error(`regra "${rule.name}": acao send_email sem destinatario`);

  const subject =
    String(action.config.subject ?? "").trim() ||
    `Regra "${rule.name}" acionada`;

  const { error } = await supabase.functions.invoke("resend-email", {
    body: {
      to,
      subject,
      html:
        `<p>A regra <strong>${rule.name}</strong> foi acionada para ` +
        `${rule.entity_type} <code>${entityId}</code>.</p>`,
    },
  });
  if (error) {
    throw new Error(
      `regra "${rule.name}": envio de e-mail falhou — ${error.message}`,
    );
  }
}

/**
 * Business Rule Engine — evaluates rules against entity data and executes actions.
 * Used by operational hooks to auto-trigger notifications, status changes, alerts.
 */
function resolveActionUrl(entityType: string): string {
  if (entityType === "coleta") return "/coletas";
  if (entityType === "entrega") return "/envios";
  return "/ocorrencias";
}

function resolveEntityTable(entityType: string) {
  if (entityType === "coleta") return "coletas" as const;
  if (entityType === "entrega") return "entregas" as const;
  return "ocorrencias" as const;
}

/**
 * Executa uma acao de regra de negocio. Extraida do hook para reduzir a
 * complexidade cognitiva do useCallback (limite sonarjs: 15).
 */
async function executarAcaoRegra(
  action: BusinessRule["actions"][number],
  rule: BusinessRule,
  entityId: string,
): Promise<void> {
  if (action.type === "send_notification" || action.type === "create_alert") {
    await acaoNotificar(action, rule);
    return;
  }
  if (action.type === "send_email") {
    await sendRuleEmail(action, rule, entityId);
    return;
  }
  if (action.type === "change_status" && action.config.new_status) {
    await acaoAlterarStatus(action.config.new_status, rule, entityId);
    return;
  }
  // Acao sem implementacao nao pode passar em silencio: o log registrava como
  // executada. `add_tag`, `assign_user` e `block_carrier` nao sao oferecidos na
  // UI (ACTION_TYPES), mas regra antiga no banco pode ter sido criada com eles.
  throw new Error(
    `regra "${rule.name}": acao "${action.type}" nao tem implementacao`,
  );
}

/** Cria a notificacao in-app de uma regra (send_notification / create_alert). */
async function acaoNotificar(
  action: BusinessRule["actions"][number],
  rule: BusinessRule,
): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return;
  const isAlert = action.type === "create_alert";
  await supabase.from("notifications").insert({
    user_id: userData.user.id,
    title: isAlert ? `⚠️ Alerta: ${rule.name}` : `Regra: ${rule.name}`,
    message:
      (isAlert ? action.config.alert_message : action.config.message) ||
      (isAlert
        ? `Alerta disparado pela regra "${rule.name}"`
        : `Regra "${rule.name}" acionada`),
    type: isAlert ? ("warning" as const) : ("info" as const),
    ...(isAlert ? {} : { action_url: resolveActionUrl(rule.entity_type) }),
  });
}

/**
 * Aplica a mudanca de status da acao change_status na tabela da entidade.
 * UPDATE de coletas/entregas/ocorrencias e so para admin (RLS): sem permissao o
 * PostgREST devolve sucesso com zero linhas, entao `count` e conferido e o erro
 * sobe para o `executeActions` registrar a falha, em vez de logar a acao como
 * executada.
 */
async function acaoAlterarStatus(
  novoStatus: string,
  rule: BusinessRule,
  entityId: string,
): Promise<void> {
  const table = resolveEntityTable(rule.entity_type);
  if (table === "coletas") {
    const { error, count } = await supabase
      .from("coletas")
      .update(
        {
          status: novoStatus as Database["public"]["Enums"]["coleta_status"],
        },
        { count: "exact" },
      )
      .eq("id", entityId);
    if (error) throw error;
    assertGravou(count, `Regra "${rule.name}": alterar o status da coleta`);
  } else if (table === "entregas") {
    const { error, count } = await supabase
      .from("entregas")
      .update(
        {
          status: novoStatus as Database["public"]["Enums"]["entrega_status"],
        },
        { count: "exact" },
      )
      .eq("id", entityId);
    if (error) throw error;
    assertGravou(count, `Regra "${rule.name}": alterar o status da entrega`);
  } else {
    // ocorrencias nao tem coluna status: o estado e o booleano resolvida.
    const resolvida = [
      "resolvida",
      "resolvido",
      "concluida",
      "concluido",
      "fechada",
      "fechado",
    ].includes(novoStatus.toLowerCase());
    const { error, count } = await supabase
      .from("ocorrencias")
      .update(
        {
          resolvida,
          data_resolucao: resolvida ? new Date().toISOString() : null,
        },
        { count: "exact" },
      )
      .eq("id", entityId);
    if (error) throw error;
    assertGravou(count, `Regra "${rule.name}": alterar o status da ocorrência`);
  }
}

export function useBusinessRuleEngine() {
  const { rules } = useBusinessRules();
  const { logTelemetry } = useTelemetry();
  const executionBatchRef = useRef<
    Array<{
      conditions_met: boolean;
      entity_id: string;
      entity_type: string;
      trigger_event: string;
      rule_id?: string | null;
      actions_executed?: Json;
      error_message?: string | null;
      execution_time_ms?: number | null;
    }>
  >([]);
  const batchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced Batch Logging for high-frequency rule execution
  const flushLogs = useCallback(async () => {
    if (executionBatchRef.current.length === 0) return;

    const logs = [...executionBatchRef.current];
    executionBatchRef.current = [];

    try {
      await supabase.from("rule_execution_logs").insert(logs);
    } catch (err) {
      console.error("Failed to flush rule logs:", err);
    }
  }, []);

  const addToBatch = useCallback(
    (log: {
      conditions_met: boolean;
      entity_id: string;
      entity_type: string;
      trigger_event: string;
      rule_id?: string | null;
      actions_executed?: Json;
      error_message?: string | null;
      execution_time_ms?: number | null;
    }) => {
      executionBatchRef.current.push(log);
      if (batchTimerRef.current) clearTimeout(batchTimerRef.current);
      batchTimerRef.current = setTimeout(flushLogs, 2000);
    },
    [flushLogs],
  );

  const evaluateCondition = useCallback(
    (condition: RuleCondition, data: Record<string, unknown>): boolean => {
      const fieldValue = data[condition.field];
      const targetValue = condition.value;

      switch (condition.operator) {
        case "equals":
          return String(fieldValue) === String(targetValue);
        case "not_equals":
          return String(fieldValue) !== String(targetValue);
        case "contains":
          return String(fieldValue || "")
            .toLowerCase()
            .includes(String(targetValue).toLowerCase());
        case "greater_than":
          return Number(fieldValue) > Number(targetValue);
        case "less_than":
          return Number(fieldValue) < Number(targetValue);
        case "is_empty":
          return (
            fieldValue === null || fieldValue === undefined || fieldValue === ""
          );
        case "is_not_empty":
          return (
            fieldValue !== null && fieldValue !== undefined && fieldValue !== ""
          );
        default:
          return false;
      }
    },
    [],
  );

  const evaluateConditions = useCallback(
    (conditions: RuleCondition[], data: Record<string, unknown>): boolean => {
      if (conditions.length === 0) return true;

      let result = evaluateCondition(conditions[0], data);

      for (let i = 1; i < conditions.length; i++) {
        const cond = conditions[i];
        const condResult = evaluateCondition(cond, data);
        if (cond.logicalOperator === "OR") {
          result = result || condResult;
        } else {
          result = result && condResult;
        }
      }

      return result;
    },
    [evaluateCondition],
  );

  const runAction = useCallback(
    async (
      action: BusinessRule["actions"][number],
      rule: BusinessRule,
      entityId: string,
    ) => executarAcaoRegra(action, rule, entityId),
    [],
  );

  const executeActions = useCallback(
    async (
      rule: BusinessRule,
      entityId: string,
      _entityData: Record<string, unknown>,
    ) => {
      const startTime = Date.now();

      // Log registra o que REALMENTE rodou e o erro de quem falhou. Antes gravava
      // `actions_executed: rule.actions` (todas, executadas ou não) e o catch
      // descartava o erro — o log dizia que a regra funcionou sempre (ficha 06-01).
      const executadas: BusinessRule["actions"] = [];
      const falhas: { type: string; error: string }[] = [];

      for (const action of rule.actions) {
        try {
          await runAction(action, rule, entityId);
          executadas.push(action);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          falhas.push({ type: action.type, error: message });
          logTelemetry({
            severity: "error",
            category: "rule_engine_action",
            message,
            metadata: {
              rule_id: rule.id,
              entity_id: entityId,
              action_type: action.type,
            },
          });
        }
      }

      const executionTime = Date.now() - startTime;
      addToBatch({
        rule_id: rule.id,
        entity_id: entityId,
        entity_type: rule.entity_type,
        trigger_event: rule.trigger_event,
        // `conditions_met` segue true porque executeActions só é chamado depois de
        // as condições casarem; o que mudou é não afirmar execução que não houve.
        conditions_met: true,
        actions_executed: JSON.parse(
          JSON.stringify({ executadas, falhas }),
        ) as Json,
        execution_time_ms: executionTime,
      });

      if (executionTime > 500) {
        logTelemetry({
          severity: "warning",
          category: "rule_engine_performance",
          message: `Regra "${rule.name}" demorou ${executionTime}ms para executar`,
          metadata: { rule_id: rule.id, entity_type: rule.entity_type },
        });
      }
    },
    [runAction, addToBatch, logTelemetry],
  );

  const evaluateRules = useCallback(
    async (
      entityType: string,
      triggerEvent: string,
      entityId: string,
      entityData: Record<string, unknown>,
    ) => {
      const matchingRules = rules
        .filter(
          (r) =>
            r.is_active &&
            r.entity_type === entityType &&
            r.trigger_event === triggerEvent,
        )
        .sort((a, b) => b.priority - a.priority);

      for (const rule of matchingRules) {
        const conditionsMet = evaluateConditions(rule.conditions, entityData);
        if (conditionsMet) {
          await executeActions(rule, entityId, entityData);
        }
      }
    },
    [rules, evaluateConditions, executeActions],
  );

  return { evaluateRules };
}
