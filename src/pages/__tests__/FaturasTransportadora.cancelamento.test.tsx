// E365: cancelar fatura exige motivo — a tela pergunta, envia o motivo e o
// banco recusa fatura cancelada sem ele.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, unknown>,
  updates: [] as { tabela: string; corpo: unknown }[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (tabela: string) => {
    const proxy: unknown = new Proxy(
      {},
      {
        get(_alvo, chave) {
          if (chave === "then")
            return (ok: (v: unknown) => unknown) =>
              Promise.resolve({
                data: estado.respostas[tabela] ?? null,
                error: null,
                count: 1,
              }).then(ok);
          return (corpo: unknown) => {
            if (chave === "update") estado.updates.push({ tabela, corpo });
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  return { supabase: { from } };
});

vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ isAdmin: true }) }));
vi.mock("@/components/ui/use-toast", () => ({ toast: vi.fn() }));

import FaturasTransportadora from "@/pages/FaturasTransportadora";

const faturas = (status: string, motivo: string | null) => [
  {
    id: "f1",
    transportadora_id: "t1",
    numero: "FAT-1",
    serie: null,
    emissao: "2026-12-01",
    vencimento: "2026-12-20",
    valor_total: 100,
    boleto_url: null,
    linha_digitavel: null,
    status,
    motivo_cancelamento: motivo,
    observacoes: null,
    transportadoras: { nome_fantasia: "Braspress", razao_social: "Braspress" },
    itens_fatura: [],
  },
];

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <FaturasTransportadora />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function abrirFatura() {
  fireEvent.click(await screen.findByRole("button", { name: "Abrir fatura FAT-1" }));
  return within(await screen.findByRole("dialog"));
}

describe("FaturasTransportadora: cancelamento com motivo (E365)", () => {
  beforeEach(() => {
    estado.respostas = {};
    estado.updates.length = 0;
  });

  it("pergunta o motivo e grava status cancelada com o motivo", async () => {
    estado.respostas.faturas_transportadora = faturas("recebida", null);
    const prompt = vi.spyOn(window, "prompt").mockReturnValue("  cobrada duas vezes ");
    renderizar();
    const dialogo = await abrirFatura();

    fireEvent.click(dialogo.getByRole("button", { name: /cancelar fatura/i }));

    await waitFor(() => expect(estado.updates).toHaveLength(1));
    expect(estado.updates[0]).toEqual({
      tabela: "faturas_transportadora",
      corpo: { status: "cancelada", motivo_cancelamento: "cobrada duas vezes" },
    });
    prompt.mockRestore();
  });

  it("nao grava nada quando o motivo vem vazio", async () => {
    estado.respostas.faturas_transportadora = faturas("recebida", null);
    const prompt = vi.spyOn(window, "prompt").mockReturnValue("   ");
    renderizar();
    const dialogo = await abrirFatura();

    fireEvent.click(dialogo.getByRole("button", { name: /cancelar fatura/i }));

    await new Promise((r) => setTimeout(r, 20));
    expect(estado.updates).toHaveLength(0);
    prompt.mockRestore();
  });

  it("mostra o motivo no cartao quando a fatura esta cancelada", async () => {
    estado.respostas.faturas_transportadora = faturas("cancelada", "nota emitida em duplicidade");
    renderizar();
    const dialogo = await abrirFatura();
    expect(
      dialogo.getByText(/cancelada: nota emitida em duplicidade/i),
    ).toBeInTheDocument();
    expect(
      dialogo.getByRole("button", { name: /cancelar fatura/i }),
    ).toBeDisabled();
  });
});
