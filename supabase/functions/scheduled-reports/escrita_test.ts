import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { stub } from "https://deno.land/std@0.168.0/testing/mock.ts";
import { handler } from "./index.ts";

// Assimetria da rodada 1: `report_type` era recusado nas duas pontas, mas
// `filters` so no envio. Um create com filtro respondia 200, a tela dizia
// "Relatorio agendado criado!" e o cron depois nunca enviava aquele cadastro.
// Aqui se verifica que a recusa sai na hora, com o campo culpado, e que NADA
// chega ao banco.

Deno.env.set("SUPABASE_URL", "https://jvfhclubfpxrtrrazrgr.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");

const AUTH = { Authorization: "Bearer test-key" };
const opcoes = { sanitizeOps: false, sanitizeResources: false } as const;

async function chamar(corpo: unknown) {
  const chamadas: string[] = [];
  const falso = (entrada: unknown, init: RequestInit = {}) => {
    const url = String(
      typeof entrada === "string" ? entrada : (entrada as Request).url,
    );
    chamadas.push(`${(init.method ?? "GET").toUpperCase()} ${url}`);
    return Promise.resolve(
      new Response(JSON.stringify({ id: "r1", name: "x" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };
  // deno-lint-ignore no-explicit-any
  const fetchStub = stub(globalThis, "fetch", falso as any);
  try {
    const res = await handler(
      new Request("https://localhost/scheduled-reports", {
        method: "POST",
        headers: AUTH,
        body: JSON.stringify(corpo),
      }),
    );
    return { res, resposta: await res.json(), chamadas };
  } finally {
    fetchStub.restore();
  }
}

const BASE = {
  name: "Diario de entregas",
  report_type: "entregas",
  frequency: "daily",
  time_of_day: "08:00",
  recipients: ["cliente@exemplo.com"],
};

Deno.test({
  name: "create com filters recusa na gravacao, sem gravar nada",
  ...opcoes,
  async fn() {
    const { res, resposta, chamadas } = await chamar({
      action: "create",
      reportData: { ...BASE, filters: { cliente_id: "cliente-a" } },
    });

    assertEquals(res.status, 422);
    assertEquals(resposta.fields[0].path, "filters");
    assertEquals(String(resposta.message).includes("filters"), true);
    // Nenhum INSERT: o cadastro nao nasce quebrado para morrer no cron depois.
    assertEquals(chamadas.length, 0);
  },
});

Deno.test({
  name: "update com filters recusa na gravacao",
  ...opcoes,
  async fn() {
    const { res, resposta, chamadas } = await chamar({
      action: "update",
      reportId: "r1",
      reportData: { filters: { status: "entregue" } },
    });

    assertEquals(res.status, 422);
    assertEquals(resposta.fields[0].path, "filters");
    assertEquals(chamadas.length, 0);
  },
});

Deno.test({
  name: "create com filters vazio continua passando",
  ...opcoes,
  async fn() {
    const { res, resposta } = await chamar({
      action: "create",
      reportData: { ...BASE, filters: {} },
    });

    assertEquals(res.status, 200);
    assertEquals(resposta.success, true);
  },
});
