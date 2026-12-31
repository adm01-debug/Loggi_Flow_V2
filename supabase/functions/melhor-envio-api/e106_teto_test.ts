// E106: `melhor-envio-api` aceita o papel `user`. Quem compra ate o teto da
// politica de frete segue; acima disso o servidor recusa com 403 e o parceiro
// nem e chamado. A recusa e conferida no handler (nao so na funcao pura), pois
// o risco esta em alguem apagar a chamada do gate.
import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { conferirValorDaCompra, TETO_PADRAO } from "./politicaFrete.ts";
import { handler } from "./index.ts";
import { type Chamada, comFetchFalso } from "../_shared/test/fetchStub.ts";

const TETO = 150;

function requisicao(acao: string, params: Record<string, unknown>) {
  return new Request("http://localhost/functions/v1/melhor-envio-api", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "x"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: acao, params }),
  });
}

/** Service role entra em `requireRole` sem consultar o banco: isola o gate de valor. */
async function comCredenciais<T>(corpo: () => Promise<T>): Promise<T> {
  const antes = {
    token: Deno.env.get("MELHOR_ENVIO_TOKEN"),
    chave: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    url: Deno.env.get("SUPABASE_URL"),
  };
  Deno.env.set("MELHOR_ENVIO_TOKEN", "e106-token-1234567890");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
  Deno.env.set("SUPABASE_URL", "https://projeto.supabase.co");
  try {
    return await corpo();
  } finally {
    for (const [nome, valor] of [
      ["MELHOR_ENVIO_TOKEN", antes.token],
      ["SUPABASE_SERVICE_ROLE_KEY", antes.chave],
      ["SUPABASE_URL", antes.url],
    ] as const) {
      if (valor === undefined) Deno.env.delete(nome);
      else Deno.env.set(nome, valor);
    }
  }
}

Deno.test("user acima do teto: 403 e o parceiro nao recebe a compra", async () => {
  await comCredenciais(async () => {
    let status = 0;
    const { chamadas } = await comFetchFalso(
      (url) =>
        url.includes("/rpc/corrida_teto_automatico") ? TETO : { success: true },
      async () => {
        const res = await handler(
          requisicao("comprarFretes", { orders: ["o1"], valor: 1000 }),
        );
        status = res.status;
        return res.json();
      },
    );
    assertEquals(status, 403);
    // Nenhuma chamada ao parceiro: so o rate limit e a leitura do teto.
    assertEquals(
      chamadas.filter((c: Chamada) => c.url.includes("melhorenvio.com.br")),
      [],
    );
  });
});

Deno.test("valor acima do teto devolve a recusa com os dois valores", async () => {
  const recusa = await conferirValorDaCompra(
    { orders: ["o1"], valor: 1000 },
    "user-1",
    () => Promise.resolve({ teto: TETO, origem: "banco" }),
  );
  assertEquals(recusa?.error, "acima_do_teto");
  assertEquals(recusa?.valor, 1000);
  assertEquals(recusa?.teto, TETO);
  assertStringIncludes(recusa?.message ?? "", "aprovacao");
});

Deno.test("valor dentro do teto segue para o parceiro", async () => {
  const recusa = await conferirValorDaCompra(
    { orders: ["o1"], valor: TETO },
    "user-1",
    () => Promise.resolve({ teto: TETO, origem: "banco" }),
  );
  assertEquals(recusa, null);
});

Deno.test("sem valor informado a compra nao sai (o front precisa mandar o valor)", async () => {
  const recusa = await conferirValorDaCompra(
    { orders: ["o1"] },
    "user-1",
    () => Promise.resolve({ teto: TETO, origem: "banco" }),
  );
  assertEquals(recusa?.error, "valor_nao_informado");
});

Deno.test("teto ilegivel cai no padrao do dono, nunca em sem teto", async () => {
  const recusa = await conferirValorDaCompra(
    { valor: TETO_PADRAO + 1 },
    "user-1",
    () => Promise.resolve({ teto: TETO_PADRAO, origem: "padrao" }),
  );
  assertEquals(recusa?.error, "acima_do_teto");
  assertEquals(recusa?.teto, TETO_PADRAO);
});

Deno.test("valor em texto com virgula e lido como numero", async () => {
  const recusa = await conferirValorDaCompra(
    { valor: "199,90" },
    "user-1",
    () => Promise.resolve({ teto: TETO, origem: "banco" }),
  );
  assertEquals(recusa?.error, "acima_do_teto");
  assertEquals(recusa?.valor, 199.9);
});
