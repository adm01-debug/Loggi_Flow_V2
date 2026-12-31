import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";
import { chaveAgenciaPadrao } from "@/hooks/logistics/useMEAgenciaPostagem";

const mocks = vi.hoisted(() => {
  // o store do Melhor Envio lê o sessionStorage ao carregar o módulo
  window.sessionStorage.setItem("me-available", "true");
  return {
    invoke: vi.fn(),
    upsert: vi.fn(),
    eq: vi.fn(),
    toastError: vi.fn(),
    padrao: null as { id: number; name: string } | null,
    erroPadrao: null as { message: string } | null,
    saldo: { balance: 100 } as unknown,
    isAdmin: true,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    from: () => ({
      select: () => ({
        eq: (...filtro: unknown[]) => {
          mocks.eq(...filtro);
          return {
            maybeSingle: async () => ({
              data: mocks.padrao ? { value: mocks.padrao } : null,
              error: mocks.erroPadrao,
            }),
          };
        },
      }),
      upsert: mocks.upsert,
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
import { validarChaveNfe } from "./MECartValidation";
import { lerValorME, somarFretes } from "./saldo";

/** Chave com dígito verificador correto. */
const CHAVE = "35200112345678000195550010000000011000000011";

function acoes(nome: string) {
  return mocks.invoke.mock.calls.filter((c) => c[1].body.action === nome);
}

function renderizar(el: React.ReactElement) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>{el}</QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.padrao = null;
  mocks.erroPadrao = null;
  mocks.saldo = { balance: 100 };
  mocks.isAdmin = true;
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.invoke.mockImplementation(
    async (_fn: string, opcoes: { body: { action: string } }) => {
      const respostas: Record<string, unknown> = {
        saldoUsuario: mocks.saldo,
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

describe("compra no carrinho confere o saldo", () => {
  const selecionar = async () => {
    fireEvent.click(
      await screen.findByLabelText("Selecionar todos os fretes deste carrinho"),
    );
    return screen.getByRole("button", { name: /Comprar \(1\)/ });
  };

  it("mostra o saldo e compra quando ele cobre o frete", async () => {
    renderizar(<MECarrinhoPanel />);
    expect(await screen.findByText(/100,00/)).toBeInTheDocument();

    fireEvent.click(await selecionar());

    await waitFor(() => expect(acoes("comprarFretes")).toHaveLength(1));
    // Sem o valor a edge responde 403 `valor_nao_informado`.
    expect(acoes("comprarFretes")[0][1].body.params).toEqual({
      orders: ["f1"],
      valor: 80.5,
    });
  });

  it("saldo menor que o frete bloqueia o botão e diz quanto falta", async () => {
    mocks.saldo = { balance: "50,00" };
    renderizar(<MECarrinhoPanel />);
    await screen.findByText(/50,00/);

    const comprar = await selecionar();

    expect(comprar).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/faltam R\$\s*30,50/);
  });

  it("saldo que caiu depois de exibido não deixa a compra sair", async () => {
    renderizar(<MECarrinhoPanel />);
    await screen.findByText(/100,00/);
    const comprar = await selecionar();
    mocks.saldo = { balance: 10 };

    fireEvent.click(comprar);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Saldo insuficiente. A compra não foi enviada.",
      ),
    );
    expect(acoes("comprarFretes")).toHaveLength(0);
  });

  it("sem alçada financeira (user) não aparece Comprar nem Reversa", async () => {
    mocks.isAdmin = false;
    renderizar(<MECarrinhoPanel />);
    await screen.findByLabelText("Selecionar todos os fretes deste carrinho");

    expect(screen.queryByRole("button", { name: /Comprar/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Logística Reversa/ }),
    ).not.toBeInTheDocument();
  });

  it("sem alçada financeira (user) o diálogo não oferece Inserir no Carrinho", async () => {
    abrirDialogo(false);
    preencherDestinatario();
    await screen.findByRole("option", { name: /Agência Centro/ });
    expect(
      screen.queryByRole("button", { name: /Inserir no Carrinho/ }),
    ).not.toBeInTheDocument();
  });

  it("sem conseguir ler o saldo, a compra não é enviada", async () => {
    mocks.saldo = { error: "falhou" };
    renderizar(<MECarrinhoPanel />);
    await screen.findByText(/Saldo da carteira indisponível/);

    fireEvent.click(await selecionar());

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        expect.stringContaining("Não foi possível conferir o saldo"),
      ),
    );
    expect(acoes("comprarFretes")).toHaveLength(0);
  });
});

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

function Dialogo({
  onAddToCart,
  podeComprar = true,
}: {
  onAddToCart: () => void;
  podeComprar?: boolean;
}) {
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
      onAddToCart={onAddToCart}
      isInserting={false}
      podeComprar={podeComprar}
    />
  );
}

function abrirDialogo(podeComprar = true) {
  const onAddToCart = vi.fn();
  renderizar(<Dialogo onAddToCart={onAddToCart} podeComprar={podeComprar} />);
  return onAddToCart;
}

function preencherDestinatario() {
  const campos: Array<[RegExp, string]> = [
    [/^Nome \*/, "Cliente"],
    [/^CPF\/CNPJ \*/, "11144477735"],
    [/^Endereço \*/, "Rua B"],
    [/^Número \*/, "2"],
    [/^Bairro \*/, "Centro"],
    [/^Cidade \*/, "Rio"],
    [/^UF \*/, "RJ"],
  ];
  // o primeiro bloco é o remetente (já preenchido); o último é o destinatário
  for (const [rotulo, valor] of campos) {
    const alvo = screen.getAllByLabelText(rotulo).at(-1) as HTMLElement;
    fireEvent.change(alvo, { target: { value: valor } });
  }
}

const inserir = () =>
  screen.getByRole("button", { name: /Inserir no Carrinho/ });

describe("inserir no carrinho exige a NF-e e manda a agência padrão", () => {
  it("sem a chave da NF-e o frete não é enviado", async () => {
    const onAddToCart = abrirDialogo();
    preencherDestinatario();
    await waitFor(() => expect(inserir()).toBeEnabled());

    fireEvent.click(inserir());

    expect(screen.getByText("Chave da NF-e é obrigatória")).toBeInTheDocument();
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  it("envia a chave sem espaços e a agência padrão da transportadora", async () => {
    mocks.padrao = { id: 9, name: "Agência Norte" };
    const onAddToCart = abrirDialogo();
    preencherDestinatario();
    fireEvent.change(screen.getByLabelText(/Chave da NF-e/), {
      target: { value: CHAVE.replace(/(\d{4})/g, "$1 ").trim() },
    });
    await screen.findByRole("option", { name: "Agência Norte (padrão)" });

    fireEvent.click(inserir());

    expect(onAddToCart).toHaveBeenCalledWith(
      expect.objectContaining({
        agency: 9,
        options: expect.objectContaining({ invoice: { key: CHAVE } }),
      }),
    );
    expect(acoes("listarAgencias")[0][1].body.params).toEqual({
      company: "2",
      state: "SP",
      city: "São Paulo",
    });
    expect(mocks.eq).toHaveBeenCalledWith("key", chaveAgenciaPadrao(2));
  });

  it("trocar a cidade do remetente descarta a agência escolhida antes", async () => {
    const onAddToCart = abrirDialogo();
    preencherDestinatario();
    fireEvent.change(screen.getByLabelText(/Chave da NF-e/), {
      target: { value: CHAVE },
    });
    await screen.findByRole("option", { name: "Agência Centro" });
    fireEvent.change(screen.getByLabelText("Agência de postagem"), {
      target: { value: "7" },
    });

    fireEvent.change(screen.getAllByLabelText(/^Cidade \*/)[0], {
      target: { value: "Campinas" },
    });
    await waitFor(() => expect(inserir()).toBeEnabled());
    fireEvent.click(inserir());

    expect(onAddToCart.mock.calls[0][0]).not.toHaveProperty("agency");
  });

  it("sem padrão não manda agência; admin salva a escolhida como padrão", async () => {
    const onAddToCart = abrirDialogo();
    preencherDestinatario();
    fireEvent.change(screen.getByLabelText(/Chave da NF-e/), {
      target: { value: CHAVE },
    });
    await waitFor(() => expect(inserir()).toBeEnabled());
    fireEvent.click(inserir());
    expect(onAddToCart.mock.calls[0][0]).not.toHaveProperty("agency");

    await screen.findByRole("option", { name: "Agência Centro" });
    fireEvent.change(screen.getByLabelText("Agência de postagem"), {
      target: { value: "7" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Definir como agência padrão" }),
    );

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          key: chaveAgenciaPadrao(2),
          value: { id: 7, name: "Agência Centro" },
          updated_by: "u1",
        }),
        { onConflict: "key" },
      ),
    );
  });

  it("quem não é admin escolhe a agência mas não muda o padrão", async () => {
    mocks.isAdmin = false;
    abrirDialogo();
    await screen.findByRole("option", { name: "Agência Centro" });

    fireEvent.change(screen.getByLabelText("Agência de postagem"), {
      target: { value: "7" },
    });

    expect(
      screen.queryByRole("button", { name: "Definir como agência padrão" }),
    ).not.toBeInTheDocument();
  });

  it("se a agência padrão não pôde ser lida, não insere às cegas", async () => {
    mocks.erroPadrao = { message: "sem rede" };
    abrirDialogo();

    expect(
      await screen.findByText(/Não foi possível ler a agência padrão/),
    ).toBeInTheDocument();
    expect(inserir()).toBeDisabled();
  });
});

describe("leitura da chave e do dinheiro", () => {
  it("recusa chave curta e dígito verificador errado", () => {
    expect(validarChaveNfe(CHAVE)).toBeNull();
    expect(validarChaveNfe("123")).toBe("A chave da NF-e tem 44 dígitos");
    expect(validarChaveNfe(`${CHAVE.slice(0, 43)}0`)).toMatch(/inválida/);
  });

  it("lê número e pt-BR com milhar, e soma em centavos", () => {
    expect(lerValorME("1.234,56")).toBe(1234.56);
    expect(lerValorME(12.5)).toBe(12.5);
    expect(lerValorME(undefined)).toBeNull();
    expect(somarFretes([{ price: "0.10" }, { price: 0.2 }])).toBe(0.3);
  });
});
