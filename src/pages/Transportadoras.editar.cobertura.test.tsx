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

describe("Transportadoras — editar", () => {
  it("carrega o cadastro no formulario com padroes para campos nulos", async () => {
    montar();
    await abrirEdicao("Beta Fretes");
    expect(busca()).toBe("?transportadora=editar");
    expect(screen.getByTestId("selecionada")).toHaveTextContent("t2");
    expect(formAtual()).toMatchObject({
      razao_social: "Beta Ltda",
      cnpj: "",
      score_performance: "",
      prazo_medio_dias: "",
      api_disponivel: false,
      observacoes: "",
    });
    expect(formAtual()).not.toHaveProperty("credentials");
    expect((formAtual().coverage_details as Estado).states).toEqual([]);
  });

  it("carrega valores existentes como texto", async () => {
    montar();
    await abrirEdicao("Alfa Cargas");
    expect(formAtual()).toMatchObject({
      homologada: false,
      score_performance: "70",
      prazo_medio_dias: "5",
      api_disponivel: true,
      cnpj: "11222333000181",
    });
  });

  it("salvar atualiza pelo id com travamento por versao e estampa a data ao homologar", async () => {
    const { spy } = montar();
    await abrirEdicao("Alfa Cargas");
    fireEvent.click(screen.getByText("homologar"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "Atualizado!",
      }),
    );
    const upd = chamou("update")[0];
    expect(upd.args[0]).toMatchObject({
      homologada: true,
      score_performance: 70,
      prazo_medio_dias: 5,
      api_disponivel: true,
    });
    expect((upd.args[0] as Estado).data_homologacao).toMatch(
      /^\d{4}-\d{2}-\d{2}T/,
    );
    expect(upd.args[1]).toEqual({ count: "exact" });
    expect(chamou("eq").map((c) => c.args)).toEqual(
      expect.arrayContaining([
        ["id", "t1"],
        ["version", 3],
      ]),
    );
    expect(spy).toHaveBeenCalledWith({ queryKey: ["transportadoras-list"] });
    await waitFor(() => expect(busca()).toBe(""));
  });

  it("versao nula (linha antiga) atualiza so pelo id, sem filtro de versao", async () => {
    montar();
    await abrirEdicao("Beta Fretes");
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "Atualizado!",
      }),
    );
    expect(chamou("eq").map((c) => c.args)).toContainEqual(["id", "t2"]);
    expect(chamou("eq").some((c) => c.args[0] === "version")).toBe(false);
  });

  it("conflito de versao (0 linhas) mostra o erro no dialogo e avisa", async () => {
    h.escrita = { error: null, count: 0 };
    montar();
    await abrirEdicao("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() =>
      toastDestrutivo("Não foi possível atualizar a transportadora"),
    );
    expect(
      await screen.findByText("Não foi possível salvar a transportadora"),
    ).toBeInTheDocument();
    expect(screen.getByText("Editar Transportadora")).toBeInTheDocument();
  });

  it("erro do banco ao atualizar avisa e o botao de tentar de novo reenvia", async () => {
    h.escrita = { error: new Error("falha qualquer"), count: null };
    montar();
    await abrirEdicao("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() => expect(chamou("update")).toHaveLength(1));
    const alerta = await screen.findByRole("alert");
    fireEvent.click(within(alerta).getByRole("button"));
    await waitFor(() => expect(chamou("update")).toHaveLength(2));
  });

  it("Cancelar fecha a edicao", async () => {
    montar();
    await abrirEdicao("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(screen.queryByText("Editar Transportadora")).toBeNull(),
    );
    expect(chamou("update")).toHaveLength(0);
  });

  it("link direto ?transportadora=editar abre o dialogo de edicao", async () => {
    montar("/?transportadora=editar");
    expect(
      await screen.findByText("Editar Transportadora"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("selecionada")).toHaveTextContent("nenhuma");
  });

  it("salvar sem transportadora selecionada nao avisa sucesso, nao grava e mantem o dialogo", async () => {
    montar("/?transportadora=editar");
    await screen.findByText("Editar Transportadora");
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));
    await waitFor(() =>
      toastDestrutivo("Não foi possível atualizar a transportadora"),
    );
    expect(h.toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ description: "Atualizado!" }),
    );
    expect(chamou("update")).toHaveLength(0);
    expect(screen.getByText("Editar Transportadora")).toBeInTheDocument();
    expect(busca()).toBe("?transportadora=editar");
  });
});
