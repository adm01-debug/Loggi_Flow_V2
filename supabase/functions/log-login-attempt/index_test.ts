// P15: smoke test — log-login-attempt
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "log-login-attempt: accepts/rejects without 5xx / no secret leak",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/log-login-attempt`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ email: "x@x", success: false }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(!/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body));
  },
);
