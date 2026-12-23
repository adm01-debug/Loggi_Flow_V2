import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

type Chamada = { metodo: string; args: unknown[] };
const h = vi.hoisted(() => ({
  lista: null as unknown,
  escrita: { error: null, count: 1 } as unknown,
  chamadas: [] as Chamada[],
  toast: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    let escrita = false;
    const b: Record<string, unknown> = {};
    for (const m of [
      "select",
      "is",
      "order",
      "limit",
      "eq",
      "insert",
      "update",
    ]) {
      b[m] = (...args: unknown[]) => {
        h.chamadas.push({ metodo: m, args });
        if (m === "insert" || m === "update") escrita = true;
        return b;
      };
    }
    b.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      Promise.resolve(escrita ? h.escrita : h.lista).then(ok, ko);
    return b;
  };
  return {
    supabase: {
      from: () => criar(),
      rpc: () => Promise.resolve({ data: [], error: null }),
    },
  };
});
vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: h.toast }),
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/onboarding/OnboardingTooltip", () => ({
  OnboardingTooltip: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DropdownMenuItem: ({
    children,
    onClick,
  }: {
    children?: React.ReactNode;
    onClick?: () => void;
  }) => <button onClick={onClick}>{children}</button>,
}));

type Estado = Record<string, unknown>;
// Formulario real e testado a parte (TransportadorasForm.cobertura.test.tsx): aqui o
// stub so edita o estado que a pagina controla e o expoe para conferencia.
vi.mock("./TransportadorasForm", () => ({
  FormFields: ({
    form,
    setForm,
    selected,
  }: {
    form: Estado;
    setForm: (f: Estado) => void;
    selected: { id: string } | null;
  }) => (
    <div>
      <pre data-testid="form">{JSON.stringify(form)}</pre>
      <span data-testid="selecionada">{selected?.id ?? "nenhuma"}</span>
      <button
        onClick={() =>
          setForm({
            ...form,
            razao_social: "Nova RS",
            nome_fantasia: "Nova NF",
          })
        }
      >
        preencher
      </button>
      <button onClick={() => setForm({ ...form, homologada: true })}>
        homologar
      </button>
      <button
        onClick={() =>
          setForm({
            ...form,
            score_performance: "150",
            prazo_medio_dias: "3.6",
          })
        }
      >
        extremos
      </button>
      <button
        onClick={() =>
          setForm({ ...form, score_performance: "-4", prazo_medio_dias: "-2" })
        }
      >
        negativos
      </button>
      <button
        onClick={() =>
          setForm({
            ...form,
            score_performance: "abc",
            prazo_medio_dias: "abc",
          })
        }
      >
        invalidos
      </button>
      <button onClick={() => setForm({ ...form, cnpj: "12.345.678/0001-95" })}>
        cnpj
      </button>
      <button
        onClick={() =>
          setForm({
            ...form,
            cnpj: "12.345.678/0001-99",
            email_comercial: "nao-e-email",
            whatsapp_operacional: "123",
            url_rastreamento: "nao-e-url",
          })
        }
      >
        invalidos-formato
      </button>
    </div>
  ),
}));

import Transportadoras from "./Transportadoras";

function Sonda() {
  return <span data-testid="busca">{useLocation().search}</span>;
}
const busca = () => screen.getByTestId("busca").textContent;

const base = {
  razao_social: "Alfa Transportes SA",
  nome_fantasia: "Alfa Cargas",
  cnpj: "11222333000181",
  contato_comercial: "Maria",
  email_comercial: "m@alfa.com",
  whatsapp_operacional: "11999990000",
  url_rastreamento: "https://x.com",
  observacoes: "obs",
  regioes_atendidas: null,
  data_homologacao: null,
  created_at: "2026-01-01T00:00:00Z",
  coverage_details: { states: ["SP"], cities: ["Santos"] },
  credentials: {
    api_key: "k",
    api_user: "u",
    api_password: "p",
    endpoint: "e",
  },
  non_api_config: null,
};
const A = {
  ...base,
  id: "t1",
  homologada: false,
  score_performance: 70,
  prazo_medio_dias: 5,
  api_disponivel: true,
  version: 3,
};
const B = {
  ...base,
  id: "t2",
  nome_fantasia: "Beta Fretes",
  razao_social: "Beta Ltda",
  homologada: null,
  score_performance: null,
  prazo_medio_dias: null,
  api_disponivel: null,
  version: null,
  cnpj: null,
  contato_comercial: null,
  email_comercial: null,
  whatsapp_operacional: null,
  url_rastreamento: null,
  observacoes: null,
  coverage_details: null,
  credentials: null,
};

function montar(entrada = "/") {
  const client = makeQueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <ConfirmProvider>
        <MemoryRouter initialEntries={[entrada]}>
          <Transportadoras />
          <Sonda />
        </MemoryRouter>
      </ConfirmProvider>
    </QueryClientProvider>,
  );
  return { spy };
}

const chamou = (m: string) => h.chamadas.filter((c) => c.metodo === m);
const formAtual = (): Estado =>
  JSON.parse(screen.getByTestId("form").textContent ?? "{}");
