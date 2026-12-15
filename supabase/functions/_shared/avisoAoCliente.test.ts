import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  ACOES_AO_CLIENTE,
  enderecaCliente,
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
  assertEquals(ACOES_AO_CLIENTE.length, 2);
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

Deno.test("requestIdEstavel: sem referencia ainda devolve id utilizavel", () => {
  const id = requestIdEstavel({ acao: "send_custom", texto: "" });
  assertEquals(id.startsWith("loggi:send_custom:sem-referencia:"), true);
  assertEquals(id.length <= 120, true);
});
