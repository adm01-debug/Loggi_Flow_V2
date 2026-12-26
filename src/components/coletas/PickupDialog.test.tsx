import { describe, expect, it, vi, beforeAll, beforeEach } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

// Esc/clique fora (etapa 076) usam o ConfirmProvider, entao todo render passa por ele.
function render(ui: ReactElement) {
  return rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);
}

// Etapa 281 — a criacao de coleta mora no dialogo (nao ha hook): PickupDialog.tsx:162.
// O duplo do Supabase e o de src/test, mas o `insert` fica espionado para provar
// quantas escritas o clique gera (R-05) e o que vai no payload.

const { insertMock, fromMock, toastMock, onStatusChangeMock } = vi.hoisted(
  () => ({
    insertMock: vi.fn(),
    fromMock: vi.fn(),
    toastMock: vi.fn(),
    onStatusChangeMock: vi.fn(),
  }),
);

const FORNECEDOR_ID = "22222222-2222-4222-8222-222222222222";

const dropdowns = {
  select: () => ({
    is: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
  }),
  update: () => ({ eq: () => Promise.resolve({ error: null }) }),
};

const fornecedoresMock = {
  select: () => ({
    is: () => ({
      limit: () =>
        Promise.resolve({
          data: [
            {
              id: FORNECEDOR_ID,
              nome_fantasia: "Fornecedor Teste",
              razao_social: "Fornecedor Teste SA",
            },
          ],
          error: null,
        }),
    }),
  }),
};

// Etapa 091: o rascunho da coleta le o usuario logado. Sem AuthProvider no
// teste, o duplo devolve um usuario fixo.
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-teste" } }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: onStatusChangeMock }),
}));

import { PickupDialog } from "./PickupDialog";

const props = () => ({
  open: true,
  onOpenChange: vi.fn(),
  onSuccess: vi.fn((..._args: unknown[]) => undefined),
});

/**
 * Preenche o formulario como o operador faz antes de clicar em
 * INJETAR_COLETA_REDE. O Manifesto_ID nao entra: na criacao ele e' somente
 * leitura e o banco numera pela sequencia oficial.
 */
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

// `coletaSchema` (etapa 136) exige fornecedor: escolhe pelo teclado, como o
// operador faz, porque o Radix Select nao abre com clique no jsdom.
async function preencher(
  endereco = "Rua das Coletas, 100 - Centro, Sao Paulo - SP",
) {
  fireEvent.change(screen.getByLabelText("Endereço de Origem"), {
    target: { value: endereco },
  });
  const trigger = screen
    .getByText("Fornecedor_Target")
    .closest("div")!
    .querySelector("button")!;
  fireEvent.keyDown(trigger, { key: "Enter" });
  fireEvent.click(
    await screen.findByRole("option", { name: "Fornecedor Teste" }),
  );
  // O Radix devolve o foco ao gatilho num timer depois de fechar a lista; sem
  // esperar, esse timer roubava o foco do campo que o schema recusou.
  await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
  await waitFor(() => expect(trigger).toHaveFocus());
}

const submit = () =>
  screen.getByRole("button", { name: /INJETAR_COLETA_REDE/ });

beforeEach(() => {
  vi.clearAllMocks();
  insertMock.mockResolvedValue({ error: null });
  fromMock.mockImplementation((tabela: string) => {
    if (tabela === "coletas")
      return { insert: insertMock, update: dropdowns.update };
    if (tabela === "fornecedores") return fornecedoresMock;
    return dropdowns;
  });
});

