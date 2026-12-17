import { describe, expect, it, vi } from "vitest";
// O setup global troca `@supabase/supabase-js` por um dublê; aqui queremos o
// cliente de verdade, para provar que o header sobrevive ao FunctionsClient.
vi.unmock("@supabase/supabase-js");
import { createClient } from "@supabase/supabase-js";
import {
  REQUEST_ID_HEADER,
  criarFetchComRequestId,
  ehChamadaDeEdgeFunction,
  gerarRequestId,
} from "./requestId";

const URL_FUNCAO =
  "https://jvfhclubfpxrtrrazrgr.supabase.co/functions/v1/validate-login";
const URL_REST =
  "https://jvfhclubfpxrtrrazrgr.supabase.co/rest/v1/profiles?select=id";

const resposta = () => new Response("{}", { status: 200 });

type FetchFalso = (
  entrada: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

function envolvido() {
  const base = vi.fn<FetchFalso>(async () => resposta());
  return { base, fetchComId: criarFetchComRequestId(base) };
}

const headersDaChamada = (
  base: { mock: { calls: Parameters<FetchFalso>[] } },
  i = 0,
) => new Headers(base.mock.calls[i][1]?.headers);

describe("requestId: correlação das chamadas de edge function", () => {
  it("gera um id diferente a cada chamada", () => {
    const ids = new Set(Array.from({ length: 20 }, gerarRequestId));
    expect(ids.size).toBe(20);
    for (const id of ids) expect(id.length).toBeGreaterThanOrEqual(8);
  });

  it("reconhece só a URL de edge function", () => {
    expect(ehChamadaDeEdgeFunction(URL_FUNCAO)).toBe(true);
    expect(ehChamadaDeEdgeFunction(new URL(URL_FUNCAO))).toBe(true);
    expect(ehChamadaDeEdgeFunction(new Request(URL_FUNCAO))).toBe(true);
    expect(ehChamadaDeEdgeFunction(URL_REST)).toBe(false);
  });

  it("manda x-request-id em toda chamada de edge function", async () => {
    const { base, fetchComId } = envolvido();
    await fetchComId(URL_FUNCAO, { method: "POST", headers: { apikey: "k" } });

    const headers = headersDaChamada(base);
    expect(headers.get(REQUEST_ID_HEADER)).toBeTruthy();
    expect(headers.get("apikey")).toBe("k");
  });

  it("usa um id novo por chamada", async () => {
    const { base, fetchComId } = envolvido();
    await fetchComId(URL_FUNCAO, { method: "POST" });
    await fetchComId(URL_FUNCAO, { method: "POST" });

    const primeiro = headersDaChamada(base, 0).get(REQUEST_ID_HEADER);
    const segundo = headersDaChamada(base, 1).get(REQUEST_ID_HEADER);
    expect(primeiro).toBeTruthy();
    expect(primeiro).not.toBe(segundo);
  });

  it("não toca nas chamadas REST (P18: PostgREST não aceita o header)", async () => {
    const { base, fetchComId } = envolvido();
    await fetchComId(URL_REST, { headers: { apikey: "k" } });

    expect(headersDaChamada(base).has(REQUEST_ID_HEADER)).toBe(false);
    expect(base.mock.calls[0][1]).toEqual({ headers: { apikey: "k" } });
  });

  it("respeita um id já informado pelo chamador", async () => {
    const { base, fetchComId } = envolvido();
    await fetchComId(URL_FUNCAO, {
      headers: { [REQUEST_ID_HEADER]: "id-do-chamador" },
    });

    expect(headersDaChamada(base).get(REQUEST_ID_HEADER)).toBe(
      "id-do-chamador",
    );
  });
});

describe("requestId: ponta a ponta pelo FunctionsClient real", () => {
  it("functions.invoke do cliente supabase chega com x-request-id", async () => {
    const base = vi.fn<FetchFalso>(async () => resposta());
    const cliente = createClient(
      "https://projeto.supabase.co",
      "chave-publica",
      {
        global: { fetch: criarFetchComRequestId(base) },
      },
    );

    await cliente.functions.invoke("validate-login", {
      body: { email: "a@b.c" },
    });

    expect(String(base.mock.calls[0][0])).toContain(
      "/functions/v1/validate-login",
    );
    expect(headersDaChamada(base).get(REQUEST_ID_HEADER)).toBeTruthy();
  });
});
