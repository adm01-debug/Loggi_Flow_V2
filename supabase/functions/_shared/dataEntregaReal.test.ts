import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  camposDaEntregaConfirmada,
  dataRealDaEntrega,
  MOTIVO_SEM_DATA_REAL,
  semDataReal,
} from "./dataEntregaReal.ts";

Deno.test(
  "data da transportadora vale como veio, com o fuso de Brasilia",
  () => {
    assertEquals(
      dataRealDaEntrega("2026-06-19T08:00:00"),
      "2026-06-19T11:00:00.000Z",
    );
    assertEquals(
      dataRealDaEntrega("2026-06-19T08:00:00.123"),
      "2026-06-19T11:00:00.123Z",
    );
    assertEquals(
      dataRealDaEntrega("19/06/2026 08:00"),
      "2026-06-19T11:00:00.000Z",
    );
    assertEquals(
      dataRealDaEntrega("2026-06-19T08:00:00Z"),
      "2026-06-19T08:00:00.000Z",
    );
    assertEquals(dataRealDaEntrega(1781856000), "2026-06-19T08:00:00.000Z");
    assertEquals(dataRealDaEntrega(1781856000000), "2026-06-19T08:00:00.000Z");
  },
);

Deno.test("sem data legivel nao ha data, nunca a hora de agora", () => {
  for (const bruta of [null, undefined, "", "  ", "ontem", 0, -1, NaN, {}]) {
    assertEquals(dataRealDaEntrega(bruta), null);
  }
});

Deno.test(
  "sem data real grava o motivo e preserva a observacao que havia",
  () => {
    assertEquals(camposDaEntregaConfirmada(null, null), {
      observacoes: `${MOTIVO_SEM_DATA_REAL}.`,
    });
    assertEquals(camposDaEntregaConfirmada("", "Portão azul"), {
      observacoes: `Portão azul\n${MOTIVO_SEM_DATA_REAL}.`,
    });
  },
);

Deno.test("o motivo nao se repete e a marca segura a rotina de reparo", () => {
  const marcada = `Portão azul\n${MOTIVO_SEM_DATA_REAL}.`;
  assertEquals(camposDaEntregaConfirmada(undefined, marcada), {});
  assertEquals(semDataReal(marcada), true);
  assertEquals(semDataReal(null), false);
});

Deno.test("com data real so a data e gravada", () => {
  assertEquals(camposDaEntregaConfirmada("2026-06-19 08:00", "x"), {
    data_entrega_efetiva: "2026-06-19T11:00:00.000Z",
  });
});

Deno.test(
  "nenhuma funcao grava a hora de agora como data de entrega",
  async () => {
    for (const funcao of [
      "rodonaves-api",
      "rodonaves-webhook",
      "carrier-webhook-receiver",
      "nexus-auto-healing",
    ]) {
      const fonte = await Deno.readTextFile(
        new URL(`../${funcao}/index.ts`, import.meta.url),
      );
      assertEquals(
        /data_entrega_efetiva\s*[:=][^;,}]*new Date\(\)/.test(fonte),
        false,
        funcao,
      );
    }
  },
);
