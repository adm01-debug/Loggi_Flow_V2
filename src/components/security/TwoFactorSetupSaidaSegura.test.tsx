import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TwoFactorSetup } from "./TwoFactorSetup";

// Etapa 103 do plano de UX: a guarda de saída foi escrita no `MFAEnroll`, que nunca foi montado em
// tela nenhuma; a tela real (`Seguranca.tsx`) usa este componente. O teste prende o comportamento no
// componente que está em uso.

const enroll = vi.fn();
const unenroll = vi.fn();
const listFactors = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      mfa: {
        enroll: (...args: unknown[]) => enroll(...args),
        unenroll: (...args: unknown[]) => unenroll(...args),
        listFactors: (...args: unknown[]) => listFactors(...args),
        challengeAndVerify: vi.fn(),
      },
    },
  },
}));

const toast = vi.fn();
vi.mock("@/hooks/ui/use-toast", () => ({ useToast: () => ({ toast }) }));

const FATOR = "fator-1";

async function abrirAtivacao() {
  render(<TwoFactorSetup />);
  await waitFor(() => expect(listFactors).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: /Ativar 2FA/i }));
  await screen.findByText("Configurar 2FA");
}

describe("TwoFactorSetup - saida segura durante a ativacao (etapa 103)", () => {
  beforeEach(() => {
    enroll.mockReset();
    unenroll.mockReset();
    listFactors.mockReset();
    toast.mockReset();
    listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    enroll.mockResolvedValue({
      data: { id: FATOR, totp: { qr_code: "", secret: "ABC123" } },
      error: null,
    });
    unenroll.mockResolvedValue({ data: {}, error: null });
  });

  it("avisa antes de sair no meio e descarta o fator iniciado", async () => {
    await abrirAtivacao();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(
      await screen.findByText("O 2FA ainda não está ativo nesta conta"),
    ).toBeInTheDocument();
    expect(unenroll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sair mesmo assim" }));

    await waitFor(() =>
      expect(unenroll).toHaveBeenCalledWith({ factorId: FATOR }),
    );
  });

  it("volta para a ativacao quando o usuario escolhe terminar", async () => {
    await abrirAtivacao();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await screen.findByText("O 2FA ainda não está ativo nesta conta");
    fireEvent.click(screen.getByRole("button", { name: "Terminar de ativar" }));

    expect(
      screen.queryByText("O 2FA ainda não está ativo nesta conta"),
    ).not.toBeInTheDocument();
    expect(unenroll).not.toHaveBeenCalled();
    expect(await screen.findByText("Configurar 2FA")).toBeInTheDocument();
  });

  it("fecha direto quando a conta ja tem 2FA ativo", async () => {
    listFactors.mockResolvedValue({
      data: {
        totp: [{ id: FATOR, status: "verified", friendly_name: "Loggi Flow" }],
      },
      error: null,
    });
    render(<TwoFactorSetup />);
    await waitFor(() => expect(listFactors).toHaveBeenCalled());

    expect(
      screen.queryByText("O 2FA ainda não está ativo nesta conta"),
    ).not.toBeInTheDocument();
    expect(unenroll).not.toHaveBeenCalled();
  });
});
