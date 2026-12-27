/**
 * Prova de que ligar o schema ao handler mudou o FORMATO da recusa, nao o
 * CONJUNTO do que e recusado: cada caso aqui foi medido contra o que
 * `parse.ts` + `_shared/validate.ts` ja faziam.
 */
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { handler } from "./index.ts";

const CABECALHOS = {
  "content-type": "application/json",
  // `requireUser` compara o token com SUPABASE_SERVICE_ROLE_KEY de envDeTeste.
  Authorization: "Bearer service-de-teste",
};

Deno.test("menor corpo valido passa no schema", () => {
  const r = v1.safeParse({ estado_destino: "SP", peso_kg: 1 });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.estado_destino, "SP");
});

Deno.test("UF com espaco em volta continua aceita e vira maiuscula", () => {
  // `requireString` media o texto APARADO: " sp " era aceito.
  const r = v1.safeParse({ estado_destino: " sp ", peso_kg: 0 });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.estado_destino, "SP");
});

Deno.test("peso como string numerica continua aceito", () => {
  for (const peso of ["12.5", " 12 ", "1e3"]) {
    const r = v1.safeParse({ estado_destino: "SP", peso_kg: peso });
    assertEquals(r.success, true, peso);
  }
});

Deno.test("opcionais aceitam ausente, null e texto vazio", () => {
  // `optionalString` devolve undefined para os tres.
  for (const valor of [null, ""]) {
    const r = v1.safeParse({
      estado_destino: "SP",
      peso_kg: 1,
      urgencia: valor,
      tipo_carga: valor,
    });
    assertEquals(r.success, true, JSON.stringify(valor));
  }
});

Deno.test("regras com qualquer formato nao derruba a requisicao", () => {
  // `parseRegrasDePreferencia` ignora invalido em vez de recusar.
  for (const regras of [null, "texto", 42, [], { carga_fragil: "talvez" }]) {
    const r = v1.safeParse({ estado_destino: "SP", peso_kg: 1, regras });
    assertEquals(r.success, true, JSON.stringify(regras));
  }
});

Deno.test("campo extra passa (.passthrough)", () => {
  const r = v1.safeParse({
    estado_destino: "SP",
    peso_kg: 1,
    cep_destino: "01310-100",
    valor_nf: 100,
    campo_que_nao_existe: "valor",
  });
  assertEquals(r.success, true);
});

Deno.test("o que ja era recusado segue recusado, com um erro so", () => {
  const casos: Record<string, unknown>[] = [
    { peso_kg: 1 },
    { estado_destino: 12345, peso_kg: 1 },
    { estado_destino: null, peso_kg: 1 },
    { estado_destino: "", peso_kg: 1 },
    { estado_destino: "S", peso_kg: 1 },
    { estado_destino: "SPX", peso_kg: 1 },
    { estado_destino: "S1", peso_kg: 1 },
    { estado_destino: "SP" },
    { estado_destino: "SP", peso_kg: "abc" },
    { estado_destino: "SP", peso_kg: null },
    { estado_destino: "SP", peso_kg: true },
    { estado_destino: "SP", peso_kg: [1] },
    { estado_destino: "SP", peso_kg: -1 },
    { estado_destino: "SP", peso_kg: 1, urgencia: 12345 },
  ];
  for (const corpo of casos) {
    const r = v1.safeParse(corpo);
    assertEquals(r.success, false, JSON.stringify(corpo));
    if (!r.success) {
      assertEquals(r.error.issues.length, 1, JSON.stringify(corpo));
    }
  }
});

Deno.test("sem identidade sai 401, nao 422", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      body: { peso_kg: "abc" },
      headers: { "content-type": "application/json" },
    });
    assertEquals(res.status, 401);
  } finally {
    restaurarFetch();
  }
});

Deno.test("corpo invalido autenticado sai 422 com fields[].path", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      body: { estado_destino: "SP", peso_kg: "abc" },
      headers: CABECALHOS,
    });
    assertEquals(res.status, 422);
    const corpo = res.json as {
      code: string;
      fields: { path: string }[];
    };
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(
      corpo.fields.map((f) => f.path),
      ["peso_kg"],
    );
  } finally {
    restaurarFetch();
  }
});

Deno.test("menor corpo valido nao e recusado pelo schema", async () => {
  stubarFetch();
  try {
    const res = await invoke(handler, {
      body: { estado_destino: "SP", peso_kg: 1 },
      headers: CABECALHOS,
    });
    assert(res.status !== 422, `status ${res.status}: ${res.texto}`);
  } finally {
    restaurarFetch();
  }
});
