import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  corsHeaders,
  corsHeadersEstaticos,
  corsResponse,
  getCorsHeaders,
} from "./cors.ts";
import { REQUEST_ID_HEADER } from "./requestId.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const req = (headers: Record<string, string> = {}) =>
  new Request("https://exemplo.test/f", { method: "OPTIONS", headers });

Deno.test("x-request-id está na allowlist e no expose do CORS", () => {
  for (const headers of [corsHeaders, getCorsHeaders(req())]) {
    assert(headers["Access-Control-Allow-Headers"].includes(REQUEST_ID_HEADER));
    assert(
      headers["Access-Control-Expose-Headers"].includes(REQUEST_ID_HEADER),
    );
  }
});

Deno.test("getCorsHeaders devolve o x-request-id recebido do cliente", () => {
  const id = "abcdabcd-1111-2222-3333-444444444444";
  assertEquals(
    getCorsHeaders(req({ [REQUEST_ID_HEADER]: id }))[REQUEST_ID_HEADER],
    id,
  );
});

Deno.test(
  "getCorsHeaders gera o x-request-id quando o cliente não manda",
  () => {
    const id = getCorsHeaders(req())[REQUEST_ID_HEADER];
    assert(UUID.test(id), id);
  },
);

Deno.test("getCorsHeaders sem Request não inventa correlação", () => {
  assertEquals(getCorsHeaders()[REQUEST_ID_HEADER], undefined);
});

Deno.test("o preflight 204 já volta com o x-request-id", () => {
  const id = "deadbeef-1111-2222-3333-444444444444";
  const resposta = corsResponse(req({ [REQUEST_ID_HEADER]: id }));
  assertEquals(resposta.status, 204);
  assertEquals(resposta.headers.get(REQUEST_ID_HEADER), id);
});

const comEnv = <T>(valor: string | undefined, fn: () => T): T => {
  const anterior = Deno.env.get("ALLOWED_ORIGINS");
  try {
    if (valor === undefined) Deno.env.delete("ALLOWED_ORIGINS");
    else Deno.env.set("ALLOWED_ORIGINS", valor);
    return fn();
  } finally {
    if (anterior === undefined) Deno.env.delete("ALLOWED_ORIGINS");
    else Deno.env.set("ALLOWED_ORIGINS", anterior);
  }
};

Deno.test("origem autorizada recebe a própria origem e Vary: Origin", () => {
  comEnv("https://app.test,https://outro.test", () => {
    const headers = getCorsHeaders(
      req({ origin: "https://app.test" }),
    );
    assertEquals(headers["Access-Control-Allow-Origin"], "https://app.test");
    assertEquals(headers.Vary, "Origin");
  });
});

Deno.test("origem fora da lista não é anunciada", () => {
  comEnv("https://app.test", () => {
    const headers = getCorsHeaders(
      req({ origin: "https://malicioso.test" }),
    );
    assertEquals(headers["Access-Control-Allow-Origin"], undefined);
    assertEquals(headers.Vary, "Origin");
    // o preflight continua respondendo método/header, só sem liberar a origem
    assert(headers["Access-Control-Allow-Methods"].includes("POST"));
  });
});

Deno.test("requisição sem origem não é anunciada", () => {
  comEnv("https://app.test", () => {
    assertEquals(
      getCorsHeaders(req())["Access-Control-Allow-Origin"],
      undefined,
    );
  });
});

Deno.test("corsHeaders estático não anuncia a origem quando a lista é finita", () => {
  assertEquals(
    corsHeadersEstaticos(["https://app.test"])["Access-Control-Allow-Origin"],
    undefined,
  );
  comEnv("https://app.test", () => {
    assertEquals(corsHeaders["Access-Control-Allow-Origin"], undefined);
  });
});

Deno.test("corsHeaders estático libera tudo quando a lista é *", () => {
  assertEquals(
    corsHeadersEstaticos(["*"])["Access-Control-Allow-Origin"],
    "*",
  );
});

Deno.test("origem local é liberada quando a lista já libera alguma origem local", () => {
  comEnv("https://loggi.gift.app.br,http://localhost:5173", () => {
    const headers = getCorsHeaders(
      req({ origin: "http://127.0.0.1:8099" }),
    );
    assertEquals(
      headers["Access-Control-Allow-Origin"],
      "http://127.0.0.1:8099",
    );
  });
});

Deno.test("origem local não é liberada quando a lista só tem produção", () => {
  comEnv("https://loggi.gift.app.br", () => {
    const headers = getCorsHeaders(
      req({ origin: "http://127.0.0.1:8099" }),
    );
    assertEquals(headers["Access-Control-Allow-Origin"], undefined);
  });
});

Deno.test("domínio que só imita localhost não ganha a brecha de origem local", () => {
  comEnv("https://loggi.gift.app.br,http://localhost:5173", () => {
    for (const origem of [
      "http://localhost.malicioso.test",
      "http://127.0.0.1.malicioso.test",
      "https://127.0.0.1:8099.malicioso.test",
    ]) {
      assertEquals(
        getCorsHeaders(req({ origin: origem }))["Access-Control-Allow-Origin"],
        undefined,
        origem,
      );
    }
  });
});
