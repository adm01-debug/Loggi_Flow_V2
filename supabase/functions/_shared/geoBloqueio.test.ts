import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { decidirGeobloqueio } from "./geoBloqueio.ts";

const config = (mode: string) => ({ mode, default_action: "block" });

Deno.test("whitelist bloqueia pais fora da lista de permissao", () => {
  const d = decidirGeobloqueio({
    configuracao: config("whitelist"),
    regras: [{ country_code: "BR", rule_type: "allow" }],
    pais: "US",
  });
  assertEquals(d.bloquear, true);
});

Deno.test("whitelist permite pais listado", () => {
  const d = decidirGeobloqueio({
    configuracao: config("whitelist"),
    regras: [{ country_code: "BR", rule_type: "allow" }],
    pais: "br",
  });
  assertEquals(d.bloquear, false);
});

Deno.test("blacklist so bloqueia o que esta listado", () => {
  const bloq = decidirGeobloqueio({
    configuracao: config("blacklist"),
    regras: [{ country_code: "KP", rule_type: "block" }],
    pais: "KP",
  });
  assertEquals(bloq.bloquear, true);
  const livre = decidirGeobloqueio({
    configuracao: config("blacklist"),
    regras: [{ country_code: "KP", rule_type: "block" }],
    pais: "BR",
  });
  assertEquals(livre.bloquear, false);
});

Deno.test("block vence allow do mesmo pais", () => {
  const d = decidirGeobloqueio({
    configuracao: config("whitelist"),
    regras: [
      { country_code: "BR", rule_type: "allow" },
      { country_code: "BR", rule_type: "block" },
    ],
    pais: "BR",
  });
  assertEquals(d.bloquear, true);
});

Deno.test("regra inativa nao conta", () => {
  const d = decidirGeobloqueio({
    configuracao: config("whitelist"),
    regras: [{ country_code: "BR", rule_type: "allow", is_active: false }],
    pais: "US",
  });
  assertEquals(d.bloquear, false);
});

Deno.test("whitelist sem nenhuma regra nao tranca todo mundo fora", () => {
  const d = decidirGeobloqueio({
    configuracao: config("whitelist"),
    regras: [],
    pais: "US",
  });
  assertEquals(d.bloquear, false);
});

Deno.test("pais desconhecido ou invalido nao bloqueia", () => {
  assertEquals(
    decidirGeobloqueio({
      configuracao: config("blacklist"),
      regras: [{ country_code: "US", rule_type: "block" }],
      pais: "",
    })
      .bloquear,
    false,
  );
  assertEquals(
    decidirGeobloqueio({
      configuracao: config("blacklist"),
      regras: [{ country_code: "US", rule_type: "block" }],
      pais: "USA",
    })
      .bloquear,
    false,
  );
});

Deno.test("sem linha de configuracao o modo cai em whitelist", () => {
  const d = decidirGeobloqueio({
    configuracao: null,
    regras: [{ country_code: "BR", rule_type: "allow" }],
    pais: "AR",
  });
  assertEquals(d.bloquear, true);
});
