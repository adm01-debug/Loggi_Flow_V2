// Smoke test — predict-delays-scheduled
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "predict-delays-scheduled: never leaks secrets and never 5xx to anon",
  async () => {
    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/predict-delays-scheduled`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON },
        body: JSON.stringify({}),
      },
    );
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(
      !/LOVABLE_API_KEY|service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body),
    );
  },
);

smokeTest(
  "predict-delays-scheduled: request sem auth retorna 401",
  async () => {
    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/predict-delays-scheduled`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON },
        body: JSON.stringify({}),
      },
    );
    await res.text();
    assertEquals(res.status, 401);
  },
);

// Etapa 074/075: esta funcao nao le corpo. A guarda roda depois da auth, entao
// os casos abaixo mandam o x-internal-secret valido para chegar nela.
import { handler } from "./index.ts";
import { assertNotEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const ENV: Record<string, string> = {
  INTERNAL_FN_SECRET: "segredo-interno-de-teste",
  SUPABASE_URL: "http://127.0.0.1:9",
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

function comEnv<T>(fn: () => Promise<T>): Promise<T> {
  for (const [k, v] of Object.entries(ENV)) Deno.env.set(k, v);
  return fn().finally(() => {
    for (const k of Object.keys(ENV)) Deno.env.delete(k);
  });
}

function posta(body?: string) {
  return new Request("http://local/predict-delays-scheduled", {
    method: "POST",
    headers: { "x-internal-secret": ENV.INTERNAL_FN_SECRET },
    body,
  });
}

Deno.test(
  "predict-delays-scheduled: body com chave desconhecida vira 422",
  () =>
    comEnv(async () => {
      const res = await handler(posta(JSON.stringify({ algo: 1 })));
      assertEquals(res.status, 422);
      const corpo = await res.json();
      assertEquals(corpo.code, "VALIDATION_FAILED");
      assertEquals(corpo.fields[0].path, "body");
      assert(String(corpo.message).includes("algo"));
    }),
);

Deno.test("predict-delays-scheduled: body ausente e {} passam da guarda", () =>
  comEnv(async () => {
    // Passada a guarda, o handler segue para o banco (URL inalcancavel no
    // teste) e devolve 500; aqui so importa que nao seja 422.
    for (const body of [undefined, "{}"]) {
      const res = await handler(posta(body));
      await res.body?.cancel();
      assertNotEquals(
        res.status,
        422,
        `body ${JSON.stringify(body)} nao deveria ser recusado`,
      );
    }
  }),
);
