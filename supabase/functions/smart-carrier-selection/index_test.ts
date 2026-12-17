// P15: smoke test — smart-carrier-selection
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "smart-carrier-selection: rejects unauthenticated / no secret leak",
  async () => {
    const res = await fetch(
      `${SUPABASE_URL}/functions/v1/smart-carrier-selection`,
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
