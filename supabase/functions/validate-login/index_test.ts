// P15: smoke test — validate-login
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "validate-login: rejects invalid payload without 5xx / no secret leak",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/validate-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ __fuzz__: true }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(!/service_role|SUPABASE_SERVICE_ROLE_KEY|password/i.test(body));
  },
);
