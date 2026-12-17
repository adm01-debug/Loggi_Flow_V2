/**
 * Duplo do cliente Supabase para testar escritas que o RLS pode filtrar.
 *
 * O PostgREST devolve `{ error: null, count: 0 }` quando o RLS esconde a linha de
 * um UPDATE/DELETE. Aqui a leitura (`select`) devolve `dados[tabela]` e qualquer
 * escrita (`update`/`delete`/`insert`/`upsert`) devolve `estado.resultado`, que o
 * teste troca entre `count: 0` (RLS filtrou) e `count: 1` (gravou).
 *
 * Uso, dentro do `vi.mock`:
 *
 *   const { estado } = vi.hoisted(() => ({ estado: novoEstadoEscrita() }));
 *   vi.mock("@/integrations/supabase/client", async () => {
 *     const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
 *     return { supabase: criarSupabaseEscrita({ clientes: [...] }, estado) };
 *   });
 */
export interface ResultadoEscrita {
  error: { message: string } | null;
  count: number | null;
}

export interface ChamadaEscrita {
  tabela: string;
  operacao: string;
  args: unknown[];
}

export interface EstadoEscrita {
  resultado: ResultadoEscrita;
  chamadas: ChamadaEscrita[];
}

export function novoEstadoEscrita(): EstadoEscrita {
  return { resultado: { error: null, count: 1 }, chamadas: [] };
}

const OPERACOES_ESCRITA = ["update", "delete", "insert", "upsert"];

export function criarSupabaseEscrita(
  dados: Record<string, unknown[]>,
  estado: EstadoEscrita,
) {
  const from = (tabela: string) => {
    let operacao: string | null = null;
    const resolver = () =>
      operacao
        ? { data: null, ...estado.resultado }
        : { data: dados[tabela] ?? [], error: null, count: null };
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
            if (OPERACOES_ESCRITA.includes(prop)) {
              operacao = prop;
              estado.chamadas.push({ tabela, operacao: prop, args });
            }
            return cadeia;
          };
        },
      },
    );
    return cadeia;
  };
  return { from };
}
