// P15: smoke test — melhor-envio-api public endpoint
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest("melhor-envio-api: rejects invalid action without 5xx", async () => {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/melhor-envio-api`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ action: "__invalid__" }),
  });
  const body = await res.text();
  assertEquals(res.status < 500, true);
  assert(
    !/service_role|SUPABASE_SERVICE_ROLE_KEY|MELHOR_ENVIO_TOKEN/i.test(body),
  );
});

smokeTest("melhor-envio-api: request sem auth retorna 401", async () => {
  // Sem Authorization e com o anon key como Bearer — ambos rejeitados.
  const semAuth = await fetch(`${SUPABASE_URL}/functions/v1/melhor-envio-api`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ action: "listarTransportadoras" }),
  });
  await semAuth.text();
  assertEquals(semAuth.status, 401);

  const anonBearer = await fetch(
    `${SUPABASE_URL}/functions/v1/melhor-envio-api`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON,
        Authorization: `Bearer ${ANON}`,
      },
      body: JSON.stringify({ action: "listarTransportadoras" }),
    },
  );
  await anonBearer.text();
  assertEquals(anonBearer.status, 401);
});
