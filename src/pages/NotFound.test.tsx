import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// O historico de navegacao depende de auth e do NavigationProvider do App; aqui
// so interessa a busca de destino da tela.
vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({ goBack: vi.fn(), canGoBack: false }),
}));

import NotFound from "./NotFound";

function renderizar() {
  return render(
    <MemoryRouter initialEntries={["/endereco-que-nao-existe"]}>
      <Routes>
        <Route path="/endereco-que-nao-existe" element={<NotFound />} />
        <Route path="/clientes" element={<p>Lista de clientes</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("NotFound", () => {
  it("mostra as telas mais usadas quando ninguem buscou nada", () => {
    renderizar();
    expect(screen.getByText("Telas mais usadas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Envios" })).toBeInTheDocument();
  });

  it("filtra pelo nome ou apelido da tela", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("Buscar uma tela"), {
      target: { value: "rastreio" },
    });
    expect(
      screen.getByRole("button", { name: "Central de Rastreamento" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clientes" })).toBeNull();
  });

  it("leva para a tela escolhida", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("Buscar uma tela"), {
      target: { value: "clientes" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Clientes" }));
    expect(screen.getByText("Lista de clientes")).toBeInTheDocument();
  });

  it("termo sem correspondencia explica o que fazer", () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("Buscar uma tela"), {
      target: { value: "xpto" },
    });
    expect(screen.getByText(/Nada encontrado para/)).toBeInTheDocument();
  });
});
