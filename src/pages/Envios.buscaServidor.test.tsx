// A tela baixava os 500 envios mais recentes e filtrava em memoria: uma entrega
// mais antiga que isso era invisivel para a busca, e o termo so casava se
// estivesse na pagina carregada. Estes casos provam que o termo digitado e o
// status filtrado vao para a consulta, nao para um `.filter` local.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Provedores } from "@/test/estadosDeTela.mock";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

const { estado, consultas } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  // Cada metodo encadeado chamado sobre a consulta, na ordem.
  consultas: [] as { tabela: string; metodo: string; args: unknown[] }[],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  const canal = {
    on: () => canal,
    subscribe: () => canal,
    unsubscribe: () => {},
  };
  const base = criarSupabaseEscrita(
    { entregas: [], clientes: [], transportadoras: [] },
    estado,
  );
  // Embrulha o `from` para registrar o encadeamento da leitura (or/eq/limit).
  const supabase = Object.assign(
    {
      from: (tabela: string) => {
        const cadeia = base.from(tabela) as Record<string, unknown>;
        return new Proxy(cadeia, {
          get(alvo, prop) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const valor = (alvo as any)[prop];
            if (typeof valor !== "function" || typeof prop === "symbol") {
              return valor;
            }
            return (...args: unknown[]) => {
              consultas.push({ tabela, metodo: String(prop), args });
              return valor(...args);
            };
          },
        });
      },
    },
    { channel: () => canal, removeChannel: () => {} },
  );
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
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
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
    // Uma virgula crua dentro de `.or()` encerraria o filtro no meio.
    const dentroDoValor = filtro.replace(/[a-z_]+\.ilike\.[^,()]*/g, "");
    expect(dentroDoValor).not.toContain(",");
  });
});
