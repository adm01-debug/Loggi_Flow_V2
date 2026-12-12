import { assertEquals } from "jsr:@std/assert@1";
import {
  INTERVALO_CONSULTA_HORAS,
  janelaDeColetas,
  precisaConsultarColeta,
  protocoloDaColeta,
} from "./coletasConsultaRte.ts";

Deno.test("protocoloDaColeta aceita numero e texto numerico", () => {
  assertEquals(protocoloDaColeta({ protocolo_cotacao: 1234 }), 1234);
  assertEquals(protocoloDaColeta({ protocolo_cotacao: "1234" }), 1234);
  assertEquals(
    protocoloDaColeta({ payload: { protocolo_cotacao: "987" } }),
    987,
  );
});

Deno.test("protocoloDaColeta nao inventa com vazio ou invalido", () => {
  assertEquals(protocoloDaColeta({}), null);
  assertEquals(protocoloDaColeta({ protocolo_cotacao: "" }), null);
  assertEquals(protocoloDaColeta({ protocolo_cotacao: "abc" }), null);
  assertEquals(protocoloDaColeta({ protocolo_cotacao: 0 }), null);
});

Deno.test("sem protocolo a coleta nunca e consultada", () => {
  assertEquals(precisaConsultarColeta({}, new Date("2026-12-13T10:00:00Z")), false);
});

Deno.test("primeira consulta acontece na hora", () => {
  assertEquals(
    precisaConsultarColeta(
      { protocolo_cotacao: 10 },
      new Date("2026-12-13T10:00:00Z"),
    ),
    true,
  );
});

Deno.test("consulta recente espera o intervalo", () => {
  const agora = new Date("2026-12-13T10:00:00Z");
  const payload = { consulta_rte_em: "2026-12-13T09:00:00Z" };
  assertEquals(
    precisaConsultarColeta({ protocolo_cotacao: 10, payload }, agora),
    false,
  );

  const antiga = { consulta_rte_em: "2026-12-13T06:00:00Z" };
  assertEquals(
    precisaConsultarColeta(
      { protocolo_cotacao: 10, payload: antiga },
      agora,
      INTERVALO_CONSULTA_HORAS,
    ),
    true,
  );
});

Deno.test("janelaDeColetas cobre hoje e amanha", () => {
  const { inicio, fim } = janelaDeColetas(new Date("2026-12-13T15:30:00Z"));
  assertEquals(new Date(inicio).getUTCHours() >= 0, true);
  const dias = (new Date(fim).getTime() - new Date(inicio).getTime()) / 86_400_000;
  assertEquals(dias, 2);
});
