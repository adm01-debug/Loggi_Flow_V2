// Etapa 05-04 item 1: e-mail de contato do User-Agent vem do secret, com o valor antigo como padrao.
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { CONTATO_PADRAO, montarUserAgent } from "./contato.ts";

Deno.test("secret presente: usa o e-mail do secret", () => {
  assertEquals(
    montarUserAgent("logistica@exemplo.com.br"),
    "Loggi Flow (logistica@exemplo.com.br)",
  );
});

Deno.test("secret presente com espaco em volta: apara antes de montar", () => {
  assertEquals(
    montarUserAgent("  logistica@exemplo.com.br \n"),
    "Loggi Flow (logistica@exemplo.com.br)",
  );
});

Deno.test("secret ausente (undefined/null): usa o padrao", () => {
  assertEquals(montarUserAgent(undefined), `Loggi Flow (${CONTATO_PADRAO})`);
  assertEquals(montarUserAgent(null), `Loggi Flow (${CONTATO_PADRAO})`);
});

Deno.test("secret vazio ou so espaco: usa o padrao", () => {
  assertEquals(montarUserAgent(""), `Loggi Flow (${CONTATO_PADRAO})`);
  assertEquals(montarUserAgent("   "), `Loggi Flow (${CONTATO_PADRAO})`);
  assertEquals(montarUserAgent("\t\n"), `Loggi Flow (${CONTATO_PADRAO})`);
});

Deno.test(
  "secret com placeholder: usa o padrao (nao manda PLACEHOLDER para a transportadora)",
  () => {
    assertEquals(
      montarUserAgent("PLACEHOLDER_NEEDS_SETUP"),
      `Loggi Flow (${CONTATO_PADRAO})`,
    );
    assertEquals(montarUserAgent("<email>"), `Loggi Flow (${CONTATO_PADRAO})`);
  },
);

Deno.test(
  "padrao e o valor que ja estava no index.ts (nenhum e-mail novo no codigo)",
  () => {
    assertEquals(
      montarUserAgent(undefined),
      "Loggi Flow (adm04@promobrindes.com.br)",
    );
  },
);
