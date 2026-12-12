import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  descricaoDaReversa,
  motivoDaReversa,
  precisaLogisticaReversa,
  prioridadeDaReversa,
} from "./logisticaReversa.ts";

Deno.test("recusa e devolucao por excecao abrem reversa", () => {
  assertEquals(precisaLogisticaReversa({ exception: "recusa" }), true);
  assertEquals(precisaLogisticaReversa({ exception: "devolucao" }), true);
});

Deno.test("codigos 25 e 100-103 abrem reversa", () => {
  for (const codigo of [25, 100, 101, 102, 103, "25", "102"]) {
    assertEquals(precisaLogisticaReversa({ codigo }), true, String(codigo));
  }
});

Deno.test("tentativa, avaria ou codigo operacional nao abrem reversa", () => {
  assertEquals(precisaLogisticaReversa({ exception: "tentativa" }), false);
  assertEquals(precisaLogisticaReversa({ exception: "avaria" }), false);
  assertEquals(precisaLogisticaReversa({ exception: null, codigo: 204 }), false);
  assertEquals(precisaLogisticaReversa({}), false);
});

Deno.test("motivo e prioridade seguem a excecao", () => {
  assertEquals(
    motivoDaReversa({ exception: "recusa" }),
    "Recusa do destinatário",
  );
  assertEquals(
    motivoDaReversa({ exception: "devolucao" }),
    "Devolução ao remetente",
  );
  // recusa sem excecao canonica, mas com NF recusada
  assertEquals(
    motivoDaReversa({ recusaNf: "12345" }),
    "Recusa do destinatário",
  );
  assertEquals(prioridadeDaReversa({ exception: "devolucao" }), "alta");
  assertEquals(prioridadeDaReversa({ exception: "recusa" }), "media");
});

Deno.test("descricao junta entrega, NF, motivo e evento", () => {
  assertEquals(
    descricaoDaReversa(
      { exception: "recusa", motivo: "cliente recusou", descricao: "Recusa do destinatário" },
      { numeroEntrega: "RTE-1", nf: "NF-9" },
    ),
    "Entrega RTE-1 · NF NF-9 · cliente recusou · Recusa do destinatário",
  );
  assertEquals(descricaoDaReversa({}), null);
});
