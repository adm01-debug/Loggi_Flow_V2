import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const estado = { canGoBack: false, goBack: vi.fn() };

vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({
    canGoBack: estado.canGoBack,
    goBack: estado.goBack,
  }),
}));

import { PageBackButton } from "./PageBackButton";

function renderizar(props: { fallbackPath?: string; label?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={["/origem"]}>
      <Routes>
        <Route path="/origem" element={<PageBackButton {...props} />} />
        <Route path="/envios" element={<p>Envios</p>} />
        <Route path="/home" element={<p>Home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PageBackButton \u2014 etapas 026 e 037", () => {
  beforeEach(() => {
    estado.canGoBack = false;
    estado.goBack = vi.fn();
  });

  it("com hist\u00f3rico volta pela pilha do app, nunca pelo navegador", () => {
    estado.canGoBack = true;
    renderizar();
    const botao = screen.getByRole("button", { name: "Voltar" });
    expect(botao).toBeEnabled();
    fireEvent.click(botao);
    expect(estado.goBack).toHaveBeenCalledWith("pagina");
  });

  it("etapa 026: sem hist\u00f3rico usa o fallbackPath declarado pela tela", () => {
    renderizar({ fallbackPath: "/envios" });
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(estado.goBack).not.toHaveBeenCalled();
    expect(screen.getByText("Envios")).toBeInTheDocument();
  });

  it("etapa 037: sem hist\u00f3rico e sem fallback o bot\u00e3o existe e fica desabilitado", () => {
    renderizar();
    const botao = screen.getByRole("button", { name: "Voltar" });
    expect(botao).toBeDisabled();
    expect(botao.className).toContain("opacity-30");
  });

  it("diz o destino no aria-label quando a tela informa o r\u00f3tulo", () => {
    renderizar({ label: "Coletas" });
    expect(screen.getByRole("button", { name: "Voltar para Coletas" })).toBeInTheDocument();
    expect(screen.getByText("Coletas")).toBeInTheDocument();
  });
});
