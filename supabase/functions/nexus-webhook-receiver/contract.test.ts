/** Contrato v1 do `nexus-webhook-receiver` — etapa 043. */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { v1 } from "./contract.ts";

function ok(corpo: unknown): Record<string, unknown> {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
  return r.data as Record<string, unknown>;
}

function falha(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assertEquals(r.success, false, "deveria recusar");
  if (!r.success) {
    const caminhos = r.error.issues.map((i) => i.path.join("."));
    assertEquals(
      caminhos.includes(caminho),
      true,
      `esperava erro em ${caminho}, veio ${caminhos.join("|") || "(vazio)"}`,
    );
  }
}

Deno.test("messages.upsert com key.remoteJid passa", () => {
  const d = ok({
    event: "messages.upsert",
    data: {
      key: { remoteJid: "5511999999999@s.whatsapp.net", id: "ABC123" },
      message: { conversation: "ola" },
    },
  });
  assertEquals(d.event, "messages.upsert");
});

Deno.test("messages.upsert sem data.key recusa apontando data.key", () => {
  falha({ event: "messages.upsert", data: {} }, "data.key");
});

Deno.test("messages.upsert com remoteJid sem telefone recusa", () => {
  falha(
    {
      event: "messages.upsert",
      data: { key: { remoteJid: "status@broadcast" } },
    },
    "data.key.remoteJid",
  );
});

Deno.test("messages.upsert sem eventId ainda passa (chave pelo remoteJid)", () => {
  ok({
    event: "messages.upsert",
    data: { key: { remoteJid: "5511888888888@s.whatsapp.net" } },
  });
});

Deno.test("generic_api com carrier_id e text passa", () => {
  const d = ok({
    source: "generic_api",
    carrier_id: "RTE",
    text: "Pedido entregue",
    cotacao_id: "0b8f2b4e-1c2d-4e3f-8a9b-1c2d3e4f5a6b",
  });
  assertEquals(d.source, "generic_api");
});

Deno.test("generic_api sem text recusa apontando text", () => {
  falha({ source: "generic_api", carrier_id: "RTE" }, "text");
});

Deno.test("generic_api sem carrier_id recusa", () => {
  falha({ source: "generic_api", text: "x" }, "carrier_id");
});

Deno.test("generic_api com cotacao_id que nao e uuid recusa", () => {
  falha(
    { source: "generic_api", carrier_id: "RTE", text: "x", cotacao_id: "123" },
    "cotacao_id",
  );
});

Deno.test("corpo sem event e sem source recusa apontando event", () => {
  falha({ foo: "bar" }, "event");
  falha({ event: "connection.update" }, "event");
});

Deno.test("body acima de 128 KB recusa", () => {
  falha(
    {
      source: "generic_api",
      carrier_id: "RTE",
      text: "a".repeat(140 * 1024),
    },
    "",
  );
});

Deno.test("text acima de 64 KB recusa mesmo com body dentro de 128 KB", () => {
  falha(
    { source: "generic_api", carrier_id: "RTE", text: "a".repeat(70 * 1024) },
    "text",
  );
});