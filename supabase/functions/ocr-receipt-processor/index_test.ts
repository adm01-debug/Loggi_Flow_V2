// P15: smoke test — ocr-receipt-processor
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "ocr-receipt-processor: rejects invalid payload without 5xx",
  async () => {
    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/ocr-receipt-processor`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON },
        body: JSON.stringify({ __fuzz__: true }),
      },
    );
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(!/LOVABLE_API_KEY|service_role/i.test(body));
  },
);
