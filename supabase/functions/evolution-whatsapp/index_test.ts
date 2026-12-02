// P15: smoke test — evolution-whatsapp public webhook
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "evolution-whatsapp: rejects invalid payload without 5xx",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/evolution-whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ garbage: true }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(
      !/service_role|SUPABASE_SERVICE_ROLE_KEY|EVOLUTION_API_KEY/i.test(body),
    );
  },
);

smokeTest("evolution-whatsapp: request sem auth retorna 401", async () => {
  // Sem Authorization e com o anon key como Bearer — ambos rejeitados.
  const semAuth = await fetch(
    `${SUPABASE_URL}/functions/v1/evolution-whatsapp`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ action: "check_status", data: {} }),
    },
  );
  await semAuth.text();
  assertEquals(semAuth.status, 401);

  const anonBearer = await fetch(
    `${SUPABASE_URL}/functions/v1/evolution-whatsapp`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ANON,
        Authorization: `Bearer ${ANON}`,
      },
      body: JSON.stringify({ action: "check_status", data: {} }),
    },
  );
  await anonBearer.text();
  assertEquals(anonBearer.status, 401);
});
