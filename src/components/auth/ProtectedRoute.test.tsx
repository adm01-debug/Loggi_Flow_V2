import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Regressão do E2E de jornadas: com o portão ainda avaliando, o
// `ProtectedRoute` devolvia spinner de tela cheia e a página esperada nunca
// aparecia (o `Auth` só troca de rota ao subir para AAL2). Sem fator já
// verificado não há código a digitar, então a rota precisa renderizar.
const mocks = vi.hoisted(() => ({
  gate: { decisao: "carregando", fatorId: null as string | null },
  auth: { user: { id: "u-1" }, isLoading: false, isAdmin: false },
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
  return render(
    <ProtectedRoute>
      <Conteudo />
    </ProtectedRoute>,
  );
}

describe("ProtectedRoute com o portão de 2FA", () => {
  beforeEach(() => {
    mocks.auth.user = { id: "u-1" };
    mocks.auth.isLoading = false;
    mocks.gate = { decisao: "carregando", fatorId: null };
  });

  it("renderiza a rota enquanto avalia, quando não há fator a verificar", () => {
    renderizar();
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("segura a rota enquanto avalia quando há fator já verificado", () => {
    mocks.gate = { decisao: "carregando", fatorId: "f-1" };
    renderizar();
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
  });

  it("pede o código quando a decisão é exigir_segundo_fator", () => {
    mocks.gate = { decisao: "exigir_segundo_fator", fatorId: "f-1" };
    renderizar();
    expect(screen.getByText("desafio de dois fatores")).toBeInTheDocument();
  });
});
