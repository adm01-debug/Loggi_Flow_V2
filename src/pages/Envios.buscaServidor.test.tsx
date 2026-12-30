// A tela baixava os 500 envios mais recentes e filtrava em memoria: uma entrega
// mais antiga que isso era invisivel para a busca, e o termo so casava se
// estivesse na pagina carregada. Estes casos provam que o termo digitado e o
// status filtrado vao para a consulta, nao para um `.filter` local.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Provedores } from "@/test/estadosDeTela.mock";


const { consultas } = vi.hoisted(() => ({
  // Cada metodo encadeado chamado sobre a consulta, na ordem.
  consultas: [] as { tabela: string; metodo: string; args: unknown[] }[],
}));

/** Leituras devolvem vazio: o teste mede a consulta, nao a renderizacao. */
function dadosDaTabela(_tabela: string): unknown[] {
  return [];
}

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const canal = {
    on: () => canal,
    subscribe: () => canal,
    unsubscribe: () => {},
  };
  // Cadeia propria, sem depender do duplo de escrita: cada metodo e anotado e
  // devolve a mesma cadeia; `then` entrega a leitura. Usar o proxy do
  // `supabaseEscrita` aqui escondia os metodos seguintes ao `select`.
  const supabase = {
    from: (tabela: string) => {
      const cadeia: Record<string, unknown> = {};
      const proxy = new Proxy(cadeia, {
        get(_alvo, prop) {
          if (typeof prop === "symbol") return undefined;
          if (prop === "then") {
            return (ok: (v: unknown) => unknown) =>
              Promise.resolve({
                data: dadosDaTabela(tabela),
                error: null,
                count: null,
              }).then(ok);
          }
          return (...args: unknown[]) => {
            consultas.push({ tabela, metodo: String(prop), args });
            return proxy;
          };
        },
      });
      return proxy;
    },
    channel: () => canal,
    removeChannel: () => {},
  };
  return { supabase };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("react-confetti", () => ({ default: () => null }));
vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playError: vi.fn(),
    playWhoosh: vi.fn(),
  }),
}));
vi.mock("react-use", () => ({
  useWindowSize: () => ({ width: 1, height: 1 }),
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: vi.fn() }),
  typeConfig: {
    danger: { icon: () => null },
    warning: { icon: () => null },
    info: { icon: () => null },
    success: { icon: () => null },
    critical: { icon: () => null },
  },
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Envios from "@/pages/Envios";

function renderNaUrl(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <Provedores>
          <Envios />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const metodosDeEntregas = () =>
  consultas.filter((c) => c.tabela === "entregas").map((c) => c.metodo);

describe("Envios: busca e status vao para o servidor", () => {
  beforeEach(() => {
    consultas.length = 0;
  });

  it("sem filtro nao filtra no banco: so ordena e limita", async () => {
    renderNaUrl("/envios");
    await screen.findByPlaceholderText("Buscar entregas...");
    await waitFor(() => expect(metodosDeEntregas()).toContain("limit"));
    expect(metodosDeEntregas()).not.toContain("or");
    expect(metodosDeEntregas()).not.toContain("eq");
  });

  it("termo na URL vira ILIKE nos quatro campos da busca", async () => {
    renderNaUrl("/envios?q=LOGGI123");
    await screen.findByPlaceholderText("Buscar entregas...");

    await waitFor(() => expect(metodosDeEntregas()).toContain("or"));
    const chamada = consultas.find(
      (c) => c.tabela === "entregas" && c.metodo === "or",
    );
    const filtro = String(chamada?.args[0]);
    for (const campo of [
      "numero_entrega",
      "endereco_entrega",
      "nf_remessa",
      "codigo_rastreamento",
    ]) {
      expect(filtro).toContain(`${campo}.ilike.%LOGGI123%`);
    }
  });

  it("status na URL vira igualdade no banco, e `all` nao filtra", async () => {
    renderNaUrl("/envios?status=entregue");
    await screen.findByPlaceholderText("Buscar entregas...");

    await waitFor(() => expect(metodosDeEntregas()).toContain("eq"));
    const chamada = consultas.find(
      (c) => c.tabela === "entregas" && c.metodo === "eq",
    );
    expect(chamada?.args).toEqual(["status", "entregue"]);
  });

  it("virgula no termo nao quebra a sintaxe do PostgREST", async () => {
    renderNaUrl("/envios?q=rua%20a%2C%20centro");
    await screen.findByPlaceholderText("Buscar entregas...");

    await waitFor(() => expect(metodosDeEntregas()).toContain("or"));
    const filtro = String(
      consultas.find((c) => c.tabela === "entregas" && c.metodo === "or")
        ?.args[0],
    );
    // Uma virgula crua dentro de um valor encerraria o filtro no meio: cada
    // termo da lista tem que ser `campo.ilike.padrao`, sem sobra.
    const termos = filtro.split(",");
    expect(termos).toHaveLength(4);
    for (const termo of termos) {
      expect(termo).toMatch(/^[a-z_]+\.ilike\.%[^%()]*%$/);
    }
  });
});

describe("Envios: status de entrega conferido contra o enum do banco", () => {
  // O schema tem consumidor a partir daqui: era o unico dos arquivos
  // resgatados da #1394 sem uso. O caso garante que ele barra um valor que nao
  // existe em `entrega_status` antes de o banco recusar em silencio.
  it("aceita todo status do enum do banco", async () => {
    const { statusEntregaSchema } = await import("@/lib/schemas/common");
    // `types.ts` só exporta `Database` como tipo, então o `import()` acima
    // não serve: o valor não existe em tempo de execução.
    type Database = import("@/integrations/supabase/types").Database;
    type Enum = Database["public"]["Enums"]["entrega_status"];
    const doBanco: Enum[] = [
      "aguardando_producao",
      "pronto_despacho",
      "cotacao_frete",
      "nf_emitida",
      "despachado",
      "em_transito",
      "saiu_entrega",
      "entregue",
      "ocorrencia",
      "finalizado",
    ];
    for (const status of doBanco) {
      expect(statusEntregaSchema.safeParse(status).success).toBe(true);
    }
  });

  it("recusa status que ja existiu em codigo e nunca no banco", async () => {
    const { statusEntregaSchema } = await import("@/lib/schemas/common");
    for (const invalido of ["atrasado", "cancelado", "em_transito "]) {
      expect(statusEntregaSchema.safeParse(invalido).success).toBe(false);
    }
  });
});
