// As senhas abaixo sao valores de teste da troca de senha, nao credencial.
/* eslint-disable sonarjs/no-hardcoded-passwords */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// Ficha 04-03 da auditoria exaustiva: o campo Telefone era editavel e o
// clique em Salvar so gravava full_name em `profiles` — telefone nao tem
// coluna nessa tabela (so full_name, avatar_url, cargo), e o codigo nunca
// chamava auth.updateUser para gravar em user_metadata, de onde o campo e
// lido. O usuario digitava e a troca de tela apagava o dado.

const { updateUserMock, profilesUpdateMock, signInMock } = vi.hoisted(() => ({
  updateUserMock: vi.fn().mockResolvedValue({ data: {}, error: null }),
  profilesUpdateMock: vi.fn().mockResolvedValue({ error: null }),
  signInMock: vi.fn().mockResolvedValue({ data: {}, error: null }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (payload: Record<string, unknown>) => {
        profilesUpdateMock(payload);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
    auth: { updateUser: updateUserMock, signInWithPassword: signInMock },
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    user: {
      id: "u-1",
      email: "titular@exemplo.com",
      user_metadata: { full_name: "Titular Teste", phone: "" },
    },
    profile: { full_name: "Titular Teste" },
    refreshProfile: vi.fn(),
  }),
}));

vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: null, achievements: [] }),
}));

vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({ uploadImage: vi.fn(), uploading: false }),
}));

vi.mock("@/hooks/common/useConfirmExit", () => ({
  useConfirmExit: () => undefined,
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/security/TwoFactorSetup", () => ({
  TwoFactorSetup: () => null,
}));

import Profile from "./Profile";

function renderPagina() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <Profile />
    </QueryClientProvider>,
  );
}

describe("Profile — telefone persiste ao salvar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("grava o telefone em user_metadata via auth.updateUser", async () => {
    renderPagina();

    // Label/Input sem htmlFor/id (fora do escopo desta ficha): localiza pelo
    // placeholder, único entre os dois campos de texto da aba Informações.
    const campoTelefone = screen.getByPlaceholderText(/99999-9999/);
    fireEvent.change(campoTelefone, {
      target: { value: "(11) 99999-0000" },
    });

    const botaoSalvar = screen.getByRole("button", { name: /salvar/i });
    expect(botaoSalvar).not.toBeDisabled();
    fireEvent.click(botaoSalvar);

    await waitFor(() => {
      expect(updateUserMock).toHaveBeenCalledWith({
        data: { phone: "(11) 99999-0000" },
      });
    });
  });

  it("não chama auth.updateUser quando só o nome muda (telefone intocado)", async () => {
    renderPagina();

    // Mesmo motivo do teste acima: Nome Completo é o primeiro textbox da aba.
    const campoNome = screen.getAllByRole("textbox")[0];
    fireEvent.change(campoNome, { target: { value: "Novo Nome" } });

    const botaoSalvar = screen.getByRole("button", { name: /salvar/i });
    fireEvent.click(botaoSalvar);

    await waitFor(() => {
      expect(profilesUpdateMock).toHaveBeenCalledWith({
        full_name: "Novo Nome",
      });
    });
    expect(updateUserMock).not.toHaveBeenCalled();
  });
});

describe("Profile — troca de senha pede a senha atual", () => {
  // Antes o botao Alterar trocava a senha so com a nova: quem chegasse numa
  // sessao aberta trancava o dono para fora.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function abrirAbaSeguranca() {
    renderPagina();
    // Radix Tabs troca de aba no mousedown, nao no click.
    fireEvent.mouseDown(screen.getByRole("tab", { name: /segurança/i }));
    return screen.findByPlaceholderText(/senha atual/i);
  }

  it("nao troca a senha com a senha atual errada", async () => {
    signInMock.mockResolvedValueOnce({
      data: {},
      error: new Error("Invalid login credentials"),
    });
    const campoSenhaAtual = await abrirAbaSeguranca();

    fireEvent.change(campoSenhaAtual, { target: { value: "errada" } });
    fireEvent.change(screen.getByPlaceholderText(/nova senha/i), {
      target: { value: "senha-nova-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^alterar$/i }));

    await waitFor(() =>
      expect(signInMock).toHaveBeenCalledWith({
        email: "titular@exemplo.com",
        password: "errada",
      }),
    );
    expect(updateUserMock).not.toHaveBeenCalled();
  });

  it("troca a senha depois de conferir a senha atual", async () => {
    const campoSenhaAtual = await abrirAbaSeguranca();

    fireEvent.change(campoSenhaAtual, { target: { value: "atual-123" } });
    fireEvent.change(screen.getByPlaceholderText(/nova senha/i), {
      target: { value: "senha-nova-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^alterar$/i }));

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith({
        password: "senha-nova-123",
      }),
    );
    expect(signInMock).toHaveBeenCalledWith({
      email: "titular@exemplo.com",
      password: "atual-123",
    });
  });

  it("mantem o Alterar desabilitado sem a senha atual", async () => {
    const campoSenhaAtual = await abrirAbaSeguranca();

    fireEvent.change(screen.getByPlaceholderText(/nova senha/i), {
      target: { value: "senha-nova-123" },
    });
    expect(screen.getByRole("button", { name: /^alterar$/i })).toBeDisabled();

    fireEvent.change(campoSenhaAtual, { target: { value: "atual-123" } });
    expect(
      screen.getByRole("button", { name: /^alterar$/i }),
    ).not.toBeDisabled();
  });
});