const cartao = (nome: string) =>
  screen.getByText(nome).closest("div.cursor-pointer") as HTMLElement;
const abrirNova = async () => {
  fireEvent.click(await screen.findByRole("button", { name: /Nova$/ }));
  await screen.findByText("Nova Transportadora");
};
const abrirEdicao = async (nome: string) => {
  await screen.findByText(nome);
  fireEvent.click(within(cartao(nome)).getByRole("button", { name: "Editar" }));
  await screen.findByText("Editar Transportadora");
};
const toastDestrutivo = (titulo: string) =>
  expect(h.toast).toHaveBeenCalledWith(
    expect.objectContaining({ title: titulo, variant: "destructive" }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.chamadas.length = 0;
  h.lista = { data: [A, B], error: null };
  h.escrita = { error: null, count: 1 };
});

describe("Transportadoras — cadastrar", () => {
  it("abrir pelo botao poe ?nova-transportadora na URL e Cadastrar exige razao e fantasia", async () => {
    montar();
    await abrirNova();
    expect(busca()).toBe("?nova-transportadora=1");
    expect(screen.getByRole("button", { name: "Cadastrar" })).toBeDisabled();
    fireEvent.click(screen.getByText("preencher"));
    expect(screen.getByRole("button", { name: "Cadastrar" })).toBeEnabled();
  });

  it("grava o cadastro com nota e prazo normalizados, avisa e fecha o modal", async () => {
    const { spy } = montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByText("extremos"));
    fireEvent.click(screen.getByText("cnpj"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "Transportadora cadastrada!",
      }),
    );
    const ins = chamou("insert")[0].args[0] as Estado;
    expect(ins).toMatchObject({
      razao_social: "Nova RS",
      nome_fantasia: "Nova NF",
      cnpj: "12.345.678/0001-95",
      contato_comercial: "",
      email_comercial: "",
      homologada: false,
      score_performance: 100,
      prazo_medio_dias: 4,
      api_disponivel: false,
    });
    expect(ins.coverage_details).toEqual({ states: [], cities: [] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["transportadoras-list"] });
    await waitFor(() => expect(busca()).toBe(""));
    expect(screen.queryByText("Nova Transportadora")).toBeNull();
  });

  it("nota ausente vira 0 e prazo ausente vira nulo; negativos viram 0", async () => {
    montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    await waitFor(() => expect(chamou("insert")).toHaveLength(1));
    expect(chamou("insert")[0].args[0]).toMatchObject({
      score_performance: 0,
      prazo_medio_dias: null,
    });
    await waitFor(() =>
      expect(screen.queryByText("Nova Transportadora")).toBeNull(),
    );
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByText("negativos"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    await waitFor(() => expect(chamou("insert")).toHaveLength(2));
    expect(chamou("insert")[1].args[0]).toMatchObject({
      score_performance: 0,
      prazo_medio_dias: 0,
    });
  });

  it("valores nao numericos caem no padrao (nota 0, prazo nulo)", async () => {
    montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByText("invalidos"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    await waitFor(() => expect(chamou("insert")).toHaveLength(1));
    expect(chamou("insert")[0].args[0]).toMatchObject({
      score_performance: 0,
      prazo_medio_dias: null,
    });
  });

  it("erro ao cadastrar avisa com titulo claro e nao fecha o modal", async () => {
    h.escrita = { error: new Error("duplicate key value"), count: null };
    montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    await waitFor(() =>
      toastDestrutivo("Não foi possível cadastrar a transportadora"),
    );
    expect(screen.getByText("Nova Transportadora")).toBeInTheDocument();
    expect(h.toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Sucesso" }),
    );
  });

  it("Cancelar fecha o modal sem gravar", async () => {
    montar();
    await abrirNova();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(screen.queryByText("Nova Transportadora")).toBeNull(),
    );
    expect(chamou("insert")).toHaveLength(0);
  });

  it("Esc com formulario preenchido pede confirmacao antes de descartar", async () => {
    montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    const dialogo = screen
      .getByText("Nova Transportadora")
      .closest('[role="dialog"]') as HTMLElement;
    fireEvent.keyDown(dialogo, { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    expect(screen.getByText("Nova Transportadora")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(screen.queryByText("Nova Transportadora")).toBeNull(),
    );
  });

  it("recusa CNPJ, email, WhatsApp e URL invalidos e nao grava", async () => {
    montar();
    await abrirNova();
    fireEvent.click(screen.getByText("preencher"));
    fireEvent.click(screen.getByText("invalidos-formato"));
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar" }));
    const alerta = await screen.findByText(
      /CNPJ: CNPJ inválido - dígitos verificadores incorretos/,
    );
    expect(alerta.textContent).toContain("Email comercial: Email inválido");
    expect(alerta.textContent).toContain("WhatsApp: Telefone inválido");
    expect(alerta.textContent).toContain("URL de rastreamento: URL inválida");
    expect(chamou("insert")).toHaveLength(0);
    expect(screen.getByText("Nova Transportadora")).toBeInTheDocument();
  });
});
