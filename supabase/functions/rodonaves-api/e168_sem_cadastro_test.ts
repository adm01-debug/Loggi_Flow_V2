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

async function preservando(fn: () => Promise<void>): Promise<void> {
  const antes = {
    user: Deno.env.get(USER),
    pass: Deno.env.get(PASS),
  };
  try {
    await fn();
  } finally {
    comAmbiente({ [USER]: antes.user, [PASS]: antes.pass });
  }
}

Deno.test("E168: sem as duas variaveis, a rotina pula", async () => {
  await preservando(async () => {
    comAmbiente({ [USER]: undefined, [PASS]: undefined });
    assertEquals(await credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com so' o usuario, a rotina pula (meia credencial nao serve)", async () => {
  await preservando(async () => {
    comAmbiente({ [USER]: "usuario-real", [PASS]: undefined });
    assertEquals(await credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com so' a senha, a rotina pula", async () => {
  await preservando(async () => {
    comAmbiente({ [USER]: undefined, [PASS]: "senha-real" });
    assertEquals(await credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: placeholder conta como sem cadastro", async () => {
  await preservando(async () => {
    comAmbiente({
      [USER]: "PLACEHOLDER_NEEDS_SETUP",
      [PASS]: "PLACEHOLDER_NEEDS_SETUP",
    });
    assertEquals(await credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: valor entre sinais conta como sem cadastro", async () => {
  await preservando(async () => {
    comAmbiente({ [USER]: "<seu_usuario>", [PASS]: "<sua_senha>" });
    assertEquals(await credencialDaRteConfigurada(), false);
  });
});

Deno.test("E168: com as duas credenciais reais, a rotina segue", async () => {
  await preservando(async () => {
    comAmbiente({ [USER]: "usuario-real", [PASS]: "senha-real" });
    assertEquals(await credencialDaRteConfigurada(), true);
  });
});

Deno.test("E168: o motivo e' o mesmo que a tela procura", () => {
  assert(MOTIVO_SEM_CADASTRO.startsWith("sem cadastro"));
});

Deno.test("E107: credencial salva so' na tela, a rotina segue", async () => {
  const antes = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].map((n) =>
    [n, Deno.env.get(n)] as const
  );
  const original = globalThis.fetch;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url = new URL(new Request(entrada, init).url);
    const corpo = url.pathname.endsWith("/rest/v1/transportadoras")
      ? [{ id: "11111111-1111-1111-1111-111111111111" }]
      : "valor-da-tela";
    return Promise.resolve(
      new Response(JSON.stringify(corpo), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    await preservando(async () => {
      comAmbiente({
        [USER]: undefined,
        [PASS]: undefined,
        SUPABASE_URL: "https://projeto.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
      });
      assertEquals(await credencialDaRteConfigurada(), true);
    });
  } finally {
    globalThis.fetch = original;
    comAmbiente(Object.fromEntries(antes));
  }
});
