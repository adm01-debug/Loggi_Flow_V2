import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  agruparPedidosDoDia,
  coletaNaoFeita,
  montarPedidoDeColeta,
} from "./pedidoColeta.ts";

const pedido = {
  numeroColeta: "COL-2026-0100",
  transportadora: "Braspress",
  remetente: "Promo Brindes",
  enderecoColeta: "Rua A, 10 - Sao Paulo/SP",
  contatoColeta: "(11) 99999-0000",
  volumes: 4,
  pesoKg: 32.5,
  pesoCubadoKg: 41.2,
  nfs: ["123456", "123457"],
  dataPrevista: "2026-12-15T12:00:00.000Z",
  janela: "09h as 15h",
};

Deno.test("108: pedido de coleta traz remetente, volumes, peso, cubagem, NF e janela", () => {
  const texto = montarPedidoDeColeta(pedido);
  assertStringIncludes(texto.assunto, "COL-2026-0100");
  assertStringIncludes(texto.assunto, "15/12/2026");
  assertStringIncludes(texto.corpo, "Endereço: Rua A, 10");
  assertStringIncludes(texto.corpo, "Volumes: 4");
  assertStringIncludes(texto.corpo, "Peso: 32,5 kg");
  assertStringIncludes(texto.corpo, "Peso cubado: 41,2 kg");
  assertStringIncludes(texto.corpo, "NF(s): 123456, 123457");
  assertStringIncludes(texto.corpo, "Janela: 09h as 15h");
});

Deno.test("108: coleta sem data e sem NF continua valida", () => {
  const texto = montarPedidoDeColeta({
    numeroColeta: "COL-1",
    enderecoColeta: "Rua B, 20",
  });
  assertStringIncludes(texto.assunto, "a combinar");
  assertStringIncludes(texto.corpo, "NF(s): -");
  assertStringIncludes(texto.corpo, "Endereço: Rua B, 20");
});

Deno.test("110: agrupa o mesmo dia e transportadora num pedido so", () => {
  const grupos = agruparPedidosDoDia([
    pedido,
    { ...pedido, numeroColeta: "COL-2026-0101", volumes: 2, pesoKg: 7.5, nfs: ["123458"] },
    { ...pedido, numeroColeta: "COL-2026-0102", transportadora: "Total Express" },
  ]);
  assertEquals(grupos.length, 2);
  const brpress = grupos.find((g) => g.transportadora === "Braspress")!;
  assertEquals(brpress.coletas.length, 2);
  assertEquals(brpress.volumes, 6);
  assertEquals(brpress.pesoKg, 40);
  assertEquals(brpress.nfs, ["123456", "123457", "123458"]);
  assertStringIncludes(brpress.texto.corpo, "COL-2026-0100, COL-2026-0101");
});

Deno.test("110: coleta sem data fica em grupo proprio", () => {
  const grupos = agruparPedidosDoDia([
    pedido,
    { ...pedido, numeroColeta: "COL-sem-data", dataPrevista: null },
  ]);
  assertEquals(grupos.length, 2);
  assertEquals(grupos.find((g) => g.data === null)?.coletas, ["COL-sem-data"]);
});

Deno.test("112: coleta de ontem sem evento alerta", () => {
  const r = coletaNaoFeita({
    status: "solicitada",
    dataPrevista: "2026-12-13T12:00:00.000Z",
    agora: new Date("2026-12-15T12:00:00.000Z"),
  });
  assertEquals(r.alerta, true);
  assertStringIncludes(r.motivo, "13/12/2026");
});

Deno.test("112: coleta do mesmo dia nao alerta", () => {
  assertEquals(
    coletaNaoFeita({
      status: "solicitada",
      dataPrevista: "2026-12-15T12:00:00.000Z",
      agora: new Date("2026-12-15T18:00:00.000Z"),
    }).alerta,
    false,
  );
});

Deno.test("112: coleta ja recebida nao alerta", () => {
  assertEquals(
    coletaNaoFeita({
      status: "chegou_expedicao",
      dataPrevista: "2026-12-01T12:00:00.000Z",
      agora: new Date("2026-12-15T12:00:00.000Z"),
    }).alerta,
    false,
  );
});
