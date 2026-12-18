import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { ETAPAS_MFA } from "./etapasMfa";
import { ConfigurarMfaDialog } from "./ConfigurarMfaDialog";

/**
 * Etapas 086/087 do plano de UX. Elas foram marcadas como fechadas para o MFA
 * com base no `MFAEnroll.tsx`, que nunca foi montado em tela nenhuma — o fluxo
 * que o usuário usa (`TwoFactorSetup` + `ConfigurarMfaDialog`) não desenhava
 * etapa alguma. Estes testes provam que agora desenha.
 */

vi.mock("@/components/ui/input-otp", () => ({
  InputOTP: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  InputOTPGroup: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  InputOTPSlot: () => <span />,
}));

describe("ETAPAS_MFA", () => {
  it("são duas etapas, na ordem em que o usuário as vê", () => {
    expect(ETAPAS_MFA.map((etapa) => etapa.id)).toEqual([
      "preparar",
      "confirmar",
    ]);
  });

  it("cada etapa tem título e descrição, que é o que o progresso mostra", () => {
    for (const etapa of ETAPAS_MFA) {
      expect(etapa.title.length).toBeGreaterThan(0);
      expect(etapa.description?.length ?? 0).toBeGreaterThan(0);
    }
  });
});

describe("ConfigurarMfaDialog", () => {
  const props = {
    open: true,
    qrCode: null,
    secret: null,
    copied: false,
    codigo: "",
    onCodigo: vi.fn(),
    onCopiarSegredo: vi.fn(),
    onCancelar: vi.fn(),
    onVerificar: vi.fn(),
    verificando: false,
  };

  it("mostra que está na etapa 2 de 2", () => {
    render(<ConfigurarMfaDialog {...props} />);
    // O resumo que o `StepProgress` desenha é "Etapa X de Y · <título>".
    expect(
      screen.getByText("Etapa 2 de 2 · Confirmar o codigo"),
    ).toBeInTheDocument();
  });

  it("não desenha o progresso quando o diálogo está fechado", () => {
    render(<ConfigurarMfaDialog {...props} open={false} />);
    expect(screen.queryByText(/Etapa 2 de 2/)).not.toBeInTheDocument();
  });
});
