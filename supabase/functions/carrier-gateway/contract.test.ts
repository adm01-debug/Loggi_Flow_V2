/**
 * Contrato de entrada do `carrier-gateway`: o que o schema recusa e o que ele
 * NAO pode passar a recusar.
 *
 * A regra da leva e que ligar o schema so muda o FORMATO da recusa, nunca o
 * conjunto do que e recusado — os casos de "continua aceito" abaixo sao a prova
 * disso, medidos contra `texto()` do roteador (`_shared/carrierGateway.ts:89-91`).
 */
// Primeiro import de proposito: seta o ambiente antes de o handler subir.
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { CARRIER_SLUGS, v1 } from "./contract.ts";
import { handler } from "./index.ts";

const MENOR_CORPO_VALIDO = { carrier: "rodonaves", operation: "quote" };
const CABECALHOS = {
  "content-type": "application/json",
  Authorization: "Bearer service-de-teste",
};

Deno.test("o catalogo do schema e o do registro da function", () => {
  assertEquals(CARRIER_SLUGS, [
    "rodonaves",
    "lalamove",
    "melhor-envio",
    "braspress",
    "total-express",
    "frota",
  ]);
});

Deno.test("menor corpo valido passa no schema", () => {
  assertEquals(v1.safeParse(MENOR_CORPO_VALIDO).success, true);
});

Deno.test("caixa alta e espaco em volta continuam aceitos", () => {
  // `texto()` fazia `trim().toLowerCase()` antes de comparar: era aceito.
  const r = v1.safeParse({ carrier: "  BRASPRESS ", operation: " Quote " });
  assertEquals(r.success, true);
});

Deno.test("payload, dryRun e idempotencyKey nao sao tipados", () => {
  for (const extra of [
    { payload: { qualquer: "coisa" } },
    { payload: "texto" },
    { payload: null },
    { dryRun: "sim" },
    { dryRun: null },
    { idempotencyKey: 12345 },
    { idempotencyKey: null },
  ]) {
    const r = v1.safeParse({ ...MENOR_CORPO_VALIDO, ...extra });
    assert(r.success, `recusou ${JSON.stringify(extra)}`);
  }
});

Deno.test("campo extra passa (passthrough)", () => {
  const r = v1.safeParse({ ...MENOR_CORPO_VALIDO, campo_que_nao_existe: "x" });
  assertEquals(r.success, true);
});

Deno.test("carrier e operation invalidos dao UM erro por campo", () => {
  for (const caso of [
    { corpo: {}, paths: ["carrier", "operation"] },
    { corpo: { ...MENOR_CORPO_VALIDO, carrier: null }, paths: ["carrier"] },
    { corpo: { ...MENOR_CORPO_VALIDO, carrier: 12345 }, paths: ["carrier"] },
    { corpo: { ...MENOR_CORPO_VALIDO, carrier: "" }, paths: ["carrier"] },
    { corpo: { ...MENOR_CORPO_VALIDO, carrier: "   " }, paths: ["carrier"] },
    {
      corpo: { ...MENOR_CORPO_VALIDO, carrier: "correios" },
      paths: ["carrier"],
    },
    { corpo: { ...MENOR_CORPO_VALIDO, operation: "" }, paths: ["operation"] },
    {
      corpo: { ...MENOR_CORPO_VALIDO, operation: "voar" },
      paths: ["operation"],
    },
  ]) {
    const r = v1.safeParse(caso.corpo);
    assert(!r.success, `aceitou ${JSON.stringify(caso.corpo)}`);
    assertEquals(
      r.error.issues.map((i) => i.path.join(".")),
      caso.paths,
      `paths de ${JSON.stringify(caso.corpo)}`,
    );
  }
});

Deno.test(
  "handler: corpo invalido sai 422 com o campo no envelope",
  async () => {
    stubarFetch();
    try {
      const res = await invoke(handler, {
        body: { ...MENOR_CORPO_VALIDO, carrier: "correios" },
        headers: CABECALHOS,
      });
      assertEquals(res.status, 422);
      const corpo = res.json as {
        code: string;
        fields: { path: string }[];
        version: string;
      };
      assertEquals(corpo.code, "VALIDATION_FAILED");
      assertEquals(
        corpo.fields.map((f) => f.path),
        ["carrier"],
      );
      assertEquals(corpo.version, "v1");
    } finally {
      restaurarFetch();
    }
  },
);

Deno.test(
  "handler: menor corpo valido nao e recusado pelo schema",
  async () => {
    stubarFetch();
    try {
      const res = await invoke(handler, {
        body: MENOR_CORPO_VALIDO,
        headers: CABECALHOS,
      });
      assert(res.status !== 422, `recusou com 422: ${res.texto.slice(0, 200)}`);
    } finally {
      restaurarFetch();
    }
  },
);

Deno.test("handler: sem identidade continua 401, nao 422", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      body: { ...MENOR_CORPO_VALIDO, carrier: "correios" },
      headers: { "content-type": "application/json" },
    });
    assertEquals(res.status, 401);
  } finally {
    restaurarFetch();
  }
});
