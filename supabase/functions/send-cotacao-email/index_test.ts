// P15: smoke test — send-cotacao-email
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "send-cotacao-email: rejeita chave anon sem 5xx / sem vazar RESEND_API_KEY",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/send-cotacao-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ __fuzz__: true }),
    });
    const body = await res.text();
    assertEquals(res.status, 401);
    assert(!/RESEND_API_KEY|service_role/i.test(body));
  },
);
