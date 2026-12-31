/**
 * E168: transportadora sem cadastro nao deve ser chamada.
 *
 * Antes, o cron rte-sync-tracking-* (de meia em meia hora) chamava a RTE mesmo
 * sem `RODONAVES_USERNAME`/`RODONAVES_PASSWORD` e o `pedeToken` devolvia 503
 * `RTE_NOT_CONFIGURED` 48 vezes por dia. O gate aqui e' a decisao que o handler
 * toma ANTES de qualquer chamada: com credencial, segue; sem, pula e registra
 * uma vez o motivo.
 *
 * Importa o index inteiro de proposito: se alguem remover o gate do
 * `case "sync-tracking"`, a constante continua existindo mas o comportamento
 * volta -- por isso o teste le a decisao do mesmo modulo que o cron usa.
 */
import { assert, assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  credencialDaRteConfigurada,
  MOTIVO_SEM_CADASTRO,
} from "./index.ts";

const USER = "RODONAVES_USERNAME";
const PASS = "RODONAVES_PASSWORD";

function comAmbiente(
  valores: Record<string, string | undefined>,
): void {
  for (const [chave, valor] of Object.entries(valores)) {
    if (valor === undefined) Deno.env.delete(chave);
    else Deno.env.set(chave, valor);
  }
}

function preservando(fn: () => void): void {
  const antes = {
    user: Deno.env.get(USER),
    pass: Deno.env.get(PASS),
  };
  try {
    fn();
  } finally {
    comAmbiente({ [USER]: antes.user, [PASS]: antes.pass });
  }
}

Deno.test("E168: sem as duas variaveis, a rotina pula", () => {
  preservando(() => {
    comAmbiente({ [USER]: undefined, [PASS]: undefined });
    assertEquals(credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com so' o usuario, a rotina pula (meia credencial nao serve)", () => {
  preservando(() => {
    comAmbiente({ [USER]: "usuario-real", [PASS]: undefined });
    assertEquals(credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com so' a senha, a rotina pula", () => {
  preservando(() => {
    comAmbiente({ [USER]: undefined, [PASS]: "senha-real" });
    assertEquals(credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: placeholder conta como sem cadastro", () => {
  preservando(() => {
    comAmbiente({
      [USER]: "PLACEHOLDER_NEEDS_SETUP",
      [PASS]: "PLACEHOLDER_NEEDS_SETUP",
    });
    assertEquals(credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: valor entre sinais conta como sem cadastro", () => {
  preservando(() => {
    comAmbiente({ [USER]: "<seu_usuario>", [PASS]: "<sua_senha>" });
    assertEquals(credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com as duas credenciais reais, a rotina segue", () => {
  preservando(() => {
    comAmbiente({ [USER]: "usuario-real", [PASS]: "senha-real" });
    assertEquals(credencialDaRteConfigurada(), true);
  });
});

Deno.test("E168: o motivo e' o mesmo que a tela procura", () => {
  assert(MOTIVO_SEM_CADASTRO.startsWith("sem cadastro"));
});
