// Etapa 073: `filters` do external-db-bridge vira schema (coluna identificador,
// operador da lista, valor que combina com o operador). Antes, o valor passava
// como qualquer coisa — inclusive objeto — e o erro só aparecia no banco
// externo, longe de quem chamou.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as externalDbBridge } from "../../external-db-bridge/index.ts";

Deno.env.set("SUPABASE_URL", "https://local.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
Deno.env.set(
  "SUPABASE_SERVICE_ROLE_KEY",
  "service-role-key-de-teste-0123456789",
);

function postar(corpo: unknown) {
  return new Request("http://local/external-db-bridge", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify(corpo),
  });
}

async function conferir422(filters: unknown) {
  Deno.env.set("EXTERNAL_DB_ALLOWED_TABLES", "pedidos");
  try {
    const res = await externalDbBridge(
      postar({ action: "select", table: "pedidos", filters }),
    );
    assertEquals(res.status, 422);
    const corpo = await res.json();
    // Envelope unico dos contratos: `{code, message, fields[]}`. Era
    // `{error, field}` ate o schema de `external-db-bridge` ser ligado ao
    // handler; a recusa e o `path` continuam os mesmos, so o formato mudou.
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(
      (corpo.fields as { path: string }[]).map((f) => f.path),
      ["filters"],
    );
    return corpo.message as string;
  } finally {
    Deno.env.delete("EXTERNAL_DB_ALLOWED_TABLES");
  }
}

Deno.test("etapa 073: filters que nao e array responde 422", async () => {
  await conferir422({ column: "id", operator: "eq", value: 1 });
});

Deno.test("etapa 073: operador fora da lista responde 422", async () => {
  const m = await conferir422([
    { column: "id", operator: "regex", value: ".*" },
  ]);
  assertEquals(m.includes("filter operator"), true);
});

Deno.test(
  "etapa 073: coluna que nao e identificador responde 422",
  async () => {
    await conferir422([{ column: "id) or 1=1 --", operator: "eq", value: 1 }]);
  },
);

Deno.test("etapa 073: valor de objeto responde 422", async () => {
  await conferir422([
    { column: "id", operator: "eq", value: { nested: true } },
  ]);
});

Deno.test("etapa 073: is so aceita null ou boolean", async () => {
  await conferir422([{ column: "deleted_at", operator: "is", value: "null" }]);
});

Deno.test("etapa 073: in exige array nao vazio de escalares", async () => {
  await conferir422([{ column: "id", operator: "in", value: [] }]);
  await conferir422([{ column: "id", operator: "in", value: [{ a: 1 }] }]);
});

Deno.test("etapa 073: campo desconhecido no filtro responde 422", async () => {
  const m = await conferir422([
    { column: "id", operator: "eq", value: 1, extra: "x" },
  ]);
  assertEquals(m.includes("unknown field"), true);
});

Deno.test(
  "etapa 073: filtro valido passa da validacao (senao 503 de banco nao configurado)",
  async () => {
    Deno.env.set("EXTERNAL_DB_ALLOWED_TABLES", "pedidos");
    Deno.env.delete("EXTERNAL_SUPABASE_URL");
    Deno.env.delete("EXTERNAL_SUPABASE_SERVICE_KEY");
    try {
      const res = await externalDbBridge(
        postar({
          action: "select",
          table: "pedidos",
          filters: [
            { column: "id", operator: "eq", value: 1 },
            { column: "status", operator: "in", value: ["pago", "enviado"] },
            { column: "deleted_at", operator: "is", value: null },
          ],
        }),
      );
      assertEquals(res.status, 503);
      assertEquals((await res.json()).error, "SERVICE_UNAVAILABLE");
    } finally {
      Deno.env.delete("EXTERNAL_DB_ALLOWED_TABLES");
    }
  },
);
