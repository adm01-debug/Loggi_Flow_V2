import { assertEquals } from "jsr:@std/assert@1";
import {
  agruparPedidosEmColetas,
  decidirColetaAposFaturamento,
  modoDeAprovacao,
  proximaDataDeColeta,
} from "./coletaAutomatica.ts";

// 2026-12-17 e uma quinta-feira.
const quinta = (hora: number) => new Date(2026, 11, 17, hora, 0, 0);

Deno.test("antes do corte coleta no proximo dia util", () => {
  assertEquals(proximaDataDeColeta(quinta(9)), "2026-12-18");
});

Deno.test("depois do corte pula um dia util", () => {
  assertEquals(proximaDataDeColeta(quinta(16)), "2026-12-21");
});

Deno.test("sexta antes do corte cai na segunda", () => {
  assertEquals(proximaDataDeColeta(new Date(2026, 11, 18, 10, 0, 0)), "2026-12-21");
});

Deno.test("sexta depois do corte tambem cai na segunda", () => {
  assertEquals(proximaDataDeColeta(new Date(2026, 11, 18, 18, 0, 0)), "2026-12-21");
});

Deno.test("sem nota fiscal nao agenda", () => {
  assertEquals(decidirColetaAposFaturamento({ agora: quinta(9), notaFiscal: "  " }), {
    agendar: false,
    motivo: "sem_nota_fiscal",
  });
});

Deno.test("com nota fiscal devolve data e motivo do corte", () => {
  assertEquals(decidirColetaAposFaturamento({ agora: quinta(9), notaFiscal: "44" }), {
    agendar: true,
    data: "2026-12-18",
    motivo: "antes_do_corte",
  });
  assertEquals(decidirColetaAposFaturamento({ agora: quinta(17), notaFiscal: "44" }), {
    agendar: true,
    data: "2026-12-21",
    motivo: "depois_do_corte",
  });
});

Deno.test("agrupa pedidos do mesmo dia e remetente", () => {
  const grupos = agruparPedidosEmColetas([
    { data: "2026-12-18", remetenteDocumento: "11", remetenteNome: "A", volumes: 2 },
    { data: "2026-12-18", remetenteDocumento: "11", volumes: 1, pesoKg: 5 },
    { data: "2026-12-18", remetenteDocumento: "22", remetenteNome: "B", volumes: 3 },
    { data: "2026-12-19", remetenteDocumento: "11", volumes: 4 },
  ]);
  assertEquals(grupos.length, 3);
  assertEquals(grupos[0], {
    data: "2026-12-18",
    remetenteDocumento: "11",
    remetenteNome: "A",
    volumes: 3,
    pesoKg: 5,
    pedidos: 2,
  });
  assertEquals(grupos.map((g) => g.data), ["2026-12-18", "2026-12-18", "2026-12-19"]);
});

Deno.test("pedido sem data ou remetente e ignorado", () => {
  assertEquals(
    agruparPedidosEmColetas([
      { data: "", remetenteDocumento: "11", volumes: 1 },
      { data: "2026-12-18", remetenteDocumento: " ", volumes: 1 },
    ]),
    [],
  );
});

Deno.test("aprovacao padrao e confirmar", () => {
  assertEquals(modoDeAprovacao(undefined), "confirmar");
  assertEquals(modoDeAprovacao("AUTOMATICA"), "automatica");
  assertEquals(modoDeAprovacao("outra coisa"), "confirmar");
});
