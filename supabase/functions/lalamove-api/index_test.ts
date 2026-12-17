// P15: smoke test — lalamove-api
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "lalamove-api: rejects invalid action without 5xx / no secret leak",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/lalamove-api`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ action: "__invalid__" }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(!/LALAMOVE_API_KEY|LALAMOVE_API_SECRET|service_role/i.test(body));
  },
);
