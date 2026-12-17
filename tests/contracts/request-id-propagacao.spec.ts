import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { REQUEST_ID_HEADER } from "@/lib/requestId";
import "@/integrations/supabase/client";

// O cliente é o ponto único: os 33 arquivos que chamam `supabase.functions.invoke`
// passam pelo `fetch` configurado aqui. Sem isso, `x-request-id` existia só na
// allowlist de CORS — ninguém gerava, ninguém repassava.
const opcoes = vi.mocked(createClient).mock.calls[0]?.[2] as
  { global?: { fetch?: typeof fetch } } | undefined;

type FetchFalso = (
  entrada: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

describe("x-request-id: cliente supabase propaga nas edge functions", () => {
  it("o cliente é criado com um fetch próprio", () => {
    expect(typeof opcoes?.global?.fetch).toBe("function");
  });

  it("chamada de edge function sai com x-request-id", async () => {
    const base = vi.fn<FetchFalso>(
      async () => new Response("{}", { status: 200 }),
    );
    vi.stubGlobal("fetch", base);

    await opcoes!.global!.fetch!(
      "https://projeto.supabase.co/functions/v1/validate-login",
      { method: "POST" },
    );
    vi.unstubAllGlobals();

    const headers = new Headers(base.mock.calls[0][1]?.headers);
    expect(headers.get(REQUEST_ID_HEADER)).toBeTruthy();
  });

  it("chamada REST segue sem o header (não quebra PostgREST)", async () => {
    const base = vi.fn<FetchFalso>(
      async () => new Response("[]", { status: 200 }),
    );
    vi.stubGlobal("fetch", base);

    await opcoes!.global!.fetch!(
      "https://projeto.supabase.co/rest/v1/profiles",
    );
    vi.unstubAllGlobals();

    const headers = new Headers(base.mock.calls[0][1]?.headers);
    expect(headers.has(REQUEST_ID_HEADER)).toBe(false);
  });
});
