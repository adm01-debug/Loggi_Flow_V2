import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { chaveDoRascunho, gravarRascunho } from "@/lib/rascunhoFluxo";
import type { Coleta } from "./types";

/**
 * Etapa 106 do plano de UX: os quatro casos de um fluxo com rascunho.
 *
 * Avançar (criar coleta) e sair com confirmação já estão em `PickupDialog.test`
 * e `PickupDialog.cobertura.test`; aqui ficam os dois que faltavam — voltar sem
 * perder o que foi digitado e retomar o rascunho por escolha do usuário
 * (etapas 091 e 093) — mais a garantia de que a coleta em edição não recebe
 * dado de uma coleta nova.
 */

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  resultadoUpdate: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number;
  },
  toast: vi.fn(),
  onStatusChange: vi.fn(),
}));

// Etapa 091: duplo de auth (o rascunho da coleta lê o usuário logado).
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-teste" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: mocks.insert,
      update: (...args: unknown[]) => {
        mocks.update(...args);
        const consulta = {
          eq: () => consulta,
          then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
            Promise.resolve(mocks.resultadoUpdate).then(ok, ko),
        };
        return consulta;
      },
      select: () => ({
        is: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
      }),
    }),
  },
}));
vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: mocks.onStatusChange }),
}));

import { PickupDialog } from "./PickupDialog";

function render(ui: ReactElement) {
  return rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);
}

const props = () => ({
  open: true,
  onOpenChange: vi.fn(),
  onSuccess: vi.fn(),
});

const coleta: Coleta = {
  id: "col-1",
  numero_coleta: "COL-2026-0007",
  fornecedor_id: "f1",
  endereco_coleta: "Rua Velha, 1",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "t1",
  data_prevista_coleta: "2026-12-10T12:00:00.000Z",
  data_efetiva_coleta: null,
  qtd_volumes: 2,
  peso_estimado_kg: 5,
  codigo_rastreamento: null,
  status: "solicitada",
  observacoes: "obs",
  is_reverse: false,
  is_urgent: false,
  custo_estimado: 10,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 4,
};

const RASCUNHO = {
  fornecedor_id: "",
  endereco_coleta: "Rua do Rascunho, 44",
  tipo_coleta: "transportadora",
  transportadora_id: "",
  data_prevista_coleta: "",
  qtd_volumes: 0,
  peso_estimado_kg: 0,
  status: "aguardando_liberacao",
  observacoes: "",
  isReverse: false,
  isUrgent: false,
};

const endereco = () =>
  screen.getByLabelText("Endereço de Origem") as HTMLInputElement;

const gravarColeta = () =>
  gravarRascunho("coleta-nova", "u-teste", { ...RASCUNHO });

const avisoDeRetomada = () =>
  screen.queryByText(/Rascunho de coleta salvo em/i);

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.resultadoUpdate = { error: null, count: 1 };
  mocks.onStatusChange.mockResolvedValue(undefined);
});

describe("PickupDialog — rascunho da coleta", () => {
  it("não restaura sozinho: mostra o aviso e espera a escolha", async () => {
    gravarColeta();
    render(<PickupDialog {...props()} />);

    expect(
      await screen.findByText(/Rascunho de coleta salvo em/i),
    ).toBeVisible();
    expect(endereco().value).toBe("");
  });

  it("Continuar de onde parei devolve o que estava digitado", async () => {
    gravarColeta();
    render(<PickupDialog {...props()} />);
    await screen.findByText(/Rascunho de coleta salvo em/i);

    fireEvent.click(
      screen.getByRole("button", { name: "Continuar de onde parei" }),
    );

    await waitFor(() => expect(endereco().value).toBe("Rua do Rascunho, 44"));
    expect(avisoDeRetomada()).toBeNull();
  });

  it("Começar de novo descarta o rascunho e deixa o formulário vazio", async () => {
    gravarColeta();
    render(<PickupDialog {...props()} />);
    await screen.findByText(/Rascunho de coleta salvo em/i);

    fireEvent.click(screen.getByRole("button", { name: "Começar de novo" }));

    await waitFor(() =>
      expect(
        window.localStorage.getItem(chaveDoRascunho("coleta-nova", "u-teste")),
      ).toBeNull(),
    );
    expect(endereco().value).toBe("");
    expect(avisoDeRetomada()).toBeNull();
  });

  it("o que for digitado depois de retomar volta a ser gravado", async () => {
    gravarColeta();
    render(<PickupDialog {...props()} />);
    await screen.findByText(/Rascunho de coleta salvo em/i);
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar de onde parei" }),
    );
    fireEvent.change(screen.getByLabelText("Endereço de Origem"), {
      target: { value: "Rua Nova, 50" },
    });

    await waitFor(
      () => {
        const guardado = window.localStorage.getItem(
          chaveDoRascunho("coleta-nova", "u-teste"),
        );
        expect(JSON.parse(guardado ?? "{}").dados?.endereco_coleta).toBe(
          "Rua Nova, 50",
        );
      },
      { timeout: 5_000 },
    );
  });

  it("editar uma coleta existente não anuncia rascunho de coleta nova", async () => {
    gravarColeta();
    render(<PickupDialog {...props()} pickup={coleta} />);

    await waitFor(() => expect(endereco().value).toBe("Rua Velha, 1"));
    expect(avisoDeRetomada()).toBeNull();
  });
});

