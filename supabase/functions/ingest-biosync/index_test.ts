// P15: smoke test — ingest-biosync
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest("ingest-biosync: rejects invalid payload without 5xx", async () => {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-biosync`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ __fuzz__: true }),
  });
  const body = await res.text();
  assertEquals(res.status < 500, true);
  assert(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body));
});

smokeTest("ingest-biosync: sem x-internal-secret responde 401", async () => {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-biosync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
    },
    body: JSON.stringify({
      driver_id: "d-1",
      vehicle_id: "v-1",
      heart_rate: 80,
    }),
  });
  await res.text();
  assertEquals(res.status, 401);
});
