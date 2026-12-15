import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  ACOES_AO_CLIENTE,
  destinatarioDaAcao,
  enderecaCliente,
  enderecaTransportadora,
  janelaDoDia,
  requestIdEstavel,
} from "./avisoAoCliente.ts";

Deno.test("enderecaCliente: prazo e reagendamento enderecam o cliente", () => {
  assertEquals(enderecaCliente("send_custom"), true);
  assertEquals(enderecaCliente("send_reschedule_notice"), true);
});

Deno.test("enderecaCliente: canal interno e transportadora nao enderecam", () => {
  assertEquals(enderecaCliente("send_internal_alert"), false);
  assertEquals(enderecaCliente("send_carrier_pickup_alert"), false);
  assertEquals(enderecaCliente(null), false);
  assertEquals(enderecaCliente(undefined), false);
  assertEquals(ACOES_AO_CLIENTE.length, 7);
});

Deno.test("destinatarioDaAcao: transportadora e interno tem porta propria", () => {
  assertEquals(destinatarioDaAcao("send_carrier_pickup_alert"), "transportadora");
  assertEquals(destinatarioDaAcao("send_internal_alert"), "interno");
  assertEquals(destinatarioDaAcao("send_delay_alert"), "interno");
  assertEquals(enderecaTransportadora("send_carrier_pickup_alert"), true);
  assertEquals(enderecaTransportadora("send_internal_alert"), false);
});

Deno.test("destinatarioDaAcao: send_custom ambiguo falha fechado como cliente", () => {
  assertEquals(destinatarioDaAcao("send_custom"), "cliente");
  assertEquals(destinatarioDaAcao("send_custom", null), "cliente");
  assertEquals(destinatarioDaAcao("send_custom", "interno"), "interno");
});

Deno.test("requestIdEstavel: mesmo fato devolve o mesmo id", () => {
  const entrada = {
    acao: "send_custom",
    referencia: "entrega-123",
    template: "prazo_cliente",
    texto: "Seu envio esta atrasado",
  };
  assertEquals(requestIdEstavel(entrada), requestIdEstavel({ ...entrada }));
});

Deno.test("requestIdEstavel: situacao nova muda o id e destino muda o id", () => {
  const base = {
    acao: "send_custom",
    referencia: "entrega-123",
    template: "prazo_cliente",
    texto: "Seu envio esta atrasado",
  };
  const outroTexto = requestIdEstavel({
    ...base,
    texto: "Seu envio esta em risco",
  });
  const outroIndice = requestIdEstavel({ ...base, indice: 1 });
  assertEquals(outroTexto === requestIdEstavel(base), false);
  assertEquals(outroIndice === requestIdEstavel(base), false);
});

Deno.test("requestIdEstavel: janela do dia separa o alerta de hoje do de ontem", () => {
  const base = { acao: "send_delay_alert", texto: "Carga atrasada" };
  const hoje = requestIdEstavel({ ...base, janela: "2026-12-15" });
  const ontem = requestIdEstavel({ ...base, janela: "2026-12-14" });
  assertEquals(hoje === ontem, false);
  assertEquals(hoje === requestIdEstavel({ ...base, janela: "2026-12-15" }), true);
  assertEquals(hoje.includes("2026-12-15"), true);
});

Deno.test("janelaDoDia: data do dia comercial em Sao Paulo", () => {
  // 02:00 UTC de 16/12 ainda e 15/12 em Sao Paulo (UTC-3).
  assertEquals(janelaDoDia(new Date("2026-12-16T02:00:00Z")), "2026-12-15");
});

Deno.test("requestIdEstavel: sem referencia ainda devolve id utilizavel", () => {
  const id = requestIdEstavel({ acao: "send_custom", texto: "" });
  assertEquals(id.startsWith("loggi:send_custom:sem-referencia:"), true);
  assertEquals(id.length <= 120, true);
});