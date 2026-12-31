import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

const { rpcChaves, rpcGravar, toastSuccess, toastError, estado } = vi.hoisted(
  () => ({
    rpcChaves: vi.fn(),
    rpcGravar: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    estado: { admin: true },
  }),
);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (nome: string, args: unknown) =>
      nome === "transportadora_credenciais_chaves"
        ? rpcChaves(args)
        : rpcGravar(args),
  },
}));

// E107: a ficha pede dev E admin; o componente le `podeGerenciarCredenciais`.
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    isAdmin: estado.admin,
    podeGerenciarCredenciais: estado.admin,
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

import { CredenciaisTransportadora } from "./CredenciaisTransportadora";

function renderizar(codigoIntegracao?: string) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <CredenciaisTransportadora
        transportadoraId="t-1"
        transportadoraNome="Rodo Teste"
        codigoIntegracao={codigoIntegracao}
      />
    </QueryClientProvider>,
  );
}

describe("CredenciaisTransportadora", () => {
  beforeEach(() => {
    estado.admin = true;
    rpcChaves.mockReset();
    rpcGravar.mockReset();
    toastSuccess.mockReset();
    toastError.mockReset();
    rpcChaves.mockResolvedValue({ data: ["usuario", "senha"], error: null });
    rpcGravar.mockResolvedValue({ data: true, error: null });
  });

  it("pede apenas a lista de chaves — nunca o valor — ao servidor", async () => {
    renderizar();

    await waitFor(() => expect(screen.getByText("usuario")).toBeInTheDocument());
    expect(screen.getByText("senha")).toBeInTheDocument();
    expect(rpcChaves).toHaveBeenCalledWith({ p_transportadora_id: "t-1" });

    // Nenhum input pode vir preenchido: o valor cifrado não volta para a tela.
    for (const campo of document.querySelectorAll('input[type="password"]')) {
      expect((campo as HTMLInputElement).value).toBe("");
    }
  });

  it("grava a chave pelo servidor e limpa o campo depois", async () => {
    renderizar();
    await waitFor(() => expect(screen.getByText("senha")).toBeInTheDocument());

    const campos = document.querySelectorAll('input[type="password"]');
    fireEvent.change(campos[0], { target: { value: "segredo-novo" } });

    const botoes = screen.getAllByRole("button", { name: /salvar/i });
    fireEvent.click(botoes[0]);

    await waitFor(() =>
      expect(rpcGravar).toHaveBeenCalledWith({
        p_transportadora_id: "t-1",
        p_chave: "usuario",
        p_valor: "segredo-novo",
      }),
    );
    expect(toastSuccess).toHaveBeenCalled();
  });

  it("usuário sem papel de admin não vê nem consulta credencial", async () => {
    estado.admin = false;
    renderizar();

    expect(
      screen.getByText(/Somente administradores veem e alteram/i),
    ).toBeInTheDocument();
    expect(rpcChaves).not.toHaveBeenCalled();
  });

  it("com integração conhecida, grava com o nome que o servidor lê", async () => {
    rpcChaves.mockResolvedValue({
      data: ["RODONAVES_USERNAME", "senha"],
      error: null,
    });
    renderizar("rodonaves");

    const senha = await screen.findByLabelText(/^Senha/);
    expect(screen.getByText("não cadastrada")).toBeInTheDocument();
    // "senha" foi gravada com um nome que ninguém lê: a tela avisa.
    expect(screen.getByText("sem uso")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nova chave")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remover credencial Senha" }),
    ).toBeDisabled();

    fireEvent.change(senha, { target: { value: "segredo-novo" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar credencial Senha" }),
    );
    await waitFor(() =>
      expect(rpcGravar).toHaveBeenCalledWith({
        p_transportadora_id: "t-1",
        p_chave: "RODONAVES_PASSWORD",
        p_valor: "segredo-novo",
      }),
    );
  });
});
