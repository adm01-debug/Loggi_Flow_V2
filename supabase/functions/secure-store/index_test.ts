// P11: smoke test — secure-store must require auth and never leak the FIELD_ENCRYPTION_KEY
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

const SUPABASE_URL = SMOKE_URL;
const ANON = SMOKE_ANON;
const FN_URL = `${SUPABASE_URL}/functions/v1/secure-store`;

smokeTest("secure-store: rejects unauthenticated / no key leak", async () => {
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ action: "encrypt", value: "pii" }),
  });
  const body = await res.text();
  assertEquals([401, 429].includes(res.status), true);
  assert(!/FIELD_ENCRYPTION_KEY/i.test(body));
});

smokeTest("secure-store: sem Authorization = 401 sem detalhe", async () => {
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ action: "decrypt", value: "x" }),
  });
  const body = await res.text();
  assertEquals([401, 429].includes(res.status), true);
  assert(!/admin|has_role|plaintext/i.test(body));
});

// Usuario sem papel admin = 403 e admin = segue o fluxo: exigem JWTs reais, entao
// so rodam quando SMOKE_NONADMIN_JWT / SMOKE_ADMIN_JWT estao exportados.
const envOpt = (n: string): string | undefined => {
  try {
    return Deno.env.get(n) || undefined;
  } catch {
    return undefined; // sem --allow-env
  }
};
const NONADMIN_JWT = envOpt("SMOKE_NONADMIN_JWT");
const ADMIN_JWT = envOpt("SMOKE_ADMIN_JWT");

smokeTest("secure-store: usuario sem papel admin = 403", async () => {
  if (!NONADMIN_JWT) return;
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${NONADMIN_JWT}`,
    },
    body: JSON.stringify({ action: "encrypt", value: "pii" }),
  });
  await res.text();
  assertEquals([403, 429].includes(res.status), true);
});

smokeTest("secure-store: admin cifra e decifra", async () => {
  if (!ADMIN_JWT) return;
  const headers = {
    "Content-Type": "application/json",
    apikey: ANON,
    Authorization: `Bearer ${ADMIN_JWT}`,
  };
  const enc = await fetch(FN_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "encrypt", value: "pii" }),
  });
  if (enc.status === 429) {
    await enc.text();
    return;
  }
  assertEquals(enc.status, 200);
  const { ciphertext } = await enc.json();
  const dec = await fetch(FN_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "decrypt", value: ciphertext }),
  });
  assertEquals(dec.status, 200);
  assertEquals((await dec.json()).plaintext, "pii");
});

smokeTest("secure-store: rejects invalid action shape", async () => {
  const res = await fetch(FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON },
    body: JSON.stringify({ __fuzz__: true }),
  });
  await res.text();
  assertEquals(res.status < 500, true);
});
