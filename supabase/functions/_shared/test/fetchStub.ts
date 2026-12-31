// Substitui o fetch global durante o teste e restaura no `finally`.
export type Chamada = { url: string; body?: unknown };

export async function comFetchFalso<T>(
  resposta: (url: string) => unknown,
  corpo: () => Promise<T>,
): Promise<T & { chamadas: Chamada[] }> {
  const original = globalThis.fetch;
  const chamadas: Chamada[] = [];
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    chamadas.push({
      url,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    return Promise.resolve(
      new Response(JSON.stringify(resposta(url)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    const valor = await corpo();
    return Object.assign(valor as object, { chamadas }) as T & { chamadas: Chamada[] };
  } finally {
    globalThis.fetch = original;
  }
}
