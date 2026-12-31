import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { createRestCarrierAdapter } from "./genericRestCarrierAdapter.ts";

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

Deno.test("createRestCarrierAdapter monta Basic Auth e devolve dado de sucesso", async () => {
  const { restaurar, ultimaRequisicao } = comFetchFixo((req) => {
    assertEquals(req.method, "POST");
    assertStringIncludes(req.url, "https://api.exemplo.com/v1/cotacao");
    return new Response(JSON.stringify({ prazo: 3, valor: 42.5 }), { status: 200 });
  });

  try {
    const adapter = createRestCarrierAdapter({
      slug: "rodonaves", // slug existente só para o teste não depender de novo tipo
      label: "Exemplo",
      baseUrlEnv: "EXEMPLO_BASE_URL",
      auth: { type: "basic", userEnv: "EXEMPLO_USER", passEnv: "EXEMPLO_PASS" },
      env: {
        EXEMPLO_BASE_URL: "https://api.exemplo.com",
        EXEMPLO_USER: "user",
        EXEMPLO_PASS: "pass",
      },
      operations: {
        quote: {
          method: "POST",
          path: () => "/v1/cotacao",
          body: (input) => input,
        },
      },
    });

    const envelope = await adapter.execute("quote", { cep: "01310100" });
    assertEquals(envelope.ok, true);
    assertEquals(envelope.data, { prazo: 3, valor: 42.5 });

    const req = ultimaRequisicao();
    assertEquals(req?.headers.get("Authorization"), `Basic ${btoa("user:pass")}`);
  } finally {
    restaurar();
  }
});

Deno.test("createRestCarrierAdapter falha com credencial ausente antes de chamar a rede", async () => {
  let chamouRede = false;
  const { restaurar } = comFetchFixo(() => {
    chamouRede = true;
    return new Response("{}", { status: 200 });
  });

  try {
    const adapter = createRestCarrierAdapter({
      slug: "rodonaves",
      label: "Exemplo",
      baseUrlEnv: "EXEMPLO_BASE_URL",
      auth: { type: "bearer", tokenEnv: "EXEMPLO_TOKEN" },
      env: { EXEMPLO_BASE_URL: "https://api.exemplo.com" },
      operations: {
        track: { method: "GET", path: () => "/v1/rastreio" },
      },
    });

    const envelope = await adapter.execute("track", {});
    assertEquals(envelope.ok, false);
    assertEquals(envelope.error?.code, "credencial_ausente");
    assertEquals(chamouRede, false);
  } finally {
    restaurar();
  }
});

Deno.test("createRestCarrierAdapter traduz 4xx/5xx em erro do contrato", async () => {
  const { restaurar } = comFetchFixo(() =>
    new Response(JSON.stringify({ mensagem: "CEP invalido" }), { status: 422 }),
  );

  try {
    const adapter = createRestCarrierAdapter({
      slug: "rodonaves",
      label: "Exemplo",
      baseUrlEnv: "EXEMPLO_BASE_URL",
      auth: { type: "none" },
      env: { EXEMPLO_BASE_URL: "https://api.exemplo.com" },
      operations: {
        quote: { method: "POST", path: () => "/v1/cotacao" },
      },
    });

    const envelope = await adapter.execute("quote", {});
    assertEquals(envelope.ok, false);
    assertEquals(envelope.error?.httpStatus, 422);
    assertEquals(envelope.error?.code, "transportadora_indisponivel");
  } finally {
    restaurar();
  }
});

Deno.test("createRestCarrierAdapter detecta erro de negocio em resposta 2xx", async () => {
  const { restaurar } = comFetchFixo(() =>
    new Response(JSON.stringify({ sucesso: false, motivo: "fora da malha" }), {
      status: 200,
    }),
  );

  try {
    const adapter = createRestCarrierAdapter({
      slug: "rodonaves",
      label: "Exemplo",
      baseUrlEnv: "EXEMPLO_BASE_URL",
      auth: { type: "none" },
      env: { EXEMPLO_BASE_URL: "https://api.exemplo.com" },
      operations: {
        quote: {
          method: "POST",
          path: () => "/v1/cotacao",
          isBusinessError: (json) => {
            const corpo = json as { sucesso?: boolean; motivo?: string };
            return corpo.sucesso === false ? corpo.motivo ?? "erro" : null;
          },
        },
      },
    });

    const envelope = await adapter.execute("quote", {});
    assertEquals(envelope.ok, false);
    assertEquals(envelope.error?.code, "transportadora_recusou");
    assertEquals(envelope.error?.message, "fora da malha");
  } finally {
    restaurar();
  }
});

Deno.test("createRestCarrierAdapter so declara as operacoes configuradas", () => {
  const adapter = createRestCarrierAdapter({
    slug: "rodonaves",
    label: "Exemplo",
    baseUrlEnv: "EXEMPLO_BASE_URL",
    auth: { type: "none" },
    env: {},
    operations: {
      track: { method: "GET", path: () => "/v1/rastreio" },
    },
  });

  assertEquals(adapter.operations, ["track"]);
  assertEquals(adapter.supports("quote"), false);
  assertEquals(adapter.supports("track"), true);
});

Deno.test("credencial da tela vence o ambiente, mas nunca troca a URL base", async () => {
  const { restaurar, ultimaRequisicao } = comFetchFixo(() =>
    new Response("{}", { status: 200 })
  );

  try {
    const adapter = createRestCarrierAdapter({
      slug: "rodonaves",
      label: "Exemplo",
      baseUrlEnv: "EXEMPLO_BASE_URL",
      auth: { type: "basic", userEnv: "EXEMPLO_USER", passEnv: "EXEMPLO_PASS" },
      env: {
        EXEMPLO_BASE_URL: "https://api.exemplo.com",
        EXEMPLO_USER: "user",
        EXEMPLO_PASS: "pass",
      },
      operations: { track: { method: "GET", path: () => "/v1/track" } },
    });

    await adapter.execute("track", {}, {
      credenciais: {
        EXEMPLO_BASE_URL: "https://outro.exemplo.org",
        EXEMPLO_USER: "tela",
        EXEMPLO_PASS: "nova",
      },
    });

    const req = ultimaRequisicao();
    assertEquals(req?.headers.get("Authorization"), `Basic ${btoa("tela:nova")}`);
    assertStringIncludes(req!.url, "https://api.exemplo.com/");
  } finally {
    restaurar();
  }
});
