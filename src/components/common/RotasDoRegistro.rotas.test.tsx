import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/rotasComElemento", () => {
  const TelaInicial = () => <p>tela-inicial</p>;
  const TelaAdmin = () => <p>tela-admin</p>;
  const TelaPublica = () => <p>tela-publica</p>;
  const NotFound = () => <p>tela-nao-encontrada</p>;
  return {
    telas: { TelaInicial, TelaAdmin, TelaPublica, NotFound },
    rotasComElemento: [
      { path: "/", tipo: "privada", alvo: "TelaInicial" },
      { path: "/admin/painel", tipo: "admin", alvo: "TelaAdmin" },
      { path: "/entrar", tipo: "publica", alvo: "TelaPublica" },
      { path: "/antigo", tipo: "redireciona", alvo: "/" },
    ],
  };
});

// O shell tem a propria montagem (ver RotasDoRegistro.layout.test.tsx); aqui o
// que interessa e o mapa de rotas, entao o layout entra como passagem.
vi.mock("@/components/layout/MainLayout", async () => {
  const { Outlet } = await import("react-router-dom");
  return { MainLayout: () => <Outlet /> };
});

vi.mock("@/components/auth/ProtectedRoute", () => ({
  ProtectedRoute: ({
    children,
    requiredRole,
  }: {
    children: React.ReactNode;
    requiredRole?: string;
  }) => <div data-role={requiredRole ?? "usuario"}>{children}</div>,
}));

import { RotasDoRegistro } from "@/components/common/RotasDoRegistro";

function montarEm(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <RotasDoRegistro />
    </MemoryRouter>,
  );
}

// Trava o bug que a primeira versao da etapa 002 tinha: `RotasDoRegistro` dentro
// de `<Routes>` lanca "is not a <Route> component" em runtime. Renderizar o
// componente direto e o mesmo que o `App.tsx` faz.
describe("RotasDoRegistro monta as rotas do registro (etapa 002)", () => {
  it("tela privada aparece sob o portao de acesso", async () => {
    montarEm("/");
    expect(await screen.findByText("tela-inicial")).toBeTruthy();
    expect(document.querySelector('[data-role="usuario"]')).toBeTruthy();
  });

  it("tela de admin exige papel de admin", async () => {
    montarEm("/admin/painel");
    expect(await screen.findByText("tela-admin")).toBeTruthy();
    expect(document.querySelector('[data-role="admin"]')).toBeTruthy();
  });

  it("tela publica monta sem portao", async () => {
    montarEm("/entrar");
    expect(await screen.findByText("tela-publica")).toBeTruthy();
    expect(document.querySelector("[data-role]")).toBeNull();
  });

  it("endereco descontinuado leva para o destino", async () => {
    montarEm("/antigo");
    expect(await screen.findByText("tela-inicial")).toBeTruthy();
  });

  it("endereco inexistente cai no 404", async () => {
    montarEm("/nao-existe");
    expect(await screen.findByText("tela-nao-encontrada")).toBeTruthy();
  });
});
