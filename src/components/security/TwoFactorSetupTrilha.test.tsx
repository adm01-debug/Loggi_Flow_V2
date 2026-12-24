import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TwoFactorSetup } from "./TwoFactorSetup";

// O registro de 2FA ativado/desativado so existia no `MFAEnroll`, que nunca foi montado: a tela real
// nao deixava rastro em `security_events`. Este teste prende o registro no componente em uso.

const enroll = vi.fn();
const unenroll = vi.fn();
const listFactors = vi.fn();
const challengeAndVerify = vi.fn();
const registrar = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      mfa: {
        enroll: (...args: unknown[]) => enroll(...args),
        unenroll: (...args: unknown[]) => unenroll(...args),
        listFactors: (...args: unknown[]) => listFactors(...args),
        challengeAndVerify: (...args: unknown[]) => challengeAndVerify(...args),
      },
    },
  },
}));

vi.mock("@/lib/registrarEventoSeguranca", () => ({
  registrarEventoSeguranca: (...args: unknown[]) => registrar(...args),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/security/ConfigurarMfaDialog", () => ({
  ConfigurarMfaDialog: ({
    open,
    onCodigo,
    onVerificar,
    codigo,
  }: {
    open: boolean;
    onCodigo: (v: string) => void;
    onVerificar: () => void;
    codigo: string;
  }) =>
    open ? (
      <div>
        <button type="button" onClick={() => onCodigo("123456")}>
          digitar
        </button>
        <button
          type="button"
          disabled={codigo.length !== 6}
          onClick={onVerificar}
        >
          verificar
        </button>
      </div>
    ) : null,
}));

describe("TwoFactorSetup - trilha de seguranca", () => {
  beforeEach(() => {
    for (const f of [
      enroll,
      unenroll,
      listFactors,
      challengeAndVerify,
      registrar,
    ])
      f.mockReset();
    enroll.mockResolvedValue({
      data: { id: "fator-1", totp: { qr_code: "", secret: "ABC123" } },
      error: null,
    });
    challengeAndVerify.mockResolvedValue({ data: {}, error: null });
    unenroll.mockResolvedValue({ data: {}, error: null });
    registrar.mockResolvedValue({ ok: true, via: "edge" });
  });

  it("registra mfa_enabled quando o 2FA e ativado", async () => {
    listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    render(<TwoFactorSetup />);
    await waitFor(() => expect(listFactors).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /Ativar 2FA/i }));
    fireEvent.click(await screen.findByRole("button", { name: "digitar" }));
    fireEvent.click(screen.getByRole("button", { name: "verificar" }));

    await waitFor(() =>
      expect(registrar).toHaveBeenCalledWith(
        expect.objectContaining({ event_type: "mfa_enabled" }),
      ),
    );
  });

  it("nao registra nada quando o codigo e recusado", async () => {
    listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    challengeAndVerify.mockResolvedValue({
      data: null,
      error: new Error("Código inválido"),
    });
    render(<TwoFactorSetup />);
    await waitFor(() => expect(listFactors).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /Ativar 2FA/i }));
    fireEvent.click(await screen.findByRole("button", { name: "digitar" }));
    fireEvent.click(screen.getByRole("button", { name: "verificar" }));

    await waitFor(() => expect(challengeAndVerify).toHaveBeenCalled());
    expect(registrar).not.toHaveBeenCalled();
  });

  it("registra mfa_disabled quando o 2FA e desativado", async () => {
    listFactors.mockResolvedValue({
      data: { totp: [{ id: "fator-1", status: "verified" }] },
      error: null,
    });
    render(<TwoFactorSetup />);
    fireEvent.click(await screen.findByRole("button", { name: "Desativar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Desativar 2FA" }),
    );

    await waitFor(() =>
      expect(registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "mfa_disabled",
          severity: "warning",
        }),
      ),
    );
  });
});
