import { assertEquals } from "jsr:@std/assert@1";
import { resolveLalamoveAmbiente } from "./lalamoveAmbiente.ts";

const PROD = "https://jvfhclubfpxrtrrazrgr.supabase.co";
const OUTRO = "https://abcdefghijklmnop.supabase.co";

Deno.test("sem LALAMOVE_SANDBOX o ambiente e producao", () => {
  assertEquals(resolveLalamoveAmbiente({ supabaseUrl: OUTRO }), "producao");
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: null, supabaseUrl: OUTRO }),
    "producao",
  );
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: "false", supabaseUrl: OUTRO }),
    "producao",
  );
});

Deno.test("producao recusa o sandbox mesmo com LALAMOVE_SANDBOX=true", () => {
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: "true", supabaseUrl: PROD }),
    "producao",
  );
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: "TRUE", supabaseUrl: PROD }),
    "producao",
  );
});

Deno.test("fora de producao, LALAMOVE_SANDBOX=true liga o sandbox", () => {
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: "true", supabaseUrl: OUTRO }),
    "sandbox",
  );
  assertEquals(
    resolveLalamoveAmbiente({ sandbox: " True ", supabaseUrl: OUTRO }),
    "sandbox",
  );
});

Deno.test("valor diferente de true nao liga o sandbox", () => {
  for (const v of ["1", "yes", "sim", "", "   "]) {
    assertEquals(
      resolveLalamoveAmbiente({ sandbox: v, supabaseUrl: OUTRO }),
      "producao",
    );
  }
});
