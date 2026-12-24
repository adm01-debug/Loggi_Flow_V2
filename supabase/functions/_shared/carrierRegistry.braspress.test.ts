import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { braspressAdapter } from "./carrierRegistry.ts";

/** Troca o `fetch` global por uma resposta fixa e devolve a requisição recebida. */
function comFetchFixo(
  responder: (req: Request) => Response | Promise<Response>,
) {
  const original = globalThis.fetch;
  let requisicaoRecebida: Request | null = null;
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    requisicaoRecebida = req;
    return Promise.resolve(responder(req));
  };
  return {
    restaurar: () => {
      globalThis.fetch = original;
    },
    ultimaRequisicao: () => requisicaoRecebida,
  };
}

/** Configura as três env vars da Braspress para a duração do teste. */
function comCredenciais<T>(acao: () => Promise<T>): Promise<T> {
  Deno.env.set("BRASPRESS_BASE_URL", "https://api.braspress.test");
  Deno.env.set("BRASPRESS_USER", "usuario-teste");
  Deno.env.set("BRASPRESS_PASS", "senha-teste");
  return acao().finally(() => {
    Deno.env.delete("BRASPRESS_BASE_URL");
    Deno.env.delete("BRASPRESS_USER");
    Deno.env.delete("BRASPRESS_PASS");
  });
}

const CUBAGEM = [{ comprimento: 0.67, largura: 0.67, altura: 0.46, volumes: 10 }];

Deno.test("braspressAdapter.quote preserva zeros à esquerda de CNPJ e CEP (achado B4)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo((req) => {
      assertStringIncludes(req.url, "/v1/cotacao/calcular/json");
      return new Response(JSON.stringify({ prazo: 3, valor: 42.5 }), { status: 200 });
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: 36835552000167, // number de propósito — simula o bug do MCP original
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: 1310100, // CEP de SP sem zero à esquerda, como `number`
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, true);
      const corpoEnviado = JSON.parse(await ultimaRequisicao()!.text());
      assertEquals(corpoEnviado.cnpjRemetente, "36835552000167");
      assertEquals(corpoEnviado.cepOrigem, "01310100");
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote recusa cubagem vazia sem chamar a rede", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
      throw new Error("fetch não deveria ser chamado");
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: "01310100",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: [],
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, false);
      assertEquals(ultimaRequisicao(), null);
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote exige cnpjConsignado quando tipoFrete é 3 (consignado)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
      throw new Error("fetch não deveria ser chamado");
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 3,
        cepOrigem: "01310100",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, false);
      assertEquals(ultimaRequisicao(), null);
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.track usa o caminho por NF quando `notaFiscal` é informado", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo((req) => {
      assertStringIncludes(req.url, "/v3/tracking/byNf/36835552000167/12345/json");
      return new Response(JSON.stringify({ eventos: [] }), { status: 200 });
    });
    try {
      const envelope = await braspressAdapter.execute("track", {
        cnpj: "36835552000167",
        notaFiscal: "12345",
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, true);
      assertEquals(ultimaRequisicao()!.method, "GET");
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.track usa o caminho por número de pedido quando `notaFiscal` não é informado", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo((req) => {
      assertStringIncludes(req.url, "/v3/tracking/byNumPedido/36835552000167/PED-9/json");
      return new Response(JSON.stringify({ eventos: [] }), { status: 200 });
    });
    try {
      const envelope = await braspressAdapter.execute("track", {
        cnpjRemetente: "36835552000167",
        numeroPedido: "PED-9",
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, true);
      assertStringIncludes(
        ultimaRequisicao()?.url ?? "",
        "/v3/tracking/byNumPedido/36835552000167/PED-9/json",
      );
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter sem credencial configurada devolve erro sem chamar a rede", async () => {
  const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
    throw new Error("fetch não deveria ser chamado");
  });
  try {
    const envelope = await braspressAdapter.execute("quote", {
      cnpjRemetente: "36835552000167",
      cnpjDestinatario: "11222333000181",
      tipoFrete: 1,
      cepOrigem: "01310100",
      cepDestino: "20040020",
      vlrMercadoria: 1500,
      peso: 50,
      volumes: 10,
      cubagem: CUBAGEM,
    }, { timeoutMs: 1000 });

    assertEquals(envelope.ok, false);
    assertEquals(ultimaRequisicao(), null);
  } finally {
    restaurar();
  }
});

Deno.test("braspressAdapter.quote recusa CNPJ com dígito verificador errado sem chamar a rede (etapa 024)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
      throw new Error("fetch não deveria ser chamado");
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000166",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: "01310100",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, false);
      assertEquals(envelope.error && envelope.error.code, "payload_invalido");
      assertEquals(ultimaRequisicao(), null);
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote recusa CEP zerado e CEP sem dígito suficiente (etapa 024)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
      throw new Error("fetch não deveria ser chamado");
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: "00000000",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, false);
      assertEquals(envelope.error && envelope.error.code, "payload_invalido");
      assertEquals(ultimaRequisicao(), null);
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote completa o zero à esquerda do CEP vindo como number (achado B4)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() =>
      new Response(JSON.stringify({ prazo: 3, valor: 42.5 }), { status: 200 })
    );
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: 1310100,
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, true);
      const corpoEnviado = JSON.parse(await ultimaRequisicao()!.text());
      assertEquals(corpoEnviado.cepOrigem, "01310100");
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote recusa soma de volumes divergente da cubagem (achado B12)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() => {
      throw new Error("fetch não deveria ser chamado");
    });
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: "01310100",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 12, // cubagem soma 10
        cubagem: CUBAGEM,
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, false);
      assertEquals(ultimaRequisicao(), null);
    } finally {
      restaurar();
    }
  });
});

Deno.test("braspressAdapter.quote converte cubagem em centímetro para metro (etapa 023)", async () => {
  await comCredenciais(async () => {
    const { restaurar, ultimaRequisicao } = comFetchFixo(() =>
      new Response(JSON.stringify({ prazo: 3, valor: 42.5 }), { status: 200 })
    );
    try {
      const envelope = await braspressAdapter.execute("quote", {
        cnpjRemetente: "36835552000167",
        cnpjDestinatario: "11222333000181",
        tipoFrete: 1,
        cepOrigem: "01310100",
        cepDestino: "20040020",
        vlrMercadoria: 1500,
        peso: 50,
        volumes: 10,
        cubagem: [{ comprimento: 67, largura: 67, altura: 46, volumes: 10, unidade: "cm" }],
      }, { timeoutMs: 1000 });

      assertEquals(envelope.ok, true);
      const corpoEnviado = JSON.parse(await ultimaRequisicao()!.text());
      assertEquals(corpoEnviado.cubagem, [
        { comprimento: 0.67, largura: 0.67, altura: 0.46, volumes: 10 },
      ]);
    } finally {
      restaurar();
    }
  });
});
