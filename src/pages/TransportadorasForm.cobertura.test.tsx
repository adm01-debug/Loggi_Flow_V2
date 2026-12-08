import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/components/transportadoras/FreightWebhooks", () => ({
  FreightWebhooksTab: ({ transportadoraId }: { transportadoraId?: string }) => (
    <div data-testid="webhooks">{`webhooks:${transportadoraId ?? "nenhuma"}`}</div>
  ),
}));

vi.mock("@/components/transportadoras/NormalizationMapping", () => ({
  NormalizationMapping: (p: {
    carrierId: string;
    initialConfig?: { price_pattern: string };
    onSave: (c: unknown) => void;
  }) => (
    <div data-testid="normalizacao">
      <span>{`carrier:${p.carrierId}`}</span>
      <span>{`padrao:${p.initialConfig?.price_pattern ?? ""}`}</span>
      <button
        onClick={() =>
          p.onSave({
            price_pattern: "R$ (\\d+)",
            term_pattern: "",
            fallback_strategy: "ai_extraction",
            ai_prompt: "",
          })
        }
      >
        salvar-normalizacao
      </button>
    </div>
  ),
}));

vi.mock("./TransportadorasHomologacaoField", () => ({
  HomologacaoField: ({ form }: { form: { homologada: boolean } }) => (
    <div data-testid="homologacao">{String(form.homologada)}</div>
  ),
}));

// Select nativo no lugar do Radix: jsdom nao abre o portal do Radix.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      aria-label="canal"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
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

import { FormFields } from "./TransportadorasForm";
import { emptyForm, type FormState } from "./TransportadorasForm.schema";

function Harness({
  inicial = emptyForm,
  selected = null,
}: {
  inicial?: FormState;
  selected?: { id: string } | null;
}) {
  const [form, setForm] = React.useState<FormState>(inicial);
  return (
    <>
      <FormFields form={form} setForm={setForm} selected={selected} />
      <pre data-testid="estado">{JSON.stringify(form)}</pre>
    </>
  );
}

const estado = (): FormState =>
  JSON.parse(screen.getByTestId("estado").textContent ?? "{}");

const abrirAba = (nome: string) =>
  fireEvent.mouseDown(screen.getByRole("tab", { name: nome }), { button: 0 });

const campo = (rotulo: RegExp | string) =>
  screen.getByText(rotulo).parentElement?.querySelector("input,textarea") as
    HTMLInputElement | HTMLTextAreaElement;

describe("TransportadorasForm.FormFields — aba Geral", () => {
  it("edita cada campo de texto e reflete no estado do formulario", () => {
    render(<Harness />);
    const digitar = (rotulo: RegExp | string, valor: string) =>
      fireEvent.change(campo(rotulo), { target: { value: valor } });
    digitar("Razão Social *", "Rápido Ltda");
    digitar("Nome Fantasia *", "Rápido");
    digitar("Contato Comercial", "Ana");
    digitar("Email Comercial", "ana@rapido.com");
    digitar("URL Rastreamento", "https://rastreio.com/{codigo}");
    digitar("Observações", "Atende só capital");
    digitar(/Nota de desempenho/, "85");
    digitar(/Prazo médio/, "4");
    const e = estado();
    expect(e.razao_social).toBe("Rápido Ltda");
    expect(e.nome_fantasia).toBe("Rápido");
    expect(e.contato_comercial).toBe("Ana");
    expect(e.email_comercial).toBe("ana@rapido.com");
    expect(e.url_rastreamento).toBe("https://rastreio.com/{codigo}");
    expect(e.observacoes).toBe("Atende só capital");
    expect(e.score_performance).toBe("85");
    expect(e.prazo_medio_dias).toBe("4");
  });

  it("campos mascarados de CNPJ e WhatsApp gravam o valor digitado", () => {
    render(<Harness />);
    fireEvent.change(campo("CNPJ"), { target: { value: "12345678000199" } });
    fireEvent.change(campo("WhatsApp"), { target: { value: "11987654321" } });
    const e = estado();
    expect(e.cnpj.replace(/\D/g, "")).toBe("12345678000199");
    expect(e.whatsapp_operacional.replace(/\D/g, "")).toBe("11987654321");
  });

  it("mostra os valores iniciais e a homologacao vinda do estado", () => {
    render(
      <Harness
        inicial={{
          ...emptyForm,
          razao_social: "Já Cadastrada",
          homologada: true,
        }}
      />,
    );
    expect(campo("Razão Social *")).toHaveValue("Já Cadastrada");
    expect(screen.getByTestId("homologacao")).toHaveTextContent("true");
  });

  it("o interruptor de API propria liga e desliga api_disponivel", () => {
    render(<Harness />);
    const chave = screen.getByRole("switch");
    expect(estado().api_disponivel).toBe(false);
    fireEvent.click(chave);
    expect(estado().api_disponivel).toBe(true);
    fireEvent.click(chave);
    expect(estado().api_disponivel).toBe(false);
  });
});

describe("TransportadorasForm.FormFields — aba API", () => {
  it("grava as credenciais preservando os demais campos", () => {
    render(<Harness inicial={{ ...emptyForm, razao_social: "Mantida" }} />);
    abrirAba("API");
    fireEvent.change(
      screen.getByPlaceholderText("https://api.transportadora.com/v1"),
      {
        target: { value: "https://api.x.com/v2" },
      },
    );
    fireEvent.change(campo("API Key / Token"), { target: { value: "tok" } });
    fireEvent.change(campo("Usuário API"), { target: { value: "usr" } });
    fireEvent.change(campo("Senha API"), { target: { value: "pwd" } });
    const e = estado();
    expect(e.credentials).toEqual({
      endpoint: "https://api.x.com/v2",
      api_key: "tok",
      api_user: "usr",
      api_password: "pwd",
    });
    expect(e.razao_social).toBe("Mantida");
    expect(campo("API Key / Token")).toHaveAttribute("type", "password");
    expect(campo("Senha API")).toHaveAttribute("type", "password");
  });
});

