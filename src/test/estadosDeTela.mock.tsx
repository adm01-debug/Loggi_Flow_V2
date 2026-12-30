/**
 * Etapa 130 do PLANO_UX_NAVEGACAO_200_ETAPAS: as quatros estados de uma tela
 * renderizam o componente certo. O Supabase e a rota sao trocados por dublês
 * fixos para cada teste controlar carregando, erro, vazio e cheio.
 */
import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

export type Resposta = { data: unknown; error: unknown; count?: number } | Promise<Resposta>;

/** Fila de respostas por tabela; a ultima se repete. */
// eslint-disable-next-line react-refresh/only-export-components -- helper de teste, nao componente
export function dubleDoSupabase(fonte: Record<string, Resposta | Resposta[]>) {
  // Lido no momento do `await`: o teste troca o conteudo depois do mock.
  const respostas = fonte;
  // Reiniciado a cada teste: o mesmo objeto e reaproveitado entre casos.
  const usadas: Record<string, number> = {};
  (globalThis as Record<string, unknown>).__limparFilaDuble = () => {
    for (const chave of Object.keys(usadas)) delete usadas[chave];
  };
  // A leitura de transportadoras passa pela visao sem as colunas de credencial
  // (E107); para o duble, a visao e a mesma tabela.
  const fila = (tabela: string) =>
    tabela === "transportadoras_publicas" ? "transportadoras" : tabela;
  const prox = (tabela: string) => {
    tabela = fila(tabela);
    const bruto = respostas[tabela];
    if (bruto === undefined)
      throw new Error(
        "dubleDoSupabase: sem resposta para a tabela '" + tabela + "' (fila vazia: " + Object.keys(respostas).join(", ") + ")",
      );
    const lista = Array.isArray(bruto) ? bruto : [bruto];
    const i = usadas[tabela] ?? 0;
    usadas[tabela] = i + 1;
    return lista[Math.min(i, lista.length - 1)];
  };
  const consulta = (tabela: string) => {
    const api: Record<string, unknown> = {};
    /** Metodo encadeavel devolve o proprio builder; `await` dispara a resposta. */
    api.__resolver = (ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      final().then(ok, falha);
    api.__self = undefined as unknown;
    const final = () => {
      const r = prox(tabela);
      if (r instanceof Promise) return r;
      // PostgREST responde `{ data, count }`; o `count` acompanha o pedido.
      const querContagem = api.count !== undefined;
      return Promise.resolve({
        data: r.data,
        error: r.error,
        count: querContagem ? ((r.data as unknown[] | null)?.length ?? 0) : null,
      });
    };
    const proxy = new Proxy(api, {
      get(alvo, chave) {
        if (chave in alvo) return alvo[chave as string];
        // `then`/`catch`: o builder virou promessa.
        if (chave === "then" || chave === "catch") return alvo.__resolver;
        // `.select(..., { count: "exact" })` pede a contagem na resposta.
        return (...args: unknown[]) => {
          if (chave === "select") {
            const opcoes = args[1] as { count?: string } | undefined;
            if (opcoes?.count) alvo.count = opcoes.count;
          }
          return proxy;
        };
      },
    });
    api.__self = proxy;
    return proxy;
  };
  const auth = {
    getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  };
  return {
    from: (tabela: string) => consulta(tabela),
    // Encadeia como o cliente real: `.on(...).on(...).subscribe()` sem quebrar.
    channel: () => {
      const canal = {
        on: () => canal,
        subscribe: () => ({ unsubscribe: () => {} }),
        unsubscribe: () => {},
      };
      return canal;
    },
    removeChannel: () => {},
    auth,
    /** Atalho para `from(...)`: varias telas chamam `supabase.rpc`. */
    rpc: () => Promise.resolve({ data: [], error: null }),
  };
}

/** App sem shell: so os provedores que o MainLayout traria (dica dos botoes). */
export function Provedores({ children }: { children: ReactNode }) {
  return <TooltipProvider delayDuration={0}>{children}</TooltipProvider>;
}

/** Shell vazio: a tela renderiza sem menu, cabecalho nem provider. */
export function ShellVazio({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}
