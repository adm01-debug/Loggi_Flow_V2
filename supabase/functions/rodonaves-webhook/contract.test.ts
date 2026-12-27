/**
 * Contrato v1 do `rodonaves-webhook` — etapa 041.
 *
 * Os corpos seguem `TrackingEventResponse` do OpenAPI da Rodonaves e as chaves
 * que o handler le (`index.ts:104`). Cruzar os dois foi o objetivo da etapa.
 */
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

Deno.test("ocorrencia com nf_numero e status_code passa", () => {
  const d = ok({
    nf_numero: "12345",
    status_code: "05",
    status_descricao: "Em transito",
    data_evento: "2026-12-19T08:00:00-03:00",
    event_code: "05",
    proceda_code: "01",
    occurred_at: "2026-12-19T08:00:00-03:00",
    recebedor: "Maria",
  });
  assertEquals(d.status_code, "05");
});

Deno.test("codigo_rastreamento sozinho basta (alternativa a NF)", () => {
  ok({ codigo_rastreamento: "RTE-999", status_code: "10" });
});

Deno.test("sem NF e sem codigo de rastreio recusa apontando nf_numero", () => {
  falha({ status_code: "05" }, "nf_numero");
});

Deno.test("sem status_code recusa", () => {
  falha({ nf_numero: "123", status_code: "" }, "status_code");
});

Deno.test(
  "event_code e proceda_code: texto do OpenAPI e numero do gateway",
  () => {
    ok({ nf_numero: "1", status_code: "05", event_code: "07" });
    // Afrouxado ao ligar o schema ao handler: o handler nunca le `event_code` de
    // dentro do corpo v1, entao o gateway que manda numero ja era processado.
    assertEquals(
      ok({ nf_numero: "1", status_code: "05", event_code: 7 }).event_code,
      7,
    );
  },
);

Deno.test("data_evento aceita ISO-8601 e epoch", () => {
  ok({
    nf_numero: "1",
    status_code: "05",
    data_evento: "2026-12-19T08:00:00Z",
  });
  ok({ nf_numero: "1", status_code: "05", data_evento: 1766120000000 });
});

Deno.test("new_date_schedule (reagendamento) e aceito", () => {
  ok({
    nf_numero: "1",
    status_code: "22",
    new_date_schedule: "2026-12-22T00:00:00-03:00",
    historic_id: 3,
  });
});

Deno.test("event_id opcional: sem ele a chave vem de NF-status-data", () => {
  assertEquals(ok({ nf_numero: "1", status_code: "05" }).event_id, undefined);
});

Deno.test("body acima de 64 KB recusa", () => {
  falha({ nf_numero: "1", status_code: "05", blob: "a".repeat(70 * 1024) }, "");
});

Deno.test("campo extra do gateway nao derruba o evento (passthrough)", () => {
  const d = ok({
    nf_numero: "1",
    status_code: "05",
    campo_novo_do_gateway: { qualquer: true },
  });
  assertEquals(d.campo_novo_do_gateway, {
    qualquer: true,
  });
});
