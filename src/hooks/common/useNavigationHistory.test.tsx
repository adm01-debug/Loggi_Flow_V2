import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { NavigationProvider, useNavigationHistory, getFallbackPath } from "./useNavigationHistory";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) })) },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: null }) }));

function Probe() {
  const { currentLabel, canGoBack, goBack, direction, canGoForward, goForward } =
    useNavigationHistory();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="label">{currentLabel}</span>
      <span data-testid="can-back">{String(canGoBack)}</span>
      <span data-testid="dir">{direction}</span>
      <span data-testid="can-forward">{String(canGoForward)}</span>
      <button onClick={() => navigate("/envios")}>ir-envios</button>
      <button onClick={() => navigate("/coletas")}>ir-coletas</button>
      <button onClick={() => goBack()}>voltar</button>
      <button onClick={goForward}>avancar</button>
    </div>
  );
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <NavigationProvider>
        <Routes>
          <Route path="*" element={<Probe />} />
        </Routes>
      </NavigationProvider>
    </MemoryRouter>,
  );
}

describe("NavigationProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("resolve o rotulo pelo registro de rotas", () => {
    renderAt("/envios");
    expect(screen.getByTestId("label")).toHaveTextContent("Envios");
  });

  it("na raiz nao oferece voltar", () => {
    renderAt("/");
    expect(screen.getByTestId("can-back")).toHaveTextContent("false");
  });

  it("fora da raiz oferece voltar mesmo sem pilha (deep link)", () => {
    renderAt("/envios");
    expect(screen.getByTestId("can-back")).toHaveTextContent("true");
  });

  it("a direcao e forward ao avancar", async () => {
    renderAt("/");
    await act(async () => {
      fireEvent.click(screen.getByText("ir-envios"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("dir")).toHaveTextContent("forward"),
    );
    await act(async () => {
      fireEvent.click(screen.getByText("ir-coletas"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("label")).toHaveTextContent("Coletas"),
    );
  });

  it("voltar de deep link sem pilha sobe para o pai da rota", async () => {
    renderAt("/envios/abc");
    fireEvent.click(screen.getByText("voltar"));
    await waitFor(() => expect(screen.getByTestId("label")).toHaveTextContent("Envios"));
  });

  it("consome a mesma pilha em duas superficies montadas juntas", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <NavigationProvider>
          <Routes>
            <Route path="*" element={<><Probe /><Probe /></>} />
          </Routes>
        </NavigationProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getAllByText("ir-envios")[0]);
    // as duas superficies leem o mesmo contexto: ambas enxergam a mesma rota
    expect(screen.getAllByTestId("label")[0]).toHaveTextContent("Envios");
    expect(screen.getAllByTestId("label")[1]).toHaveTextContent("Envios");
    expect(screen.getAllByTestId("can-back")[1]).toHaveTextContent("true");
  });
});

describe("avançar (etapa 134)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("começa sem destino de avanço", () => {
    renderAt("/envios");
    expect(screen.getByTestId("can-forward")).toHaveTextContent("false");
  });

  it("depois de voltar, avança para a página que foi deixada", async () => {
    renderAt("/envios");
    await act(async () => {
      fireEvent.click(screen.getByText("ir-coletas"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("label")).toHaveTextContent("Coletas"),
    );
    await act(async () => {
      fireEvent.click(screen.getByText("voltar"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("label")).toHaveTextContent("Envios"),
    );
    expect(screen.getByTestId("can-forward")).toHaveTextContent("true");

    await act(async () => {
      fireEvent.click(screen.getByText("avancar"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("label")).toHaveTextContent("Coletas"),
    );
    expect(screen.getByTestId("can-forward")).toHaveTextContent("false");
  });

  it("navegar por um link novo descarta o ramo que ficou para trás", async () => {
    renderAt("/envios");
    await act(async () => {
      fireEvent.click(screen.getByText("ir-coletas"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("label")).toHaveTextContent("Coletas"),
    );
    await act(async () => {
      fireEvent.click(screen.getByText("voltar"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("can-forward")).toHaveTextContent("true"),
    );
    await act(async () => {
      fireEvent.click(screen.getByText("ir-coletas"));
    });
    await waitFor(() =>
      expect(screen.getByTestId("can-forward")).toHaveTextContent("false"),
    );
  });
});

describe("getFallbackPath", () => {
  it("sobe um nivel por vez", () => {
    expect(getFallbackPath("/a/b/c")).toBe("/a/b");
    expect(getFallbackPath("/a/b")).toBe("/a");
    expect(getFallbackPath("/a")).toBe("/");
    expect(getFallbackPath("/")).toBe("/");
  });
});