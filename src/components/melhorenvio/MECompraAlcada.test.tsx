import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => {
  // o store do Melhor Envio lê o sessionStorage ao carregar o módulo
  window.sessionStorage.setItem("me-available", "true");
  return {
    invoke: vi.fn(),
    toastError: vi.fn(),
    isAdmin: true,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
      }),
      upsert: vi.fn(),
    }),
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, isAdmin: mocks.isAdmin }),
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastError },
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useConfirm: () => ({ confirm: vi.fn() }),
}));
// Radix Select não abre em jsdom: troca por <select> nativo equivalente.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      aria-label="Agência de postagem"
      value={value}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children?: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import { MECarrinhoPanel } from "./MECarrinhoPanel";
import { MECartDialog } from "./MECartDialog";

function renderizar(el: React.ReactElement) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>{el}</QueryClientProvider>,
  );
}

const REMETENTE = {
  name: "Loja",
  document: "12345678000195",
  phone: "",
  email: "",
  address: "Rua A",
  number: "1",
  complement: "",
  district: "Centro",
  city: "São Paulo",
  state_abbr: "SP",
  note: "",
};

const FRETE = {
  service: 3,
  company: { id: 2, name: "Jadlog" },
  name: ".Package",
  price: "20.00",
};

function Dialogo({ podeComprar }: { podeComprar: boolean }) {
  const [remetente, setRemetente] = useState(REMETENTE);
  return (
    <MECartDialog
      cartDialog={FRETE}
      onClose={vi.fn()}
      senderForm={remetente}
      setSenderForm={setRemetente}
      cepOrigem="01001000"
      cepDestino="20040002"
      volumes={[]}
      receipt={false}
      ownHand={false}
      onAddToCart={vi.fn()}
      isInserting={false}
      podeComprar={podeComprar}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isAdmin = true;
  mocks.invoke.mockImplementation(
    async (_fn: string, opcoes: { body: { action: string } }) => {
      const respostas: Record<string, unknown> = {
        saldoUsuario: { balance: 100 },
        listarCarrinho: {
          data: [{ id: "f1", service: "SEDEX", price: "80.50" }],
        },
        listarAgencias: [
          { id: 7, name: "Agência Centro" },
          { id: 9, name: "Agência Norte" },
        ],
      };
      return { data: respostas[opcoes.body.action] ?? {}, error: null };
    },
  );
});

describe("sem alçada financeira a tela não oferece o gasto", () => {
  it("sem alçada financeira (user) não aparece Comprar nem Reversa", async () => {
    mocks.isAdmin = false;
    renderizar(<MECarrinhoPanel />);
    await screen.findByLabelText("Selecionar todos os fretes deste carrinho");

    expect(
      screen.queryByRole("button", { name: /Comprar/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Logística Reversa/ }),
    ).not.toBeInTheDocument();
  });

  it("sem alçada financeira (user) o diálogo não oferece Inserir no Carrinho", async () => {
    renderizar(<Dialogo podeComprar={false} />);
    const campos: Array<[RegExp, string]> = [
      [/^Nome \*/, "Cliente"],
      [/^CPF\/CNPJ \*/, "11144477735"],
      [/^Endereço \*/, "Rua B"],
      [/^Número \*/, "2"],
      [/^Bairro \*/, "Centro"],
      [/^Cidade \*/, "Rio"],
      [/^UF \*/, "RJ"],
    ];
    for (const [rotulo, valor] of campos) {
      const alvo = screen.getAllByLabelText(rotulo).at(-1) as HTMLElement;
      fireEvent.change(alvo, { target: { value: valor } });
    }
    await screen.findByRole("option", { name: /Agência Centro/ });

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /Inserir no Carrinho/ }),
      ).not.toBeInTheDocument(),
    );
  });
});
