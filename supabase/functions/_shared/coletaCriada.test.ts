import { assertEquals } from "jsr:@std/assert";
import { coletaCriadaUtil, dadosDaColetaCriada } from "./coletaCriada.ts";

Deno.test("le a grafia PascalCase do SOAP legado", () => {
  assertEquals(
    dadosDaColetaCriada({ PickupId: 991, ProtocolNumber: "QT-55" }),
    { idRte: "991", protocolo: "QT-55" },
  );
});

Deno.test("le a grafia camelCase do gateway", () => {
  assertEquals(
    dadosDaColetaCriada({ pickupId: "abc", protocolNumber: 42 }),
    { idRte: "abc", protocolo: "42" },
  );
});

Deno.test("desembrulha { data: ... } e nao inventa campo ausente", () => {
  assertEquals(dadosDaColetaCriada({ data: { Id: 7 } }), {
    idRte: "7",
    protocolo: null,
  });
});

Deno.test("resposta vazia ou invalida nao gera dado", () => {
  assertEquals(dadosDaColetaCriada(null), { idRte: null, protocolo: null });
  assertEquals(dadosDaColetaCriada("ok"), { idRte: null, protocolo: null });
  assertEquals(coletaCriadaUtil({ idRte: null, protocolo: null }), false);
  assertEquals(coletaCriadaUtil({ idRte: null, protocolo: "9" }), true);
});
