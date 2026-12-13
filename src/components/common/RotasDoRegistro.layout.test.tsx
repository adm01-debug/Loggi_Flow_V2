import { render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet } from "react-router-dom";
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
      { path: "*", tipo: "publica", alvo: "NotFound" },
    ],
  };
});

// O duble expoe o shell como um bloco identificavel com `<Outlet />`: e assim
// que a tela privada chega ao `MainLayout` depois das etapas 008-010.
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: () => (
    <div data-testid="shell">
      <Outlet />
    </div>
  ),
}));

vi.mock("@/components/auth/ProtectedRoute", () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

import { RotasDoRegistro } from "@/components/common/RotasDoRegistro";

function montarEm(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <RotasDoRegistro />
    </MemoryRouter>,
  );
}

// Um caso por tipo de rota: o shell so envolve privada e admin.
const CASOS = [
  { caminho: "/", tela: "tela-inicial", shell: 1, caso: "privada" },
  { caminho: "/admin/painel", tela: "tela-admin", shell: 1, caso: "admin" },
  { caminho: "/entrar", tela: "tela-publica", shell: 0, caso: "publica" },
  { caminho: "/antigo", tela: "tela-inicial", shell: 1, caso: "redireciona" },
  {
    caminho: "/nao-existe",
    tela: "tela-nao-encontrada",
    shell: 0,
    caso: "404",
  },
] as const;

describe("RotasDoRegistro: o shell e rota pai (etapas 008-010)", () => {
  it.each(CASOS)(
    "rota $caso em $caminho monta com $shell shell",
    async ({ caminho, tela, shell }) => {
      montarEm(caminho);
      expect(await screen.findByText(tela)).toBeTruthy();
      expect(screen.queryAllByTestId("shell")).toHaveLength(shell);
    },
  );
});
