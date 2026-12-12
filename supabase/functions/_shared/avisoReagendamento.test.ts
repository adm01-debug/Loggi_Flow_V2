import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

import {
  LIMITE_AVISOS_POR_ENVIO,
  dataCurta,
  mensagemDeReagendamento,
  podeAvisarReagendamento,
} from "./avisoReagendamento.ts";

Deno.test("dataCurta aceita ISO e YYYY-MM-DD", () => {
  assertEquals(dataCurta("2026-12-20"), "20/12/2026");
  assertEquals(dataCurta("2026-12-20T13:00:00.000Z"), "20/12/2026");
});

Deno.test("dataCurta nao inventa data", () => {
  assertEquals(dataCurta("amanha"), null);
  assertEquals(dataCurta(""), null);
  assertEquals(dataCurta(null), null);
});

Deno.test("podeAvisarReagendamento respeita o teto", () => {
  assertEquals(podeAvisarReagendamento({ jaEnviados: 0 }), true);
  assertEquals(
    podeAvisarReagendamento({ jaEnviados: LIMITE_AVISOS_POR_ENVIO - 1 }),
    true,
  );
  assertEquals(
    podeAvisarReagendamento({ jaEnviados: LIMITE_AVISOS_POR_ENVIO }),
    false,
  );
  assertEquals(podeAvisarReagendamento({ jaEnviados: 2, limite: 2 }), false);
  assertEquals(podeAvisarReagendamento({ jaEnviados: 0, limite: 0 }), false);
});

Deno.test("mensagemDeReagendamento diz a data nova e o motivo", () => {
  const texto = mensagemDeReagendamento({
    numeroEntrega: "NF-900",
    previsaoNova: "2026-12-20",
    previsaoAnterior: "2026-12-15T13:00:00Z",
    motivo: "Cliente ausente",
  });
  assertEquals(texto?.includes("NF-900"), true);
  assertEquals(texto?.includes("15/12/2026"), true);
  assertEquals(texto?.includes("20/12/2026"), true);
  assertEquals(texto?.includes("Cliente ausente"), true);
});

Deno.test("mensagemDeReagendamento sem data nova devolve null", () => {
  assertEquals(
    mensagemDeReagendamento({ numeroEntrega: "NF-900", previsaoNova: "x" }),
    null,
  );
});
