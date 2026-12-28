import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { log } from "../_shared/logger.ts";
import { requireRole } from "../_shared/auth.ts";
import { ValidationError } from "../_shared/validate.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";

const SLOW_QUERY_THRESHOLD_MS = 3000;
const VERY_SLOW_QUERY_THRESHOLD_MS = 8000;
// Lidas na hora da chamada, nao no import: o valor do env pode chegar depois
// (e o teste precisa poder exercitar allowlist vazia e preenchida).
const tabelasPermitidas = (): string[] =>
  (Deno.env.get("EXTERNAL_DB_ALLOWED_TABLES") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const rpcsPermitidas = (): string[] =>
  (Deno.env.get("EXTERNAL_DB_ALLOWED_RPCS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const ALLOWED_OPERATORS = new Set([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "like",
  "ilike",
  "in",
  "is",
]);

const COLUMN_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FILTER_KEYS = new Set(["column", "operator", "value"]);

type FiltroValido = {
  column: string;
  operator: string;
  value:
    string | number | boolean | null | Array<string | number | boolean | null>;
};

function valorDeFiltroValido(
  operator: string,
  value: unknown,
): value is FiltroValido["value"] {
  if (operator === "is") {
    return value === null || typeof value === "boolean";
  }
  if (operator === "in") {
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every(
        (v) =>
          v === null ||
          typeof v === "string" ||
          typeof v === "number" ||
          typeof v === "boolean",
      )
    );
  }
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function validarFiltros(filters: unknown): FiltroValido[] {
  if (!Array.isArray(filters)) {
    throw new ValidationError("filters", "filters must be an array");
  }
  return filters.map((f, i) => {
    if (!f || typeof f !== "object" || Array.isArray(f)) {
      throw new ValidationError("filters", `filters[${i}] must be an object`);
    }
    const bruto = f as Record<string, unknown>;
    for (const chave of Object.keys(bruto)) {
      if (!FILTER_KEYS.has(chave)) {
        throw new ValidationError(
          "filters",
          `filters[${i}] has unknown field: ${chave}`,
        );
      }
    }
    const operator = bruto.operator;
    if (typeof operator !== "string" || !ALLOWED_OPERATORS.has(operator)) {
      throw new ValidationError(
        "filters",
        `filter operator must be one of: ${[...ALLOWED_OPERATORS].join(", ")}`,
      );
    }
    const column = bruto.column;
    if (typeof column !== "string" || !COLUMN_PATTERN.test(column.trim())) {
      throw new ValidationError(
        "filters",
        "filter column must be a non-empty identifier",
      );
    }
    if (!valorDeFiltroValido(operator, bruto.value)) {
      throw new ValidationError(
        "filters",
        `filter value is invalid for operator: ${operator}`,
      );
    }
    return {
      column: column.trim(),
      operator,
      value: bruto.value as FiltroValido["value"],
    };
  });
}

interface TelemetryMeta {
  operation: string;
  table?: string;
  rpcName?: string;
  limit?: number;
  offset?: number;
  countMode?: string;
  durationMs: number;
  recordCount?: number;
  status: "ok" | "error" | "slow" | "very_slow";
  error?: string;
  userId?: string | null;
}

function emitTelemetry(meta: TelemetryMeta) {
  const icon =
    meta.status === "very_slow"
      ? "🔴"
      : meta.status === "slow"
        ? "🟡"
        : meta.status === "error"
          ? "❌"
          : "✅";

  const target = meta.rpcName || meta.table || "unknown";
  const line =
    `${icon} [telemetry] ${meta.operation}:${target} ${meta.durationMs}ms` +
    ` | records=${meta.recordCount ?? "-"}` +
    ` limit=${meta.limit ?? "-"}` +
    ` offset=${meta.offset ?? "-"}` +
    ` count=${meta.countMode ?? "-"}`;

  if (meta.status === "very_slow") {
    log.warn(`⚠️ VERY SLOW QUERY: ${line}`);
  } else if (meta.status === "slow") {
    log.warn(`⚠️ SLOW QUERY: ${line}`);
  } else if (meta.status === "error") {
    log.error(line + ` error=${meta.error}`);
  } else {
    log.info(line);
  }

  // Persist to local DB (fire-and-forget) only if not ok
  if (meta.status !== "ok") {
    try {
      const localUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (localUrl && serviceKey) {
        const localClient = createClient(localUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
        localClient
          .from("query_telemetry")
          .insert({
            operation: meta.operation,
            table_name: meta.table || null,
            rpc_name: meta.rpcName || null,
            duration_ms: meta.durationMs,
            record_count: meta.recordCount ?? null,
            query_limit: meta.limit ?? null,
            query_offset: meta.offset ?? null,
            count_mode: meta.countMode || null,
            severity: meta.status,
            error_message: meta.error || null,
            user_id: meta.userId || null,
          })
          .then(({ error: insertErr }) => {
            if (insertErr)
              log.warn("[telemetry-persist] Insert failed:", {
                error: insertErr.message,
              });
          });
      }
    } catch (_e) {
      // Fire-and-forget: NEVER block the main response
    }
  }
}

function classifyStatus(
  durationMs: number,
  hasError: boolean,
): TelemetryMeta["status"] {
  if (hasError) return "error";
  if (durationMs >= VERY_SLOW_QUERY_THRESHOLD_MS) return "very_slow";
  if (durationMs >= SLOW_QUERY_THRESHOLD_MS) return "slow";
  return "ok";
}

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return corsResponse(req);

  const headers = {
    ...getCorsHeaders(req),
    "Content-Type": "application/json",
  };

  // Papel admin obrigatorio: a funcao faz ponte com um banco EXTERNO usando a
  // service key dele, ou seja, roda consulta privilegiada num banco de terceiro.
  // Antes a identidade era OPCIONAL (`if (authHeader)` mais abaixo) e, como esta
  // funcao nao esta em supabase/config.toml, o verify_jwt da plataforma aceita a
  // anon key, que e publica. Em 2026-12-02 passou a exigir usuario autenticado
  // (ficha 07-06) e agora exige **papel**: usuario comum nao precisa de ponte
  // para banco externo (ficha 05-10).
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) {
    return new Response(
      JSON.stringify({
        error: auth.status === 403 ? "Forbidden" : "Unauthorized",
      }),
      { status: auth.status, headers },
    );
  }

  try {
    // O corpo e conferido ANTES de olhar a configuracao: pedido fora do
    // contrato e erro do chamador (422), nao "banco externo indisponivel".
    // Antes, sem EXTERNAL_SUPABASE_URL, um `table` qualquer respondia 500.
    const body = await req.json().catch(() => null);
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      throw new ValidationError("body", "corpo precisa ser um objeto JSON");
    }

    // Quem recusa o FORMATO do corpo agora e o schema Zod de `./contract.ts`,
    // sobre o corpo cru e DEPOIS do `requireRole` acima: quem nao prova
    // identidade recebe 401, nao um 422 que confirmaria o formato esperado.
    // O resultado validado e descartado de proposito — o handler segue lendo o
    // corpo CRU abaixo. Usar o dado transformado mudaria o conjunto do que
    // executa: `{"action":" select "}` passa pelo schema (o `requireEnum` de
    // antes tambem o aceitava, porque comparava o texto aparado), mas a cadeia
    // de `if (action === "select")` nunca o reconheceu e ele termina no 400
    // "Unknown action" da linha final — com o valor aparado ele passaria a
    // DISPARAR uma consulta no banco de terceiro. Recusa so muda de formato.
    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, body);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, {
        version: "v1",
        requestId: requestIdDe(req),
      });
    }

    const ALLOWED_TABLES = tabelasPermitidas();
    const ALLOWED_RPCS = rpcsPermitidas();
    const externalUrl = Deno.env.get("EXTERNAL_SUPABASE_URL");
    const externalKey = Deno.env.get("EXTERNAL_SUPABASE_SERVICE_KEY");

    const {
      action,
      table,
      rpcName,
      selectColumns = "*",
      filters = [],
      data: payload,
      limit = 100,
      offset = 0,
      countMode = "none",
      orderBy,
      ascending = true,
    } = body;
    // Sem `requireEnum(body, "action", ...)` nem `requireString(body, "table")`
    // /`requireString(body, "rpcName")`: o schema de `./contract.ts` recusa
    // exatamente o mesmo conjunto (acao fora da lista, campo ausente, de outro
    // tipo, vazio ou nulo) e responde no envelope unico, entao aqueles tres
    // ficaram inalcancaveis. A allowlist abaixo NAO e do schema: depende de
    // `Deno.env`, que o gerador de OpenAPI nao tem ao importar o contrato.
    if (action === "rpc") {
      // FAIL-CLOSED: lista vazia **nega**. Antes era
      // `ALLOWED_RPCS.length > 0 && ...`, ou seja, sem a variavel de ambiente
      // configurada QUALQUER rpc do banco externo era permitida (ficha 05-10).
      if (ALLOWED_RPCS.length === 0) {
        throw new ValidationError(
          "rpcName",
          "EXTERNAL_DB_ALLOWED_RPCS nao configurado: nenhuma rpc e permitida",
        );
      }
      if (!ALLOWED_RPCS.includes(body.rpcName)) {
        throw new ValidationError(
          "rpcName",
          `rpcName must be one of: ${ALLOWED_RPCS.join(", ")}`,
        );
      }
    } else {
      // FAIL-CLOSED, mesma razao do bloco de rpc acima.
      if (ALLOWED_TABLES.length === 0) {
        throw new ValidationError(
          "table",
          "EXTERNAL_DB_ALLOWED_TABLES nao configurado: nenhuma tabela e permitida",
        );
      }
      if (!ALLOWED_TABLES.includes(body.table)) {
        throw new ValidationError(
          "table",
          `table must be one of: ${ALLOWED_TABLES.join(", ")}`,
        );
      }
    }
    const filtros = validarFiltros(filters);

    // Corpo e allowlist ja conferidos: so agora a configuracao do banco
    // externo importa. Ausente = indisponivel (503), nao erro do chamador.
    if (!externalUrl || !externalKey) {
      return new Response(
        JSON.stringify({
          error: "SERVICE_UNAVAILABLE",
          message: "External database not configured",
        }),
        { status: 503, headers },
      );
    }
    const externalClient = createClient(externalUrl, externalKey, { auth: { autoRefreshToken: false, persistSession: false } });

    // userId vem das claims ja validadas acima; o bloco abaixo so resolve o id
    // para o caso de token de usuario (service_role nao tem sub).
    let userId: string | null = auth.claims.sub ?? null;
    const authHeader = req.headers.get("authorization");
    if (!userId && authHeader) {
      try {
        const localUrl = Deno.env.get("SUPABASE_URL")!;
        const localAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
        const localClient = createClient(localUrl, localAnonKey, {
          auth: { autoRefreshToken: false, persistSession: false },
          global: { headers: { Authorization: authHeader } },
        });
        const {
          data: { user },
        } = await localClient.auth.getUser();
        userId = user?.id || null;
      } catch (_e) {
        // Continue without user ID
      }
    }

    // Handle different operations
    if (action === "select") {
      const start = performance.now();
      let query: any = externalClient.from(table).select(selectColumns, {
        count:
          countMode === "none"
            ? undefined
            : (countMode as "exact" | "planned" | "estimated"),
      });

      // Apply filters
      for (const f of filtros) {
        if (f.operator === "eq") query = query.eq(f.column, f.value);
        else if (f.operator === "neq") query = query.neq(f.column, f.value);
        else if (f.operator === "gt") query = query.gt(f.column, f.value);
        else if (f.operator === "gte") query = query.gte(f.column, f.value);
        else if (f.operator === "lt") query = query.lt(f.column, f.value);
        else if (f.operator === "lte") query = query.lte(f.column, f.value);
        else if (f.operator === "like") query = query.like(f.column, f.value);
        else if (f.operator === "ilike") query = query.ilike(f.column, f.value);
        else if (f.operator === "in") query = query.in(f.column, f.value);
        else if (f.operator === "is") query = query.is(f.column, f.value);
      }

      // Apply ordering
      if (orderBy) {
        query = query.order(orderBy, { ascending });
      }

      // Apply pagination
      query = query.range(offset, offset + limit - 1);

      const { data, error, count } = await query;
      const durationMs = Math.round(performance.now() - start);
      const status = classifyStatus(durationMs, !!error);

      emitTelemetry({
        operation: "select",
        table,
        limit,
        offset,
        countMode,
        durationMs,
        status,
        recordCount: data?.length ?? 0,
        error: error?.message,
        userId,
      });

      if (error) {
        log.warn(`[external-db-bridge] ${action} failed: ${error.message}`);
        return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
          status: 400,
          headers,
        });
      }

      return new Response(
        JSON.stringify({ data, count, duration_ms: durationMs }),
        { status: 200, headers },
      );
    }

    if (action === "insert") {
      const start = performance.now();
      const { data, error } = await externalClient
        .from(table)
        .insert(payload)
        .select();
      const durationMs = Math.round(performance.now() - start);
      const status = classifyStatus(durationMs, !!error);

      emitTelemetry({
        operation: "insert",
        table,
        durationMs,
        status,
        recordCount: data?.length ?? 0,
        error: error?.message,
        userId,
      });

      if (error) {
        log.warn(`[external-db-bridge] ${action} failed: ${error.message}`);
        return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
          status: 400,
          headers,
        });
      }

      return new Response(JSON.stringify({ data, duration_ms: durationMs }), {
        status: 201,
        headers,
      });
    }

    if (action === "update") {
      const start = performance.now();
      let query: any = externalClient.from(table).update(payload);
      for (const f of filtros) {
        if (f.operator === "eq") query = query.eq(f.column, f.value);
      }
      const { data, error } = await query.select();
      const durationMs = Math.round(performance.now() - start);
      const status = classifyStatus(durationMs, !!error);

      emitTelemetry({
        operation: "update",
        table,
        durationMs,
        status,
        recordCount: data?.length ?? 0,
        error: error?.message,
        userId,
      });

      if (error) {
        log.warn(`[external-db-bridge] ${action} failed: ${error.message}`);
        return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
          status: 400,
          headers,
        });
      }

      return new Response(JSON.stringify({ data, duration_ms: durationMs }), {
        status: 200,
        headers,
      });
    }

    if (action === "delete") {
      const start = performance.now();
      let query: any = externalClient.from(table).delete();
      for (const f of filtros) {
        if (f.operator === "eq") query = query.eq(f.column, f.value);
      }
      const { data, error } = await query.select();
      const durationMs = Math.round(performance.now() - start);
      const status = classifyStatus(durationMs, !!error);

      emitTelemetry({
        operation: "delete",
        table,
        durationMs,
        status,
        recordCount: data?.length ?? 0,
        error: error?.message,
        userId,
      });

      if (error) {
        log.warn(`[external-db-bridge] ${action} failed: ${error.message}`);
        return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
          status: 400,
          headers,
        });
      }

      return new Response(JSON.stringify({ data, duration_ms: durationMs }), {
        status: 200,
        headers,
      });
    }

    if (action === "rpc") {
      const start = performance.now();
      const { data, error } = await externalClient.rpc(rpcName, payload || {});
      const durationMs = Math.round(performance.now() - start);
      const status = classifyStatus(durationMs, !!error);

      emitTelemetry({
        operation: "rpc",
        rpcName,
        durationMs,
        status,
        recordCount: Array.isArray(data) ? data.length : data ? 1 : 0,
        error: error?.message,
        userId,
      });

      if (error) {
        log.warn(`[external-db-bridge] ${action} failed: ${error.message}`);
        return new Response(JSON.stringify({ error: "UPSTREAM_ERROR" }), {
          status: 400,
          headers,
        });
      }

      return new Response(JSON.stringify({ data, duration_ms: durationMs }), {
        status: 200,
        headers,
      });
    }

    // AINDA ALCANCAVEL depois do schema, e por isso nao foi removido: o schema
    // valida o texto APARADO e o handler compara o CRU, entao `" select "` sai
    // por aqui (medido). Mantem o 400 de sempre, sem executar nada.
    return new Response(
      JSON.stringify({ error: `Unknown action: ${action}` }),
      { status: 400, headers },
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      // Envelope UNICO de 422 nesta funcao. Antes aqui saia
      // `validationErrorResponse` ({error, field, message}) enquanto a recusa do
      // schema saia em {code, message, fields[], version, requestId}: medido que
      // `{"action":"select","table":12345}` e `{"action":"select","table":"x"}`
      // respondiam 422 com DOIS formatos para o mesmo campo `table`. O conjunto
      // de corpos recusados e o status (422) nao mudam — so o formato, agora um
      // so, com o nome do campo em `fields[].path` como no resto dos contratos.
      return fail(
        new ContractFailure("VALIDATION_FAILED", err.message, [
          { path: err.field, code: "custom", message: err.message },
        ]),
        req,
        { version: "v1", requestId: requestIdDe(req) },
      );
    }
    log.error("[external-db-bridge] Error:", { error: String(err) });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
    });
  }
};

if (import.meta.main) Deno.serve(handler);
