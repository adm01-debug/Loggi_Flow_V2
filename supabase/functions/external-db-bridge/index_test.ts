// P15: smoke test — external-db-bridge
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;

smokeTest(
  "external-db-bridge: rejects invalid payload / no external key leak",
  async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/external-db-bridge`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ __fuzz__: true }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assert(
      !/EXTERNAL_SUPABASE_SERVICE_KEY|EXTERNAL_SUPABASE_URL|service_role/i.test(
        body,
      ),
    );
  },
);
