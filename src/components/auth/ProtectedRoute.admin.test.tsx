import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Etapa 019 do plano de UX: antes, quem nao era admin e abria uma rota de
// Admin era jogado em "/" sem explicacao. O teste prova que a tela explica o
// motivo e oferece os dois caminhos.
const mocks = vi.hoisted(() => ({
  auth: { user: { id: "u-1" }, isLoading: false, isAdmin: false },
}));

vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/hooks/auth/useMfaGate", () => ({
  useMfaGate: () => ({
    decisao: "liberado",
    fatorId: null,
    revalidar: vi.fn(),
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: vi.fn() } },
}));

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

function renderizar() {
  return render(
    <MemoryRouter initialEntries={["/admin-x"]}>
      <Routes>
        <Route path="/" element={<div>tela inicial</div>} />
        <Route
          path="/admin-x"
          element={
            <ProtectedRoute requiredRole="admin">
              <div>painel administrativo</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute sem permissao de admin (etapa 019)", () => {
  it("explica o motivo em vez de redirecionar em silencio", () => {
    renderizar();
    expect(
      screen.getByText("Acesso restrito a administradores"),
    ).toBeInTheDocument();
    expect(screen.queryByText("painel administrativo")).not.toBeInTheDocument();
    expect(screen.queryByText("tela inicial")).not.toBeInTheDocument();
  });

  it("oferece o caminho de volta ao inicio", () => {
    renderizar();
    fireEvent.click(
      screen.getByRole("button", { name: /ir para o in[ií]cio/i }),
    );
    expect(screen.getByText("tela inicial")).toBeInTheDocument();
  });

  it("libera a rota para quem e admin", () => {
    mocks.auth.isAdmin = true;
    renderizar();
    expect(screen.getByText("painel administrativo")).toBeInTheDocument();
    mocks.auth.isAdmin = false;
  });
});
