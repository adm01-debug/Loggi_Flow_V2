/**
 * Contrato de entrada do `frete-final-apurar`: o menor corpo valido passa e o
 * corpo invalido sai no envelope unico 422 com o campo em `fields[].path`.
 *
 * Os casos entram pelo handler de verdade, com `Authorization: Bearer` igual ao
 * `SUPABASE_SERVICE_ROLE_KEY` de teste — `requireUser` reconhece o
 * `service_role` por comparacao direta (`_shared/auth.ts:38-42`) e `requireRole`
 * o libera sem consultar `has_role`, entao o caso negativo CHEGA ao schema em
 * vez de parar em 401/403.
 */
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { expectContractError } from "../_shared/harnessContrato/expectContractError.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { handler } from "./index.ts";
import { v1, TETO_FRETE } from "./contract.ts";

const PAYLOAD_VALIDO = {
  entrega_id: "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01",
  frete_real: 42.5,
};

const CABECALHOS = { Authorization: "Bearer service-de-teste" };

async function chamar(corpo: unknown) {
  stubarFetch();
  try {
    return await invoke(handler, { body: corpo, headers: CABECALHOS });
  } finally {
    restaurarFetch();
  }
}

Deno.test("menor corpo valido nao e recusado pelo schema", async () => {
  const res = await chamar(PAYLOAD_VALIDO);
  assert(res.status !== 422, `payload minimo recusado: ${res.texto}`);
});

Deno.test("corpo invalido vira 422 com o campo no envelope", async () => {
  const res = await chamar({ ...PAYLOAD_VALIDO, frete_real: "abc" });
  const erro = expectContractError(res, {
    code: "VALIDATION_FAILED",
    fields: ["frete_real"],
    exigeFields: true,
  });
  assertEquals(res.status, 422);
  assertEquals(erro.fields.length, 1);
});

Deno.test("entrega_id fora do formato aponta entrega_id", async () => {
  const res = await chamar({ ...PAYLOAD_VALIDO, entrega_id: "" });
  const erro = expectContractError(res, {
    code: "VALIDATION_FAILED",
    fields: ["entrega_id"],
    exigeFields: true,
  });
  assertEquals(res.status, 422);
  assertEquals(erro.fields.length, 1);
});

Deno.test("sem Authorization a recusa e 401, nao 422", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, { body: { nada: true } });
    assertEquals(res.status, 401);
  } finally {
    restaurarFetch();
  }
});

// O conjunto recusado e o mesmo de `decidirApuracao` (`_shared/freteFinal.ts`):
// estes casos provam que o schema nao aperta nem afrouxa o que ja era aceito.
Deno.test("schema aceita o que o handler ja aceitava", () => {
  // `frete_estimado` ausente, nulo e numerico: os tres seguiam adiante.
  assert(v1.safeParse(PAYLOAD_VALIDO).success);
  assert(v1.safeParse({ ...PAYLOAD_VALIDO, frete_estimado: null }).success);
  assert(v1.safeParse({ ...PAYLOAD_VALIDO, frete_estimado: 10 }).success);
  // Bordas do teto e do zero, inclusivas em `dinheiro()`.
  assert(v1.safeParse({ ...PAYLOAD_VALIDO, frete_real: 0 }).success);
  assert(v1.safeParse({ ...PAYLOAD_VALIDO, frete_real: TETO_FRETE }).success);
  // Campo extra: o handler nunca leu nada alem dos tres campos.
  assert(v1.safeParse({ ...PAYLOAD_VALIDO, sobrando: "x" }).success);
});

Deno.test("schema recusa o que o handler ja recusava", () => {
  const recusados: unknown[] = [
    { ...PAYLOAD_VALIDO, frete_real: -1 },
    { ...PAYLOAD_VALIDO, frete_real: TETO_FRETE + 1 },
    // String numerica: `typeof valor !== "number"` ja recusava, sem coercao.
    { ...PAYLOAD_VALIDO, frete_real: "10.5" },
    { ...PAYLOAD_VALIDO, frete_real: [10] },
    // UUID com espaco em volta: o regex corria no valor CRU, sem aparar.
    { ...PAYLOAD_VALIDO, entrega_id: ` ${PAYLOAD_VALIDO.entrega_id} ` },
    { ...PAYLOAD_VALIDO, entrega_id: "00000000-0000-0000-0000-000000000000" },
    { ...PAYLOAD_VALIDO, frete_estimado: "20" },
  ];
  for (const corpo of recusados) {
    assert(
      !v1.safeParse(corpo).success,
      `deveria recusar: ${JSON.stringify(corpo)}`,
    );
  }
});

Deno.test("um erro por campo", () => {
  const r = v1.safeParse({ ...PAYLOAD_VALIDO, frete_real: -Infinity });
  assert(!r.success);
  assertEquals(r.error.issues.length, 1);
  assertEquals(r.error.issues[0].path, ["frete_real"]);
});
