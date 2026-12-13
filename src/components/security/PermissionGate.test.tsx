import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PermissionGate } from "./PermissionGate";

const estado = {
  permissoes: [] as string[],
  isLoading: false,
  isAdmin: false,
  user: { id: "u1" } as { id: string } | null,
};

vi.mock("@/hooks/auth/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (c: string) => estado.permissoes.includes(c),
    hasAnyPermission: (cs: string[]) =>
      cs.some((c) => estado.permissoes.includes(c)),
    hasAllPermissions: (cs: string[]) =>
      cs.every((c) => estado.permissoes.includes(c)),
    isLoading: estado.isLoading,
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: estado.isAdmin, user: estado.user }),
}));

describe("PermissionGate", () => {
  beforeEach(() => {
    estado.permissoes = [];
    estado.isLoading = false;
    estado.isAdmin = false;
    estado.user = { id: "u1" };
  });

  it("mostra o conteudo para quem tem settings.edit (hoje, so o admin)", () => {
    estado.permissoes = ["settings.edit", "settings.view"];
    render(
      <PermissionGate permission="settings.edit">
        <p>flags</p>
      </PermissionGate>,
    );
    expect(screen.getByText("flags")).toBeInTheDocument();
  });

  it("esconde o conteudo de quem so tem as permissoes de leitura do papel user", () => {
    estado.permissoes = ["dashboard.view", "entregas.view"];
    const { container } = render(
      <PermissionGate permission="settings.edit">
        <p>flags</p>
      </PermissionGate>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("nao pisca o conteudo enquanto a lista de permissoes carrega", () => {
    estado.isLoading = true;
    estado.permissoes = ["settings.edit"];
    const { container } = render(
      <PermissionGate permission="settings.edit">
        <p>flags</p>
      </PermissionGate>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("esconde o conteudo de quem nao esta autenticado", () => {
    estado.user = null;
    estado.permissoes = ["settings.edit"];
    const { container } = render(
      <PermissionGate permission="settings.edit">
        <p>flags</p>
      </PermissionGate>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra o aviso de acesso restrito quando showAccessDenied e pedido", () => {
    render(
      <PermissionGate permission="settings.edit" showAccessDenied>
        <p>flags</p>
      </PermissionGate>,
    );
    expect(screen.getByText("Acesso Restrito")).toBeInTheDocument();
    expect(screen.queryByText("flags")).not.toBeInTheDocument();
  });
});
