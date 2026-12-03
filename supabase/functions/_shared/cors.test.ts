import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { corsHeaders, corsResponse, getCorsHeaders } from "./cors.ts";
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
