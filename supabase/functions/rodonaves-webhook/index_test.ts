// P15: Deno test for rodonaves-webhook — validates fail-closed HMAC behavior
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;
const FN_URL = `${SUPABASE_URL}/functions/v1/rodonaves-webhook`;

smokeTest("rodonaves-webhook: rejects unsigned POST", async () => {
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ nf_numero: "123", status_code: "1" }),
  });
  await res.text();
  assertEquals([401, 429].includes(res.status), true);
});
