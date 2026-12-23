import { assertEquals } from "jsr:@std/assert@1";
import { decidirApuracao } from "./freteFinal.ts";

const ENTREGA = "6d1a4f2e-9c3b-4a58-8f21-0b7e5c9d1234";

Deno.test("decidirApuracao: pedido minimo vira chamada da RPC", () => {
  const d = decidirApuracao({ entrega_id: ENTREGA, frete_real: 300 });
  assertEquals(d, {
    ok: true,
    chamada: {
      rpc: "loggi_apurar_frete_final",
      args: { p_entrega_id: ENTREGA, p_frete_real: 300 },
    },
  });
});

Deno.test("decidirApuracao: estimado opcional entra quando vem", () => {
  const d = decidirApuracao({
    entrega_id: ENTREGA,
    frete_real: 300.456,
    frete_estimado: 220.004,
  });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.chamada.args, {
    p_entrega_id: ENTREGA,
    p_frete_real: 300.46,
    p_frete_estimado: 220,
  });
});

Deno.test("decidirApuracao: estimado nulo nao vira argumento", () => {
  const d = decidirApuracao({
    entrega_id: ENTREGA,
    frete_real: 10,
    frete_estimado: null,
  });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.chamada.args, { p_entrega_id: ENTREGA, p_frete_real: 10 });
});

Deno.test("decidirApuracao: entrega_id fora do formato e recusado", () => {
  assertEquals(decidirApuracao({ entrega_id: "e1", frete_real: 1 }), {
    ok: false,
    erro: "ENTREGA_ID_INVALIDO",
  });
  assertEquals(decidirApuracao({ frete_real: 1 }), {
    ok: false,
    erro: "ENTREGA_ID_INVALIDO",
  });
});

Deno.test(
  "decidirApuracao: frete negativo, texto ou absurdo e recusado",
  () => {
    for (const valor of [-1, "300", null, undefined, 1_000_001, Number.NaN]) {
      assertEquals(
        decidirApuracao({ entrega_id: ENTREGA, frete_real: valor }),
        { ok: false, erro: "FRETE_REAL_INVALIDO" },
      );
    }
  },
);

Deno.test("decidirApuracao: estimado invalido derruba o pedido inteiro", () => {
  assertEquals(
    decidirApuracao({
      entrega_id: ENTREGA,
      frete_real: 10,
      frete_estimado: -5,
    }),
    { ok: false, erro: "FRETE_ESTIMADO_INVALIDO" },
  );
});
