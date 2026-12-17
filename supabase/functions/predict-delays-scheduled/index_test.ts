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