describe("TransportadorasForm.FormFields — aba Automacao", () => {
  it("canal WhatsApp pede numero e template", () => {
    render(<Harness />);
    abrirAba("Automação");
    expect(screen.getByText("Número WhatsApp")).toBeInTheDocument();
    fireEvent.change(campo("Número WhatsApp"), {
      target: { value: "11999990000" },
    });
    fireEvent.change(screen.getByPlaceholderText(/gostaria de cotar/), {
      target: { value: "Olá, cotação" },
    });
    const c = estado().non_api_config;
    expect(c.recipient).toBe("11999990000");
    expect(c.template).toBe("Olá, cotação");
  });

  it("trocar para e-mail muda o rotulo e mantem o destinatario", () => {
    render(<Harness />);
    abrirAba("Automação");
    fireEvent.change(campo("Número WhatsApp"), {
      target: { value: "x@y.com" },
    });
    fireEvent.change(screen.getByLabelText("canal"), {
      target: { value: "email" },
    });
    expect(estado().non_api_config.type).toBe("email");
    expect(screen.getByText("E-mail de Destino")).toBeInTheDocument();
    expect(campo("E-mail de Destino")).toHaveValue("x@y.com");
  });

  it("canal portal troca os campos por URL e usuario do portal", () => {
    render(<Harness />);
    abrirAba("Automação");
    fireEvent.change(screen.getByLabelText("canal"), {
      target: { value: "portal" },
    });
    expect(screen.queryByText("Template de Mensagem")).toBeNull();
    fireEvent.change(campo("URL do Portal"), {
      target: { value: "https://portal.x.com" },
    });
    fireEvent.change(campo("Usuário de Acesso"), { target: { value: "joao" } });
    const c = estado().non_api_config;
    expect(c.type).toBe("portal");
    expect(c.portal_url).toBe("https://portal.x.com");
    expect(c.portal_user).toBe("joao");
  });
});

describe("TransportadorasForm.FormFields — Integracao, Cobertura e Webhooks", () => {
  it("aba Integracao usa 'new' sem selecao e guarda a normalizacao salva", () => {
    render(<Harness />);
    abrirAba("Integração");
    expect(screen.getByText("carrier:new")).toBeInTheDocument();
    fireEvent.click(screen.getByText("salvar-normalizacao"));
    expect(estado().non_api_config.normalization.price_pattern).toBe(
      "R$ (\\d+)",
    );
    expect(screen.getByText("padrao:R$ (\\d+)")).toBeInTheDocument();
  });

  it("com transportadora selecionada passa o id para integracao e webhooks", () => {
    render(<Harness selected={{ id: "t-9" }} />);
    abrirAba("Integração");
    expect(screen.getByText("carrier:t-9")).toBeInTheDocument();
    abrirAba("Webhooks");
    expect(screen.getByTestId("webhooks")).toHaveTextContent("webhooks:t-9");
  });

  it("webhooks sem selecao nao recebem id", () => {
    render(<Harness />);
    abrirAba("Webhooks");
    expect(screen.getByTestId("webhooks")).toHaveTextContent(
      "webhooks:nenhuma",
    );
  });

  it("cobertura: marca e desmarca UFs sem perder as ja marcadas", () => {
    render(<Harness />);
    abrirAba("Cobertura");
    const sp =
      screen.getAllByRole("checkbox")[
        Array.from(screen.getAllByText(/^[A-Z]{2}$/)).findIndex(
          (n) => n.textContent === "SP",
        )
      ];
    const rj =
      screen.getAllByRole("checkbox")[
        Array.from(screen.getAllByText(/^[A-Z]{2}$/)).findIndex(
          (n) => n.textContent === "RJ",
        )
      ];
    fireEvent.click(sp);
    fireEvent.click(rj);
    expect(estado().coverage_details.states).toEqual(["SP", "RJ"]);
    fireEvent.click(sp);
    expect(estado().coverage_details.states).toEqual(["RJ"]);
  });

  it("cobertura: cidades viram lista sem espacos nem itens vazios", () => {
    render(<Harness />);
    abrirAba("Cobertura");
    fireEvent.change(screen.getByPlaceholderText(/São Paulo, Rio de Janeiro/), {
      target: { value: " Curitiba ,, Recife , " },
    });
    expect(estado().coverage_details.cities).toEqual(["Curitiba", "Recife"]);
  });

  it("cobertura mostra as cidades ja salvas separadas por virgula", () => {
    render(
      <Harness
        inicial={{
          ...emptyForm,
          coverage_details: {
            states: ["MG"],
            cities: ["Belo Horizonte", "Uberaba"],
          },
        }}
      />,
    );
    abrirAba("Cobertura");
    expect(
      screen.getByPlaceholderText(/São Paulo, Rio de Janeiro/),
    ).toHaveValue("Belo Horizonte, Uberaba");
    const marcados = screen
      .getAllByRole("checkbox")
      .filter((c) => c.getAttribute("aria-checked") === "true");
    expect(marcados).toHaveLength(1);
  });
});
