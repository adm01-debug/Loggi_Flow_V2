// E002 — a ficha de /envios/:id mostra o envio pelo link e pelo menu.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Provedores } from "@/test/estadosDeTela.mock";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> })
        .respostas,
    ),
  };
});

const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Envios from "@/pages/Envios";

function Local() {
  return <span data-testid="local">{useLocation().pathname}</span>;
}

/** Como o `RouteTransition` do App: a troca de caminho remonta a tela. */
function RotasComTroca() {
  const { pathname } = useLocation();
  return (
    <div key={pathname}>
      <Routes>
        <Route path="/envios" element={<Envios />} />
        <Route path="/envios/:id" element={<Envios />} />
      </Routes>
    </div>
  );
}

function renderizar(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <Provedores>
          <RotasComTroca />
          <Local />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const entrega = (id: string, numero: string, endereco: string) => ({
  id,
  numero_entrega: numero,
  endereco_entrega: endereco,
  contato_cliente: null,
  status: "pronto_despacho",
  codigo_rastreamento: null,
  previsao_entrega: null,
  data_entrega_efetiva: null,
  tipo_frete: null,
  valor_frete: null,
  nf_remessa: null,
  nf_remessa_url: null,
  comprovante_entrega_url: null,
  observacoes: null,
  created_at: "2026-01-01T00:00:00Z",
  cliente: { id: "c1", razao_social: "Acme Ltda", nome_fantasia: "Acme" },
  transportadora: null,
});

const NA_LISTA = entrega("e1", "ENT-2026-0001", "Rua das Flores, 10");
const FORA_DA_LISTA = entrega("e9", "ENT-2025-0999", "Av. Antiga, 99");

const AUXILIARES = {
  clientes: { data: [], error: null },
  transportadoras: { data: [], error: null },
};

describe("Envios: ficha do envio em /envios/:id (E002)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas))
      delete estado.respostas[chave];
    (
      globalThis as unknown as { __limparFilaDuble?: () => void }
    ).__limparFilaDuble?.();
  });

  it("link direto mostra número, cliente e endereço do envio da lista", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [NA_LISTA], error: null },
      ...AUXILIARES,
    });
    renderizar("/envios/e1");
    const ficha = await screen.findByRole("dialog");
    expect(
      await within(ficha).findByText("ENT-2026-0001"),
    ).toBeInTheDocument();
    expect(within(ficha).getByText("Acme")).toBeInTheDocument();
    expect(within(ficha).getByText("Rua das Flores, 10")).toBeInTheDocument();
  });

  it("envio fora dos 500 da lista é buscado pelo id", async () => {
    Object.assign(estado.respostas, {
      entregas: [
        { data: [NA_LISTA], error: null },
        { data: FORA_DA_LISTA, error: null },
      ],
      ...AUXILIARES,
    });
    renderizar("/envios/e9");
    const ficha = await screen.findByRole("dialog");
    expect(
      await within(ficha).findByText("ENT-2025-0999"),
    ).toBeInTheDocument();
    expect(within(ficha).getByText("Av. Antiga, 99")).toBeInTheDocument();
  });

  it("id inexistente mostra 'Envio não encontrado' e volta para /envios", async () => {
    Object.assign(estado.respostas, {
      // Lista, busca pelo id (nada) e a lista de novo ao voltar para /envios.
      entregas: [
        { data: [NA_LISTA], error: null },
        { data: null, error: null },
        { data: [NA_LISTA], error: null },
      ],
      ...AUXILIARES,
    });
    renderizar("/envios/nao-existe");
    const ficha = await screen.findByRole("dialog");
    expect(
      await within(ficha).findByText("Envio não encontrado"),
    ).toBeInTheDocument();
    await userEvent.click(
      within(ficha).getByRole("button", { name: "Voltar para Envios" }),
    );
    expect(screen.getByTestId("local")).toHaveTextContent(/^\/envios$/);
  });

  it("menu 'Ver Detalhes' abre a ficha com os dados do envio", async () => {
    Object.assign(estado.respostas, {
      entregas: { data: [NA_LISTA], error: null },
      ...AUXILIARES,
    });
    const usuario = userEvent.setup();
    renderizar("/envios");
    const numero = await screen.findByText("ENT-2026-0001");
    const linha = numero.closest("[data-index], tr, li, .group") as HTMLElement;
    const gatilhos = within(linha ?? document.body).getAllByRole("button");
    await usuario.click(gatilhos[gatilhos.length - 1]);
    await usuario.click(await screen.findByText("Ver Detalhes"));
    expect(screen.getByTestId("local")).toHaveTextContent("/envios/e1");
    const ficha = await screen.findByRole("dialog");
    expect(within(ficha).getByText("Rua das Flores, 10")).toBeInTheDocument();
    expect(within(ficha).getByText("Acme")).toBeInTheDocument();
  });
});
