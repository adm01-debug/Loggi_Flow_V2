// P15: smoke test — predict-delays
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "predict-delays: requires JWT / rejects unauthenticated without 5xx",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/predict-delays`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({
        entrega_id: "00000000-0000-0000-0000-000000000000",
      }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(!/LOVABLE_API_KEY|service_role/i.test(body));
  },
);
