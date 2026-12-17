// P15: Deno test for lalamove-webhook — validates fail-closed HMAC behavior
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;
const FN_URL = `${SUPABASE_URL}/functions/v1/lalamove-webhook`;

smokeTest("lalamove-webhook: OPTIONS returns 200/204", async () => {
  const res = await fetch(FN_URL, {
    method: "OPTIONS",
    headers: { apikey: ANON },
  });
  await res.text();
  assertEquals(res.status === 200 || res.status === 204, true);
});

smokeTest("lalamove-webhook: rejects unsigned POST (fail-closed)", async () => {
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ orderId: "abc", status: "COMPLETED" }),
  });
  await res.text();
  // Either 401 (invalid signature) or 429 (rate-limited) — both are safe outcomes.
  assertEquals([401, 429].includes(res.status), true);
});

smokeTest("lalamove-webhook: rejects wrong method", async () => {
  const res = await fetch(FN_URL, { method: "GET", headers: { apikey: ANON } });
  await res.text();
  assertEquals([401, 405, 429].includes(res.status), true);
});
