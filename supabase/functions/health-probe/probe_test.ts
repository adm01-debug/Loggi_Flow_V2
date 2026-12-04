// Testes da lógica pura da sonda (ficha 07-13, item 1).
import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import {
  buildRows,
  classify,
  measure,
  ProbeFailure,
  PROBE_VERSION,
  reasonFor,
  ProbeTimeout,
} from "./probe.ts";

Deno.test(
  "classify: rápido é operacional, lento é degradado, falha é down",
  () => {
    assertEquals(classify({ ok: true, latencyMs: 10 }), "operational");
    assertEquals(classify({ ok: true, latencyMs: 9_000 }), "degraded");
    assertEquals(
      classify({ ok: false, latencyMs: 5_000, reason: "timeout" }),
      "down",
    );
  },
);

Deno.test("classify: no limite exato ainda é operacional", () => {
  assertEquals(classify({ ok: true, latencyMs: 100 }, 100), "operational");
  assertEquals(classify({ ok: true, latencyMs: 101 }, 100), "degraded");
});

Deno.test("measure: mede latência da checagem que deu certo", async () => {
  let agora = 1_000;
  const outcome = await measure(
    () => {
      agora += 42;
      return Promise.resolve(true);
    },
    1_000,
    () => agora,
  );
  assertEquals(outcome.ok, true);
  assertEquals(outcome.latencyMs, 42);
  assertEquals(outcome.reason, undefined);
});

Deno.test(
  "measure: checagem pendurada estoura no teto em vez de travar o cron",
  async () => {
    const outcome = await measure(() => new Promise(() => {}), 20);
    assertEquals(outcome.ok, false);
    assertEquals(outcome.reason, "timeout");
  },
);

Deno.test(
  "measure: falha da sonda vira motivo curto, não erro cru",
  async () => {
    const outcome = await measure(
      () => Promise.reject(new ProbeFailure("query_falhou")),
      1_000,
    );
    assertEquals(outcome.ok, false);
    assertEquals(outcome.reason, "query_falhou");

    const vazado = await measure(
      () => Promise.reject(new Error("postgres://usuario:senha@host/db caiu")),
      1_000,
    );
    assertEquals(vazado.reason, "erro:Error");
  },
);

Deno.test("reasonFor: cobre timeout, falha, erro e não-erro", () => {
  assertEquals(reasonFor(new ProbeTimeout(10)), "timeout");
  assertEquals(reasonFor(new ProbeFailure("storage_falhou")), "storage_falhou");
  assertEquals(reasonFor(new TypeError("x")), "erro:TypeError");
  assertEquals(reasonFor("qualquer coisa"), "erro:desconhecido");
});

Deno.test(
  "buildRows: serviço sem medição NÃO gera linha (fica 'sem medição' na tela)",
  () => {
    const { rows, skipped } = buildRows(
      {
        database: { ok: true, latencyMs: 12 },
        auth: null,
      },
      "2026-12-02T12:00:00.000Z",
    );
    assertEquals(rows.length, 1);
    assertEquals(rows[0].service_name, "database");
    assertEquals(skipped, ["auth"]);
  },
);

Deno.test("buildRows: grava status, latência, carimbo e origem", () => {
  const { rows } = buildRows(
    { storage: { ok: false, latencyMs: 5_001, reason: "timeout" } },
    "2026-12-02T12:00:00.000Z",
  );
  assertObjectMatch(rows[0], {
    service_name: "storage",
    status: "down",
    latency_ms: 5_001,
    last_check: "2026-12-02T12:00:00.000Z",
  });
  assertEquals(rows[0].metadata, {
    source: "health-probe",
    probe_version: PROBE_VERSION,
    reason: "timeout",
  });
});

Deno.test(
  "buildRows: não envia `version` — a versão cadastrada do serviço sobrevive ao upsert",
  () => {
    const { rows } = buildRows(
      { database: { ok: true, latencyMs: 5 } },
      "2026-12-02T12:00:00.000Z",
    );
    assertEquals(Object.hasOwn(rows[0], "version"), false);
    assertEquals(Number.isInteger(rows[0].latency_ms), true);
  },
);
