import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Etapa 106 do plano de UX: os casos do fluxo de dois passos no reset de senha
 * (etapa 104). A revisão mostra a etapa atual, o Cancelar sai sem gravar e o
 * Rejeitar registra o motivo informado.
 */

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  update: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true, session: { user: { id: "admin-1" } } }),
}));
vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: () =>
            Promise.resolve({
              data: [
                {
                  id: "req-1",
                  email: "operador@empresa.com",
                  user_id: "u-1",
                  status: "pending",
                  requested_at: "2026-12-01T10:00:00.000Z",
                  reviewed_at: null,
                  reviewed_by: null,
                  rejection_reason: null,
                  created_at: "2026-12-01T10:00:00.000Z",
                },
              ],
              error: null,
            }),
        }),
      }),
      update: (valores: unknown) => {
        mocks.update(valores);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
    functions: { invoke: mocks.invoke },
  },
}));

import AprovacaoResetSenha from "./AprovacaoResetSenha";

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AprovacaoResetSenha />
    </QueryClientProvider>,
  );
}

const motivo = () =>
  screen.getByPlaceholderText(
    "Descreva o motivo da rejeição...",
  ) as HTMLTextAreaElement;

// O botão da lista e o do diálogo têm o mesmo texto: o do diálogo é o que age.
const botaoDoDialogo = (nome: RegExp) =>
  within(screen.getByRole("dialog")).getByRole("button", { name: nome });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
});

describe("AprovacaoResetSenha — revisão em dois passos (etapa 104)", () => {
  it("mostra em que etapa a revisão está", async () => {
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Rejeitar/i }));

    expect(await screen.findByText("Rejeitar Reset de Senha")).toBeVisible();
    expect(screen.getByText(/Etapa 1 de 2/)).toBeVisible();
  });

  it("Rejeitar grava o motivo e fecha a revisão", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rejeitar/i }));
    await screen.findByText("Rejeitar Reset de Senha");
    fireEvent.change(motivo(), { target: { value: "Pedido do próprio usuário" } });

    fireEvent.click(botaoDoDialogo(/^Rejeitar$/i));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "rejected",
          rejection_reason: "Pedido do próprio usuário",
          reviewed_by: "admin-1",
        }),
      ),
    );
    await waitFor(() =>
      expect(screen.queryByText("Rejeitar Reset de Senha")).toBeNull(),
    );
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("Cancelar fecha sem gravar nada", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rejeitar/i }));
    await screen.findByText("Rejeitar Reset de Senha");

    fireEvent.click(botaoDoDialogo(/^Cancelar$/i));

    await waitFor(() =>
      expect(screen.queryByText("Rejeitar Reset de Senha")).toBeNull(),
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});
