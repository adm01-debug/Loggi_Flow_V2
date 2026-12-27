import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { withQuery } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import CadastrosCotacao from "./CadastrosCotacao";

const { estado } = vi.hoisted(() => ({
  estado: {
    linhas: {},
    erroLeitura: null,
    escrita: { error: null, count: 1 },
    chamadas: [],
  } as import("@/test/supabaseCadastros").EstadoCadastros,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseCadastros } = await import("@/test/supabaseCadastros");
  return { supabase: criarSupabaseCadastros(estado) };
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: ReactNode;
  }) => (
    <select
      aria-label="UF"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="">Selecione</option>
      {children}
    </select>
  ),
  SelectContent: ({ children }: { children?: ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

const ORIGEM = {
  id: "o-1",
  nome: "Galpão SP",
  uf: "SP",
  cep: "01310100",
  cnpj: "11222333000181",
};
const CAIXA = {
  id: "c-1",
  nome: "Caixa P",
  comprimento_cm: 20,
  largura_cm: 15,
  altura_cm: 10,
  peso_kg: null,
  itens_por_caixa: 12,
};

const abrirTela = () =>
  render(
    <ConfirmProvider>
      <CadastrosCotacao />
    </ConfirmProvider>,
    { wrapper: withQuery() },
  );

const digitar = (rotulo: RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), {
    target: { value: valor },
  });

const chamadas = (metodo: string) =>
  estado.chamadas.filter((c) => c.metodo === metodo);

beforeEach(() => {
  estado.linhas = {};
  estado.erroLeitura = null;
  estado.escrita = { error: null, count: 1 };
  estado.chamadas = [];
});

describe("Origens e Caixas (admin)", () => {
  it("mostra o carregamento e depois os dois cadastros vazios", async () => {
    abrirTela();
    expect(screen.getAllByText("Carregando…")).toHaveLength(2);
    expect(await screen.findAllByText("Nada cadastrado")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: /Nova origem/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Nova caixa/ }),
    ).toBeInTheDocument();
  });

  it("sem a migration, explica e não oferece cadastrar", async () => {
    estado.erroLeitura = { code: "PGRST205", message: "not found" };
    abrirTela();
    expect(
      await screen.findAllByText("Cadastro ainda não ativado no banco"),
    ).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Nov[ao]/ })).toBeNull();
  });

  it("falha de leitura mostra erro com nova tentativa", async () => {
    estado.erroLeitura = { code: "XX000", message: "falhou" };
    abrirTela();
    expect(
      await screen.findByText("Não foi possível ler: Origens de despacho"),
    ).toBeInTheDocument();
    estado.erroLeitura = null;
    for (const botao of screen.getAllByRole("button", {
      name: /Tentar/i,
    })) {
      fireEvent.click(botao);
    }
    expect(await screen.findAllByText("Nada cadastrado")).toHaveLength(2);
  });

  it("valida a origem antes de gravar e grava só dígitos", async () => {
    abrirTela();
    fireEvent.click(await screen.findByRole("button", { name: /Nova origem/ }));
    const janela = screen.getByRole("dialog");
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe o nome da origem")).toBeInTheDocument();
    expect(screen.getByText("CEP deve ter 8 dígitos")).toBeInTheDocument();
    expect(chamadas("insert")).toHaveLength(0);

    digitar(/^Nome$/, "Galpão SP");
    fireEvent.change(within(janela).getByRole("combobox"), {
      target: { value: "SP" },
    });
    digitar(/^CEP$/, "01310100");
    digitar(/CNPJ do remetente/, "11222333000181");
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(chamadas("insert")).toHaveLength(1));
    expect(chamadas("insert")[0].args[0]).toEqual({
      nome: "Galpão SP",
      uf: "SP",
      cep: "01310100",
      cnpj: "11222333000181",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("cadastra uma caixa", async () => {
    abrirTela();
    fireEvent.click(await screen.findByRole("button", { name: /Nova caixa/ }));
    digitar(/^Nome$/, "Caixa M");
    digitar(/^Comprimento/, "30");
    digitar(/^Largura/, "20,5");
    digitar(/^Altura/, "15");
    digitar(/^Peso da caixa/, "2,5");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(chamadas("insert")).toHaveLength(1));
    expect(chamadas("insert")[0]).toMatchObject({
      tabela: "caixas_padrao",
      args: [
        {
          nome: "Caixa M",
          comprimento_cm: 30,
          largura_cm: 20.5,
          altura_cm: 15,
          peso_kg: 2.5,
          itens_por_caixa: null,
        },
      ],
    });
  });

  it("edita a caixa já preenchida", async () => {
    estado.linhas = { caixas_padrao: [CAIXA] };
    abrirTela();
    fireEvent.click(
      await screen.findByRole("button", { name: "Editar Caixa P" }),
    );
    expect(screen.getByLabelText(/^Comprimento/)).toHaveValue("20");
    digitar(/^Altura/, "11");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(chamadas("update")).toHaveLength(1));
    expect(chamadas("update")[0].args[0]).toMatchObject({ altura_cm: 11 });
    expect(chamadas("eq")[0].args).toEqual(["id", "c-1"]);
  });

  it("só exclui depois da confirmação", async () => {
    estado.linhas = { origens_despacho: [ORIGEM] };
    abrirTela();
    fireEvent.click(
      await screen.findByRole("button", { name: "Excluir Galpão SP" }),
    );
    expect(chamadas("update")).toHaveLength(0);
    fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(chamadas("update")).toHaveLength(1));
    expect(chamadas("update")[0].args[0]).toHaveProperty("deleted_at");
    expect(chamadas("delete")).toHaveLength(0);
  });
});
