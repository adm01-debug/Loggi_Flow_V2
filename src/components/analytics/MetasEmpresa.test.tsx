import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import {
  METAS_PADRAO,
  type useMetasEmpresa,
} from "@/hooks/analytics/useMetasEmpresa";
import { MetasEmpresaAviso, MetasEmpresaDialog } from "./MetasEmpresa";

type Dados = ReturnType<typeof useMetasEmpresa>;

const salvar = vi.fn();
const remover = vi.fn();
const recarregar = vi.fn();

function dados(extra: Record<string, unknown> = {}): Dados {
  return {
    metas: { ...METAS_PADRAO, otif: 97 },
    cadastradas: { otif: 97 },
    podeEditar: true,
    indisponivel: false,
    vazio: false,
    isLoading: false,
    isError: false,
    recarregar,
    salvar: { mutate: salvar, reset: vi.fn(), error: null, isPending: false },
    remover: { mutate: remover, reset: vi.fn(), error: null, isPending: false },
    ...extra,
  } as unknown as Dados;
}

function abrir(extra?: Record<string, unknown>) {
  render(
    <ConfirmProvider>
      <MetasEmpresaDialog dados={dados(extra)} />
    </ConfirmProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Metas da empresa" }));
}

const campo = (rotulo: string) => screen.getByLabelText(rotulo);
const enviar = () =>
  fireEvent.click(screen.getByRole("button", { name: "Salvar metas" }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MetasEmpresaDialog", () => {
  it("nao aparece para quem nao e admin", () => {
    render(
      <ConfirmProvider>
        <MetasEmpresaDialog dados={dados({ podeEditar: false })} />
      </ConfirmProvider>,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("envia so o que mudou", () => {
    abrir();
    expect(campo("OTIF mínimo (%)")).toHaveValue(97);
    expect(campo("Incidentes máximos (%)")).toHaveValue(null);

    fireEvent.change(campo("Incidentes máximos (%)"), {
      target: { value: "2.5" },
    });
    enviar();

    expect(salvar).toHaveBeenCalledWith({ incidentes: 2.5 }, expect.anything());
  });

  it.each([
    ["OTIF mínimo (%)", "101", "informe um valor entre 0 e 100"],
    ["Incidentes máximos (%)", "-1", "informe um valor entre 0 e 100"],
    ["OTIF mínimo (%)", "", "use o botão Remover"],
    ["OTIF mínimo (%)", "97", "Nenhuma meta foi alterada"],
  ])("recusa %s = '%s'", (rotulo, valor, mensagem) => {
    abrir();
    fireEvent.change(campo(rotulo), { target: { value: valor } });
    enviar();

    expect(screen.getByRole("alert")).toHaveTextContent(mensagem);
    expect(salvar).not.toHaveBeenCalled();
  });

  it("recusa numero invalido em vez de ignorar o campo", () => {
    abrir();
    // O navegador entrega "" quando o texto do campo nao e um numero.
    Object.defineProperty(campo("Incidentes máximos (%)"), "validity", {
      value: { badInput: true },
    });
    fireEvent.change(campo("OTIF mínimo (%)"), { target: { value: "98" } });
    enviar();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "informe um valor entre 0 e 100",
    );
    expect(salvar).not.toHaveBeenCalled();
  });

  it("mostra a falha de gravacao mantendo o formulario", () => {
    abrir({
      salvar: {
        mutate: salvar,
        reset: vi.fn(),
        error: new Error("new row violates row-level security policy"),
        isPending: false,
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível");
    expect(campo("OTIF mínimo (%)")).toHaveValue(97);
  });

  it("remove somente depois da confirmacao", async () => {
    abrir();
    const lixeira = () =>
      screen.getByRole("button", { name: "Remover meta: OTIF mínimo (%)" });
    expect(
      screen.queryByRole("button", {
        name: "Remover meta: Incidentes máximos (%)",
      }),
    ).toBeNull();

    fireEvent.click(lixeira());
    fireEvent.click(
      await screen.findByRole("button", { name: "Cancelar", hidden: false }),
    );
    expect(remover).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(lixeira());
    fireEvent.click(await screen.findByRole("button", { name: "Remover" }));

    await waitFor(() =>
      expect(remover).toHaveBeenCalledWith("otif", expect.anything()),
    );
  });
});

describe("MetasEmpresaAviso", () => {
  it("avisa quando a atualizacao do banco ainda nao foi aplicada", () => {
    render(<MetasEmpresaAviso dados={dados({ indisponivel: true })} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "falta a atualização do banco de dados",
    );
  });

  it("avisa quando nao ha meta cadastrada", () => {
    render(<MetasEmpresaAviso dados={dados({ vazio: true })} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Nenhuma meta da empresa cadastrada",
    );
  });

  it("mostra erro com nova tentativa", () => {
    render(<MetasEmpresaAviso dados={dados({ isError: true })} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(recarregar).toHaveBeenCalled();
  });

  it("nao mostra nada quando as metas carregaram", () => {
    const { container } = render(<MetasEmpresaAviso dados={dados()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
