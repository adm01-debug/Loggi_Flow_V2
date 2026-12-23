import { render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

// Etapa 138: falha de render de uma tela nao pode derrubar o shell nem a
// navegacao. O `useRoutes` sem data router nao renderiza `errorElement`, entao
// cada rota e embrulhada no `ErrorBoundary` com reset por `pathname`.

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: rpcMock },
}));

vi.mock("@sentry/react", () => ({
  captureException: vi.fn(),
}));

vi.mock("@/lib/rotasComElemento", () => {
  const TelaQuebrada = () => {
    throw new Error("render explodiu");
  };
  const TelaBoa = () => <p>tela-boa</p>;
  const NotFound = () => <p>nao-encontrada</p>;
  return {
    telas: { TelaQuebrada, TelaBoa, NotFound },
    rotasComElemento: [
      { path: "/quebrada", tipo: "privada", alvo: "TelaQuebrada" },
      { path: "/boa", tipo: "privada", alvo: "TelaBoa" },
    ],
  };
});

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: () => (
    <div data-testid="shell">
      <Outlet />
    </div>
  ),
}));

vi.mock("@/components/auth/ProtectedRoute", () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { RotasDoRegistro } from "@/components/common/RotasDoRegistro";

function montarEm(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <RotasDoRegistro />
    </MemoryRouter>,
  );
}

describe("RotasDoRegistro: ErrorBoundary por rota (etapa 138)", () => {
  it("tela quebrada mostra o fallback e mantem o shell montado", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    rpcMock.mockResolvedValue({ error: null });
    montarEm("/quebrada");
    expect(await screen.findByText("Recuperação de Falha Crítica")).toBeTruthy();
    expect(screen.getByTestId("shell")).toBeTruthy();
    consoleError.mockRestore();
  });

  it("rota saudavel renderiza a tela dentro do shell", async () => {
    montarEm("/boa");
    expect(await screen.findByText("tela-boa")).toBeTruthy();
    expect(screen.queryByText("Recuperação de Falha Crítica")).toBeNull();
  });
});
