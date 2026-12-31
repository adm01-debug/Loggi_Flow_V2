import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

// Regressão do E2E de jornadas: com o portão ainda avaliando, o
// `ProtectedRoute` devolvia spinner de tela cheia e a página esperada nunca
// aparecia (o `Auth` navega para "/" assim que a sessão AAL1 existe). Quem
// bloqueia a rota é o desafio do segundo fator, não a avaliação.
const mocks = vi.hoisted(() => ({
  gate: { decisao: "carregando", fatorId: null as string | null },
  auth: {
    user: { id: "u-1" } as { id: string } | null,
    isLoading: false,
    isAdmin: false,
    rolesPendentes: false,
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/hooks/auth/useMfaGate", () => ({
  useMfaGate: () => ({ ...mocks.gate, revalidar: vi.fn() }),
}));
vi.mock("@/components/security/MFAVerify", () => ({
  MFAVerify: () => <div>desafio de dois fatores</div>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: vi.fn() } },
}));

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

function Conteudo() {
  return <div>conteudo protegido</div>;
}

function renderizar() {
  // Etapa 019: o componente usa useNavigate para oferecer saida ao
  // sem-permissao, entao precisa de um Router mesmo nos casos que nao navegam.
  return render(
    <MemoryRouter>
      <ProtectedRoute>
        <Conteudo />
      </ProtectedRoute>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute com o portão de 2FA", () => {
  beforeEach(() => {
    mocks.auth.user = { id: "u-1" };
    mocks.auth.isLoading = false;
    mocks.auth.rolesPendentes = false;
    mocks.gate = { decisao: "carregando", fatorId: null };
  });

  it("renderiza a rota enquanto avalia, quando não há fator a verificar", () => {
    renderizar();
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("não segura a rota enquanto avalia, mesmo com fator verificado", () => {
    mocks.gate = { decisao: "carregando", fatorId: "f-1" };
    renderizar();
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("não nega o acesso de admin enquanto os papéis esperam o 2FA", () => {
    mocks.auth.rolesPendentes = true;
    render(
      <MemoryRouter>
        <ProtectedRoute requiredRole="admin">
          <Conteudo />
        </ProtectedRoute>
      </MemoryRouter>,
    );
    expect(
      screen.queryByText("Acesso restrito a administradores"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
  });

  it("pede o código quando a decisão é exigir_segundo_fator", () => {
    mocks.gate = { decisao: "exigir_segundo_fator", fatorId: "f-1" };
    renderizar();
    expect(screen.getByText("desafio de dois fatores")).toBeInTheDocument();
  });

  // Lição 9339: teste de tela com login que nao confere a rota mede a tela de
  // login e passa. Aqui o Router tem a rota "/auth" de verdade: se o guarda
  // parar de redirecionar (ou redirecionar para outro lugar), este teste falha.
  it("sem sessao sai da rota protegida e cai em /auth", () => {
    mocks.auth.user = null;
    function OndeEstou() {
      const { pathname } = useLocation();
      return <div>rota atual: {pathname}</div>;
    }
    render(
      <MemoryRouter initialEntries={["/entregas"]}>
        <Routes>
          <Route
            path="/entregas"
            element={
              <ProtectedRoute>
                <Conteudo />
              </ProtectedRoute>
            }
          />
          <Route path="/auth" element={<OndeEstou />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
    expect(screen.getByText("rota atual: /auth")).toBeInTheDocument();
  });
});
