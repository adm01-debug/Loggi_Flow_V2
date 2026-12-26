/** Contrato v1 do `whatsapp-notification` — etapa 048. */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { ACOES, acaoDesconhecida, v1 } from "./contract.ts";

const ID = "0b8f2b4e-1c2d-4e3f-8a9b-1c2d3e4f5a6b";

function ok(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
  return r.data;
}

function falha(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assertEquals(r.success, false, "deveria recusar");
  if (!r.success) {
    const caminhos = r.error.issues.map((i) => i.path.join("."));
    assertEquals(
      caminhos.some((c) => c === caminho || c.startsWith(`${caminho}.`)),
      true,
      `esperava erro em ${caminho}, veio ${caminhos.join("|") || "(vazio)"}`,
    );
  }
}

Deno.test("as doze acoes da interface estao no contrato", () => {
  assertEquals(ACOES.length, 12);
});

Deno.test("todas as acoes aceitam corpo minimo valido", () => {
  for (const acao of ACOES) {
    const minimo: Record<string, unknown> = { action: acao };
    if (acao === "send_status_update" || acao === "send_status_marco") {
      minimo.entrega_id = ID;
    }
    if (acao === "send_status_marco") minimo.marco = "entregue";
    ok(minimo);
  }
});

Deno.test("send_status_update exige entrega_id uuid", () => {
  falha({ action: "send_status_update" }, "entrega_id");
  falha({ action: "send_status_update", entrega_id: "123" }, "entrega_id");
});

Deno.test("send_status_marco so aceita os quatro marcos", () => {
  ok({ action: "send_status_marco", entrega_id: ID, marco: "saiu_entrega" });
  falha(
    { action: "send_status_marco", entrega_id: ID, marco: "em_transito" },
    "marco",
  );
});

Deno.test("send_internal_alert nao exige phone (vai pelo DP)", () => {
  const d = ok({
    action: "send_internal_alert",
    variables: { message: "Alerta do LogiFlow" },
  });
  assertEquals(d.action, "send_internal_alert");
});

Deno.test("send_custom aceita destinatario", () => {
  ok({
    action: "send_custom",
    destinatario: "interno",
    phone: "+5511999999999",
  });
  falha({ action: "send_custom", destinatario: "ninguem" }, "destinatario");
});

Deno.test("variables tem que ser Record<string,string>", () => {
  ok({ action: "send_delay_alert", variables: { minutos: "30" } });
  falha(
    { action: "send_delay_alert", variables: { minutos: 30 } },
    "variables",
  );
});

Deno.test(
  "texto de variavel nao tem teto por valor (paridade com o handler)",
  () => {
    // O handler nao media tamanho de variavel; o canal corta em TEXTO_MAX = 4096
    // ja aparado (`_shared/zappMensagens.ts:14,144`). Medido: com o teto de 2000
    // o alerta critico de `log-security-event` e o resumo de `scheduled-reports`
    // saiam com `variables.message:too_big`.
    ok({ action: "send_delay_alert", variables: { motivo: "a".repeat(2001) } });
    ok({
      action: "send_internal_alert",
      variables: { message: "a".repeat(4096) },
    });
  },
);

Deno.test("phone aceita JID de grupo e e-mail de colaborador", () => {
  // `normalizeDestino` devolve a string intacta quando ela tem `@`
  // (`index.ts:991-995`). Com `min(8).max(20)` os dois davam `phone:too_big`.
  ok({ action: "send_custom", phone: "120363041234567890@g.us" });
  ok({
    action: "send_custom",
    destinatario: "interno",
    phone: "colaborador.sobrenome@empresaexemplo.com.br",
  });
});

Deno.test("acao desconhecida e detectada (vira 422)", () => {
  assertEquals(acaoDesconhecida({ action: "send_nada" }), true);
  assertEquals(acaoDesconhecida({ action: "send_custom" }), false);
  assertEquals(acaoDesconhecida(undefined), true);
});
