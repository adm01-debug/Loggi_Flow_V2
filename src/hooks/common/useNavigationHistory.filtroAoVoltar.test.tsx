import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { NavigationProvider, useNavigationHistory } from "./useNavigationHistory";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) })) },
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => ({ user: null }) }));

function Probe() {
  const { goBack, goForward } = useNavigationHistory();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <div>
      <span data-testid="url">{location.pathname + location.search}</span>
      <button onClick={() => navigate("/entregas/abc")}>ir-detalhe</button>
      <button onClick={() => navigate("/envios?q=alfa&pagina=2")}>ir-listagem-filtrada</button>
      <button onClick={() => navigate("/envios?q=beta")}>ir-filtro-beta</button>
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

const url = () => screen.getByTestId("url");

async function clicar(texto: string) {
  await act(async () => {
    fireEvent.click(screen.getByText(texto));
  });
}

describe("NavigationProvider - filtro sobrevive ao Voltar (etapa 033)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("volta da tela de detalhe para a listagem com o mesmo filtro e pagina", async () => {
    renderAt("/envios?q=alfa&pagina=2");
    await clicar("ir-detalhe");
    await waitFor(() => expect(url()).toHaveTextContent("/entregas/abc"));
    await clicar("voltar");
    await waitFor(() =>
      expect(url()).toHaveTextContent("/envios?q=alfa&pagina=2"),
    );
  });

  it("avanca para a url com filtro que o Voltar deixou para tras", async () => {
    renderAt("/entregas/abc");
    await clicar("ir-listagem-filtrada");
    await waitFor(() =>
      expect(url()).toHaveTextContent("/envios?q=alfa&pagina=2"),
    );
    await clicar("voltar");
    await waitFor(() => expect(url()).toHaveTextContent("/entregas/abc"));
    await clicar("avancar");
    await waitFor(() =>
      expect(url()).toHaveTextContent("/envios?q=alfa&pagina=2"),
    );
  });

  it("trocar so o filtro nao vira entrada da pilha de telas", async () => {
    renderAt("/envios?q=alfa");
    await clicar("ir-filtro-beta");
    await waitFor(() => expect(url()).toHaveTextContent("/envios?q=beta"));
    await clicar("voltar");
    await waitFor(() => expect(url()).toHaveTextContent(/^\/$/));
  });
});
