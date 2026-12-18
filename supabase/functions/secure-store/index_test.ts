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
  // A recusa tambem nao pode descrever a regra de papel nem devolver texto claro.
  assert(
    !/admin|has_role|plaintext/i.test(body),
    "a recusa descreve a regra de papel",
  );
});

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

// Caminho feliz: sem isto, se requireRole passar a barrar tambem o admin, ou se a
// FIELD_ENCRYPTION_KEY mudar, a falha so aparece quando um admin abre o painel de
// dados sensiveis e nao consegue ler o que ele mesmo gravou.
smokeTest("secure-store: admin cifra e decifra", async () => {
  if (!ADMIN_JWT) return;
  const cabecalhos = {
    "Content-Type": "application/json",
    apikey: ANON,
    Authorization: `Bearer ${ADMIN_JWT}`,
  };
  const cifra = await fetch(FN_URL, {
    method: "POST",
    headers: cabecalhos,
    body: JSON.stringify({ action: "encrypt", value: "pii" }),
  });
  const cifrado = await cifra.json();
  assertEquals(cifra.status, 200);
  assert(
    typeof cifrado.ciphertext === "string" && cifrado.ciphertext.length > 0,
    "encrypt nao devolveu ciphertext",
  );

  const clara = await fetch(FN_URL, {
    method: "POST",
    headers: cabecalhos,
    body: JSON.stringify({ action: "decrypt", value: cifrado.ciphertext }),
  });
  const aberto = await clara.json();
  assertEquals(clara.status, 200);
  assertEquals(aberto.plaintext, "pii");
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