describe("PickupDialog — criar coleta", () => {
  it("entrada valida: um insert com os campos obrigatorios e a tela e avisada", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    await preencher();
    fireEvent.click(submit());

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    // `null` explicito (nao `""` e nao ausente): e' o unico valor que aciona o
    // DEFAULT sem quebrar as regras de negocio que leem o numero como inteiro.
    expect(payload.numero_coleta).toBeNull();
    expect(payload.endereco_coleta).toContain("Rua das Coletas");
    expect(payload.status).toBe("aguardando_liberacao");
    expect(payload.qtd_volumes).toBe(0);
    expect(payload.is_reverse).toBe(false);
    expect(payload.is_urgent).toBe(false);

    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(p.onOpenChange).toHaveBeenCalledWith(false);
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Protocolo Injetado" }),
    );
  });

  it("Manifesto_ID e' somente leitura e nao bloqueia a criacao", async () => {
    // Regressao: a criacao exigia numero_coleta (required) num campo que so'
    // o banco preenche, entao o formulario nunca submetia.
    const p = props();
    render(<PickupDialog {...p} />);
    expect(screen.getByLabelText("Manifesto_ID")).toHaveAttribute("readOnly");

    await preencher();
    fireEvent.click(submit());

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    expect(p.onSuccess).toHaveBeenCalledTimes(1);
  });

  it("endereço curto: o schema recusa, marca o campo e leva o foco até ele", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    await preencher("Rua A");
    fireEvent.click(submit());

    expect(
      await screen.findByText(/Endereço deve ter no mínimo 10 caracteres/),
    ).toBeInTheDocument();
    const campo = screen.getByLabelText("Endereço de Origem");
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAttribute(
      "aria-describedby",
      "erro-validacao-formulario",
    );
    await waitFor(() => expect(campo).toHaveFocus());
    expect(insertMock).not.toHaveBeenCalled();
    expect(p.onSuccess).not.toHaveBeenCalled();
  });

  it("sem fornecedor: recusa, aponta o Select e leva o foco até ele", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.change(screen.getByLabelText("Endereço de Origem"), {
      target: { value: "Rua das Coletas, 100 - Centro, Sao Paulo - SP" },
    });
    fireEvent.click(submit());

    expect(
      await screen.findByText(/Selecione um fornecedor/),
    ).toBeInTheDocument();
    const gatilho = screen
      .getByText("Fornecedor_Target")
      .closest("div")!
      .querySelector("button")!;
    await waitFor(() => expect(gatilho).toHaveFocus());
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("sem fornecedor: o schema recusa com a mensagem do campo", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.change(screen.getByLabelText("Endereço de Origem"), {
      target: { value: "Rua das Coletas, 100 - Centro, Sao Paulo - SP" },
    });
    fireEvent.click(submit());

    expect(
      await screen.findByText(/Selecione um fornecedor/),
    ).toBeInTheDocument();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("campo obrigatorio ausente: rejeita antes do insert", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.click(submit());

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(insertMock).not.toHaveBeenCalled();
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });
  it("erro do banco: a mutacao rejeita, o usuario ve o motivo e a tela nao fecha", async () => {
    insertMock.mockResolvedValue({
      error: { message: "permission denied for table coletas" },
    });
    const p = props();
    render(<PickupDialog {...p} />);
    await preencher();
    fireEvent.click(submit());

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: "destructive",
          description: "permission denied for table coletas",
        }),
      ),
    );
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(p.onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("duplo envio: o segundo clique enquanto o primeiro esta pendente nao gera outro insert", async () => {
    let liberar!: (v: { error: null }) => void;
    insertMock.mockReturnValue(
      new Promise<{ error: null }>((resolve) => {
        liberar = resolve;
      }),
    );
    const p = props();
    render(<PickupDialog {...p} />);
    await preencher();

    fireEvent.click(submit());
    await waitFor(() =>
      expect((submit() as HTMLButtonElement).disabled).toBe(true),
    );
    fireEvent.click(submit());
    fireEvent.click(submit());

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    liberar({ error: null });
    await waitFor(() => expect(p.onSuccess).toHaveBeenCalledTimes(1));
    expect(insertMock).toHaveBeenCalledTimes(1);
  });
});

describe("PickupDialog — alternadores e cancelamento", () => {
  it("Reversa e Urgente entram no payload da coleta", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.click(screen.getByRole("button", { name: /Reversa/ }));
    fireEvent.click(screen.getByRole("button", { name: /Urgente/ }));
    await preencher();
    fireEvent.click(submit());

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.is_reverse).toBe(true);
    expect(payload.is_urgent).toBe(true);
    expect(String(payload.observacoes)).toContain("[LOGÍSTICA_REVERSA]");
  });

  it("Inbound desliga a reversa antes do envio", async () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.click(screen.getByRole("button", { name: /Reversa/ }));
    fireEvent.click(screen.getByRole("button", { name: /Inbound/ }));
    await preencher();
    fireEvent.click(submit());

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    const payload = insertMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.is_reverse).toBe(false);
  });

  it("CANCELAR_LOG fecha o dialogo sem escrever nada", () => {
    const p = props();
    render(<PickupDialog {...p} />);
    fireEvent.click(screen.getByRole("button", { name: /CANCELAR_LOG/ }));

    expect(p.onOpenChange).toHaveBeenCalledWith(false);
    expect(insertMock).not.toHaveBeenCalled();
  });
});

// Etapa E007 do PLANO-150: em 375 px o topo nao quebrava linha (550 px de
// largura para 373 de tela) e em 1366 o botao Urgente ficava sob o X de fechar.
// O jsdom nao mede layout; o teste prova as classes que dao o comportamento e
// a medida real fica no Playwright da etapa.
describe("PickupDialog — topo cabe no celular (E007)", () => {
  it("o topo reserva o canto do X, empilha no celular e o grupo de tipo quebra linha", () => {
    render(<PickupDialog {...props()} />);
    const urgente = screen.getByRole("button", { name: /Urgente/ });
    const grupo = urgente.parentElement!;
    const linha = grupo.parentElement!;
    const header = linha.parentElement!;

    expect(header.className).toContain("pr-12");
    expect(linha.className.split(" ")).toEqual(
      expect.arrayContaining([
        "flex-col",
        "sm:flex-row",
        "sm:items-center",
        "sm:justify-between",
      ]),
    );
    expect(linha.className.split(" ")).not.toContain("justify-between");
    expect(grupo.className.split(" ")).toEqual(
      expect.arrayContaining(["flex-wrap", "rounded-xl"]),
    );
    expect(grupo.className.split(" ")).not.toContain("rounded-full");
  });
});
