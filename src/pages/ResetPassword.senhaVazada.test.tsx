import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// A recusa de senha vazada vivia no cadastro aberto, fechado na E123. O convite
// de usuário termina nesta tela, então a checagem precisa estar aqui.
const mocks = vi.hoisted(() => ({
  vazada: false,
  updateUser: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "u1" } } } }),
      updateUser: mocks.updateUser,
    },
  },
}));
vi.mock("@/hooks/auth/usePasswordBreachCheck", () => ({
  usePasswordBreachCheck: () => ({
    isPwned: mocks.vazada,
    pwnedCount: mocks.vazada ? 10 : 0,
    isCheckingPwned: false,
    checagemFalhou: false,
  }),
}));

import ResetPassword from "./ResetPassword";

async function enviar() {
  render(
    <MemoryRouter>
      <ResetPassword />
    </MemoryRouter>,
  );
  const senha = await screen.findByLabelText("Nova Senha");
  fireEvent.change(senha, { target: { value: "abcdefgh!" } });
  fireEvent.change(screen.getByLabelText("Confirmar Senha"), {
    target: { value: "abcdefgh!" },
  });
  fireEvent.click(screen.getByRole("button", { name: /redefinir senha/i }));
}

describe("ResetPassword: senha vazada", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateUser.mockResolvedValue({ error: null });
  });

  it("recusa a senha que apareceu em vazamento", async () => {
    mocks.vazada = true;
    await enviar();
    expect(await screen.findByText(/apareceu em vazamentos/i)).toBeInTheDocument();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("aceita a senha que não vazou", async () => {
    mocks.vazada = false;
    await enviar();
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledTimes(1));
  });
});
