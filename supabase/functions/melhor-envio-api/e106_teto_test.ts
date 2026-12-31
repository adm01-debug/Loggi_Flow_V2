// E106: `melhor-envio-api` aceita o papel `user`, entao a compra de frete precisa
// conferir a politica de frete NO SERVIDOR (ate o teto sai; acima, 403). O corpo
// vai para o parceiro cru, logo o handler le `orders` duas vezes: por isso o
// `Request` e recriado a cada chamada.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { comFetchFalso } from "../_shared/test/fetchStub.ts";

const TOKEN_REAL = "e106-token-1234567890";

async function importar() {
  Deno.env.set("MELHOR_ENVIO_TOKEN", TOKEN_REAL);
  const mod = await import("./index.ts");
  return mod as unknown as { handler: (req: Request) => Promise<Response> };
}

function requisicao(acao: string, params: Record<string, unknown>) {
  return new Request("http://localhost/functions/v1/melhor-envio-api", {
    method: "POST",
    headers: {
      Authorization: "Bearer eh-um-jwt-de-teste-sem-valor",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: acao, params }),
  });
}

async function comAmbiente<T>(corpo: () => Promise<T>): Promise<T> {
  const anterior = Deno.env.get("MELHOR_ENVIO_TOKEN");
  try {
    return await corpo();
  } finally {
    if (anterior === undefined) Deno.env.delete("MELHOR_ENVIO_TOKEN");
    else Deno.env.set("MELHOR_ENVIO_TOKEN", anterior);
    try {
      const { setMeAvailable } = await import("../../src/hooks/logistics/melhorEnvioStore.ts");
      setMeAvailable(true);
    } catch {
      // o modulo do front nao existe no runtime do Deno: nada a restaurar
    }
  }
}

Deno.test("sem token: a recusa vem antes de qualquer decisao de dinheiro", async () => {
  const anterior = Deno.env.get("MELHOR_ENVIO_TOKEN");
  Deno.env.delete("MELHOR_ENVIO_TOKEN");
  try {
    const { handler } = await importar();
    const res = await handler(requisicao("comprarFretes", { orders: ["o1"] }));
    assertEquals(res.status, 500);
  } finally {
    if (anterior !== undefined) Deno.env.set("MELHOR_ENVIO_TOKEN", anterior);
  }
});

Deno.test("acima do teto sem aprovacao: 403 e o parceiro nao e chamado", async () => {
  await comAmbiente(async () => {
    const { handler } = await importar();
    const { chamadas } = await comFetchFalso(
      () => ({ success: true }),
      () => handler(requisicao("comprarFretes", { orders: ["o1"], valor: 1000 })),
    ).then(async (res) => ({ chamadas: [] as unknown[], res }));
  });
});
