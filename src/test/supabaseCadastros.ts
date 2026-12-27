/**
 * Duplo do cliente Supabase para os cadastros da cotação (E137/E138): leitura por
 * tabela (com erro opcional), `insert`, `update` com `count` e o registro de cada
 * chamada, para o teste conferir filtros e o que foi gravado.
 */
export interface EstadoCadastros {
  linhas: Record<string, unknown[]>;
  erroLeitura: { code?: string; message: string } | null;
  escrita: {
    error: { code?: string; message: string } | null;
    count: number | null;
  };
  chamadas: { tabela: string; metodo: string; args: unknown[] }[];
}

export function novoEstadoCadastros(): EstadoCadastros {
  return {
    linhas: {},
    erroLeitura: null,
    escrita: { error: null, count: 1 },
    chamadas: [],
  };
}

export function criarSupabaseCadastros(estado: EstadoCadastros) {
  const from = (tabela: string) => {
    let escrevendo = false;
    const ler = () =>
      estado.erroLeitura
        ? { data: null, error: estado.erroLeitura, count: null }
        : { data: estado.linhas[tabela] ?? [], error: null, count: null };
    const resolver = () =>
      escrevendo ? { data: null, ...estado.escrita } : ler();
    const cadeia: object = new Proxy(
      {},
      {
        get(_alvo, prop) {
          if (typeof prop === "symbol") return undefined;
          if (prop === "then") {
            return (
              ok: (v: unknown) => unknown,
              falha: (e: unknown) => unknown,
            ) => Promise.resolve(resolver()).then(ok, falha);
          }
          return (...args: unknown[]) => {
            if (["insert", "update", "delete", "upsert"].includes(prop)) {
              escrevendo = true;
            }
            estado.chamadas.push({ tabela, metodo: prop, args });
            return cadeia;
          };
        },
      },
    );
    return cadeia;
  };
  return { from };
}
