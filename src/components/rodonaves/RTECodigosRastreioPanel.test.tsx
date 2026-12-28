import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RTECodigosRastreioPanel } from "./RTECodigosRastreioPanel";

const mock = vi.hoisted(() => ({
  lista: { data: [] as unknown[], error: null as Error | null },
  gravacao: { data: { id: "1" } as unknown, error: null as Error | null },
  update: vi.fn(),
  isAdmin: true,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: mock.isAdmin }),
}));

const lerGravacao = async () => mock.gravacao;
const respostaDoUpdate = { select: () => ({ maybeSingle: lerGravacao }) };
const cadeiaDoUpdate = { eq: () => respostaDoUpdate };

const cadeiaDeLeitura = {
  eq: () => cadeiaDeLeitura,
  order: () => cadeiaDeLeitura,
  limit: () => cadeiaDeLeitura,
  then: (resolver: (valor: unknown) => unknown) => resolver(mock.lista),
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => cadeiaDeLeitura,
      update: (valores: unknown) => {
        mock.update(valores);
        return cadeiaDoUpdate;
      },
    }),
  },
}));

const linha = {
  id: "1",
  sistema: "event",
  codigo: "99",
  fase: null,
  categoria: null,
  rotulo: null,
  conhecido: false,
  observacoes: "Visto no sync de rastreio",
};

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <RTECodigosRastreioPanel />
    </QueryClientProvider>,
  );
}

describe("RTECodigosRastreioPanel", () => {
  beforeEach(() => {
    mock.lista = { data: [linha], error: null };
    mock.gravacao = { data: { id: "1" }, error: null };
    mock.isAdmin = true;
    mock.update.mockClear();
  });

  it("classifica a fase de um código pendente", async () => {
    montar();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Classificar código event 99/,
      }),
    );
    fireEvent.change(screen.getByLabelText("Fase"), {
      target: { value: "em_rota" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(mock.update).toHaveBeenCalledWith({
        fase: "em_rota",
        conhecido: true,
      }),
    );
  });

  it("código de evento pode ficar sem mudar o status", async () => {
    montar();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Classificar código event 99/,
      }),
    );
    fireEvent.change(screen.getByLabelText("Fase"), {
      target: { value: "nenhuma" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(mock.update).toHaveBeenCalledWith({ fase: null, conhecido: true }),
    );
  });

  it("passo (step) é fixo no sistema e não se edita", async () => {
    mock.lista = {
      data: [{ ...linha, sistema: "step", conhecido: true }],
      error: null,
    };
    montar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Ver todos (1)" }),
    );
    expect(
      screen.queryByRole("button", { name: /Editar código/ }),
    ).not.toBeInTheDocument();
  });

  it("código proceda grava ocorrência, não fase", async () => {
    mock.lista = { data: [{ ...linha, sistema: "proceda" }], error: null };
    montar();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Classificar código proceda 99/,
      }),
    );
    fireEvent.change(screen.getByLabelText("Ocorrência"), {
      target: { value: "avaria" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(mock.update).toHaveBeenCalledWith({
        categoria: "avaria",
        severidade: "critico",
        rotulo: null,
        conhecido: true,
      }),
    );
  });

  it("quem não é administrador só lê", async () => {
    mock.isAdmin = false;
    montar();
    expect(await screen.findByText("99")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Classificar/ }),
    ).not.toBeInTheDocument();
  });

  it("mostra o estado vazio e o dicionário sob demanda", async () => {
    mock.lista = {
      data: [{ ...linha, conhecido: true, fase: "entregue" }],
      error: null,
    };
    montar();
    expect(
      await screen.findByText(/Nenhum código pendente/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ver todos (1)" }));
    expect(screen.getByText("Entrega finalizada")).toBeInTheDocument();
  });

  it("mostra a falha de leitura", async () => {
    mock.lista = { data: [], error: new Error("sem acesso") };
    montar();
    expect(await screen.findByText(/sem acesso/)).toBeInTheDocument();
  });
});
