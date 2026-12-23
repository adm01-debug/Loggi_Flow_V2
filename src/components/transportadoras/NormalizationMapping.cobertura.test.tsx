import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { invokeMock, toastSuccess, toastError } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

/**
 * `transportadora_id` e FK de `cotacoes_multicanal` para `transportadoras.id`
 * (uuid); a edge recusa id fora desse formato desde a etapa 059.
 */
const CARRIER_ID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

// Radix Select não abre em jsdom: troca por <select> nativo equivalente.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select
      data-testid="estrategia"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import { NormalizationMapping } from "./NormalizationMapping";

const PLACEHOLDER_TESTE = /Cole aqui a resposta da transportadora/;

function clicarTestar() {
  // Botão de ícone (Play) é o primeiro botão; o de salvar vem depois.
  fireEvent.click(screen.getAllByRole("button")[0]);
}

const CONFIG_REGEX = {
  price_pattern: "R\\$\\s*(\\d+[,.]\\d+)",
  term_pattern: "(\\d+)\\s*dias",
  fallback_strategy: "regex",
};

describe("NormalizationMapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza com a configuração padrão (IA como estratégia)", () => {
    render(<NormalizationMapping carrierId="c1" onSave={vi.fn()} />);

    expect(
      screen.getByText("Mapeamento Inteligente de Respostas"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("estrategia")).toHaveValue("ai_extraction");
    expect(screen.getByText("Instruções para IA (Prompt)")).toBeInTheDocument();
    expect(
      screen.getByDisplayValue(/Extraia o valor do frete/),
    ).toBeInTheDocument();
  });

  it("usa initialConfig quando informado", () => {
    render(
      <NormalizationMapping
        carrierId="c1"
        onSave={vi.fn()}
        initialConfig={{
          price_pattern: "custo (\\d+)",
          term_pattern: "em (\\d+) d",
          fallback_strategy: "hybrid",
          ai_prompt: "prompt custom",
        }}
      />,
    );
    expect(screen.getByDisplayValue("custo (\\d+)")).toBeInTheDocument();
    expect(screen.getByDisplayValue("em (\\d+) d")).toBeInTheDocument();
    expect(screen.getByDisplayValue("prompt custom")).toBeInTheDocument();
    expect(screen.getByTestId("estrategia")).toHaveValue("hybrid");
  });

  it("esconde o prompt de IA quando a estratégia é somente regex", () => {
    render(<NormalizationMapping carrierId="c1" onSave={vi.fn()} />);
    fireEvent.change(screen.getByTestId("estrategia"), {
      target: { value: "regex" },
    });
    expect(
      screen.queryByText("Instruções para IA (Prompt)"),
    ).not.toBeInTheDocument();
  });

  it("salva a configuração editada e avisa o usuário", () => {
    const onSave = vi.fn();
    render(
      <NormalizationMapping
        carrierId="c1"
        onSave={onSave}
        initialConfig={{
          price_pattern: "a",
          term_pattern: "b",
          fallback_strategy: "regex",
        }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue("a"), {
      target: { value: "preco (\\d+)" },
    });
    fireEvent.change(screen.getByDisplayValue("b"), {
      target: { value: "prazo (\\d+)" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Salvar Parametrização/ }),
    );

    expect(onSave).toHaveBeenCalledWith({
      price_pattern: "preco (\\d+)",
      term_pattern: "prazo (\\d+)",
      fallback_strategy: "regex",
    });
    expect(toastSuccess).toHaveBeenCalledWith("Mapeamento de resposta salvo!");
  });

  it("edita o prompt de IA e a estratégia no payload salvo", () => {
    const onSave = vi.fn();
    render(<NormalizationMapping carrierId="c1" onSave={onSave} />);
    fireEvent.change(screen.getByDisplayValue(/Extraia o valor do frete/), {
      target: { value: "novo prompt" },
    });
    fireEvent.change(screen.getByTestId("estrategia"), {
      target: { value: "hybrid" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Salvar Parametrização/ }),
    );
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        ai_prompt: "novo prompt",
        fallback_strategy: "hybrid",
      }),
    );
  });

  it("recusa testar sem texto", () => {
    render(<NormalizationMapping carrierId="c1" onSave={vi.fn()} />);
    clicarTestar();
    expect(toastError).toHaveBeenCalledWith("Insira um texto para testar");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("extrai valor e prazo por regex sem chamar a edge function", async () => {
    render(
      <NormalizationMapping
        carrierId="c1"
        onSave={vi.fn()}
        initialConfig={CONFIG_REGEX}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER_TESTE), {
      target: { value: "Frete R$ 150,50 em 3 dias" },
    });
    clicarTestar();

    expect(await screen.findByText("R$ 150,50")).toBeInTheDocument();
    expect(screen.getByText("3 dias")).toBeInTheDocument();
    expect(invokeMock).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledWith("Teste concluído!");
  });

  it("mostra ??? quando o regex não encontra nada e a estratégia é regex", async () => {
    render(
      <NormalizationMapping
        carrierId="c1"
        onSave={vi.fn()}
        initialConfig={CONFIG_REGEX}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER_TESTE), {
      target: { value: "sem informação útil" },
    });
    clicarTestar();

    await waitFor(() => expect(screen.getAllByText("???")).toHaveLength(2));
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("cai na edge function quando falta dado e a estratégia não é regex", async () => {
    invokeMock.mockResolvedValue({
      data: { price: 99.9, days: 5 },
      error: null,
    });
    render(<NormalizationMapping carrierId={CARRIER_ID} onSave={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER_TESTE), {
      target: { value: "texto livre" },
    });
    clicarTestar();

    expect(await screen.findByText("R$ 99,90")).toBeInTheDocument();
    expect(screen.getByText("5 dias")).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith("normalize-freight-response", {
      body: { text: "texto livre", transportadora_id: CARRIER_ID },
    });
  });

  it("não envia transportadora_id quando o cadastro é novo", async () => {
    invokeMock.mockResolvedValue({ data: { price: 1, days: 1 }, error: null });
    render(<NormalizationMapping carrierId="new" onSave={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER_TESTE), {
      target: { value: "qualquer" },
    });
    clicarTestar();

    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    expect(invokeMock).toHaveBeenCalledWith("normalize-freight-response", {
      body: { text: "qualquer", transportadora_id: undefined },
    });
  });

  it("mostra erro quando a edge function falha", async () => {
    const erroSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    invokeMock.mockResolvedValue({ data: null, error: new Error("falhou") });
    render(<NormalizationMapping carrierId="c1" onSave={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(PLACEHOLDER_TESTE), {
      target: { value: "texto" },
    });
    clicarTestar();

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Erro ao processar resposta"),
    );
    expect(screen.queryByText("???")).not.toBeInTheDocument();
    expect(toastSuccess).not.toHaveBeenCalled();
    erroSpy.mockRestore();
  });
});
