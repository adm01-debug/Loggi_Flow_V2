import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { makeQueryClient } from "@/test/renderWithQuery";
import { RewardItemManager } from "./RewardItemManager";

type Passo = [string, ...unknown[]];

const h = vi.hoisted(() => ({
  isAdmin: true,
  consultas: [] as { tabela: string; passos: Passo[] }[],
  resposta: (_tabela: string, _operacao: string) =>
    ({ error: null, count: 1 }) as {
      error: { message: string } | null;
      count: number | null;
    },
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

// Duplo que guarda a cadeia inteira (filtros inclusive) de cada consulta.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const passos: Passo[] = [];
      h.consultas.push({ tabela, passos });
      const cadeia: object = new Proxy(
        {},
        {
          get(_alvo, prop) {
            if (typeof prop === "symbol") return undefined;
            if (prop === "then") {
              return (ok: (v: unknown) => unknown) =>
                Promise.resolve(h.resposta(tabela, passos[0][0])).then(ok);
            }
            return (...args: unknown[]) => {
              passos.push([prop, ...args]);
              return cadeia;
            };
          },
        },
      );
      return cadeia;
    },
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: h.isAdmin }),
}));
vi.mock("sonner", () => ({
  toast: { success: h.toastSuccess, error: h.toastError },
}));

const ITEM = {
  id: "r1",
  name: "Café premium",
  description: "Um café",
  coins_cost: 100,
  category: "alimentacao",
  icon: "Coffee",
  rarity: "common",
  available: true,
  stock: 5 as number | null,
};
const DESATIVADO = { ...ITEM, available: false };

function renderizar(items = [ITEM]) {
  const client = makeQueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  const arvore = (lista: (typeof ITEM)[]) => (
    <QueryClientProvider client={client}>
      <ConfirmProvider>
        <RewardItemManager items={lista} />
      </ConfirmProvider>
    </QueryClientProvider>
  );
  const tela = render(arvore(items));
  return {
    spy,
    atualizarLista: (l: (typeof ITEM)[]) => tela.rerender(arvore(l)),
  };
}

const digitar = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
const clicar = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const passosDe = (operacao: string) =>
  h.consultas.find((c) => c.passos[0][0] === operacao)?.passos;

beforeEach(() => {
  h.isAdmin = true;
  h.consultas.length = 0;
  h.resposta = () => ({ error: null, count: 1 });
  h.toastSuccess.mockReset();
  h.toastError.mockReset();
});

describe("RewardItemManager — acesso e estados", () => {
  it("não admin não vê o cadastro", () => {
    h.isAdmin = false;
    renderizar();
    expect(screen.getByText(/Apenas administradores/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lista vazia mostra o estado vazio com o botão de cadastro", () => {
    renderizar([]);
    expect(screen.getByText("Nenhum prêmio cadastrado")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Novo prêmio" }),
    ).toBeInTheDocument();
  });
});

describe("RewardItemManager — cadastro e edição", () => {
  it("cria o prêmio com estoque vazio gravado como sem limite", async () => {
    const { spy } = renderizar([]);
    clicar("Novo prêmio");
    digitar("Nome", "  Caneca  ");
    digitar("Descrição", "Caneca da frota");
    digitar("Preço (moedas)", "250");
    clicar("Salvar");
    await waitFor(() =>
      expect(h.toastSuccess).toHaveBeenCalledWith("Prêmio cadastrado"),
    );
    expect(passosDe("insert")?.[0][1]).toEqual({
      name: "Caneca",
      description: "Caneca da frota",
      coins_cost: 250,
      stock: null,
      category: "geral",
      icon: "Gift",
      rarity: "common",
      available: true,
    });
    const chaves = spy.mock.calls.map((c) => c[0]?.queryKey);
    expect(chaves).toEqual(
      expect.arrayContaining([["reward-items"], ["reward_items"]]),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("valida os campos obrigatórios e não chama o banco", () => {
    renderizar([]);
    clicar("Novo prêmio");
    digitar("Preço (moedas)", "-1");
    digitar("Estoque", "1.5");
    clicar("Salvar");
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "Informe o nome.",
      "Informe a descrição.",
      "Informe um número inteiro, 0 ou mais.",
      "Informe um número inteiro, ou deixe vazio.",
    ]);
    expect(h.consultas).toHaveLength(0);
  });

  it("estoque que não é número não vira estoque sem limite", () => {
    renderizar();
    clicar("Editar Café premium");
    digitar("Estoque", "dez");
    clicar("Salvar");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Informe um número inteiro, ou deixe vazio.",
    );
    expect(h.consultas).toHaveLength(0);
  });

  it("erro do banco no cadastro aparece e o formulário continua aberto", async () => {
    h.resposta = () => ({
      error: { message: "new row violates row-level security policy" },
      count: null,
    });
    renderizar([]);
    clicar("Novo prêmio");
    digitar("Nome", "Caneca");
    digitar("Descrição", "Caneca");
    clicar("Salvar");
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        expect.stringContaining("não tem permissão"),
      ),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("edição envia só o que mudou, mesmo que um resgate chegue no meio", async () => {
    const { atualizarLista } = renderizar();
    clicar("Editar Café premium");
    atualizarLista([{ ...ITEM, stock: 4 }]);
    digitar("Nome", "Café especial");
    clicar("Salvar");
    await waitFor(() =>
      expect(h.toastSuccess).toHaveBeenCalledWith("Prêmio atualizado"),
    );
    expect(passosDe("update")).toEqual([
      ["update", { name: "Café especial" }, { count: "exact" }],
      ["eq", "id", "r1"],
    ]);
  });

  it("mudança de estoque só grava se o estoque ainda for o que foi lido", async () => {
    renderizar();
    clicar("Editar Café premium");
    digitar("Estoque", "20");
    clicar("Salvar");
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalled());
    expect(passosDe("update")).toEqual([
      ["update", { stock: 20 }, { count: "exact" }],
      ["eq", "id", "r1"],
      ["eq", "stock", 5],
    ]);
  });

  it("estoque antes sem limite é conferido com is null", async () => {
    renderizar([{ ...ITEM, stock: null }]);
    clicar("Editar Café premium");
    digitar("Estoque", "3");
    clicar("Salvar");
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalled());
    expect(passosDe("update")).toContainEqual(["is", "stock", null]);
  });

  it("salvar sem mudança fecha sem escrever no banco", async () => {
    renderizar();
    clicar("Editar Café premium");
    clicar("Salvar");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(h.consultas).toHaveLength(0);
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });

  it("zero linhas na edição vira erro, não sucesso", async () => {
    h.resposta = () => ({ error: null, count: 0 });
    renderizar();
    clicar("Editar Café premium");
    digitar("Nome", "Outro");
    clicar("Salvar");
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        expect.stringContaining("nada foi alterado"),
      ),
    );
    expect(h.toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("RewardItemManager — desativar, reativar e excluir", () => {
  it("Desativar e Reativar gravam só a disponibilidade", async () => {
    const { atualizarLista } = renderizar();
    expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
    clicar("Desativar Café premium");
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledTimes(1));
    expect(passosDe("update")?.[0][1]).toEqual({ available: false });
    h.consultas.length = 0;
    atualizarLista([DESATIVADO]);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Reativar Café premium" }),
      ).toBeEnabled(),
    );
    clicar("Reativar Café premium");
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledTimes(2));
    expect(passosDe("update")?.[0][1]).toEqual({ available: true });
  });

  it("excluir pede confirmação e apaga só item desativado sem resgate", async () => {
    h.resposta = (tabela) => ({
      error: null,
      count: tabela === "reward_purchases" ? 0 : 1,
    });
    renderizar([DESATIVADO]);
    clicar("Excluir Café premium");
    expect(screen.getByText("Confirmar exclusão")).toBeInTheDocument();
    expect(h.consultas).toHaveLength(0);
    clicar("Excluir");
    await waitFor(() =>
      expect(h.toastSuccess).toHaveBeenCalledWith("Prêmio excluído"),
    );
    expect(passosDe("delete")).toEqual([
      ["delete", { count: "exact" }],
      ["eq", "id", "r1"],
      ["eq", "available", false],
    ]);
  });

  it("prêmio já resgatado não é apagado", async () => {
    renderizar([DESATIVADO]);
    clicar("Excluir Café premium");
    clicar("Excluir");
    // Sem o "Tente de novo" genérico: repetir não muda a recusa.
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        "Este prêmio já foi resgatado e excluí-lo apagaria o histórico. Deixe-o desativado.",
      ),
    );
    expect(passosDe("delete")).toBeUndefined();
  });

  it("zero linhas na exclusão vira erro", async () => {
    h.resposta = () => ({ error: null, count: 0 });
    renderizar([DESATIVADO]);
    clicar("Excluir Café premium");
    clicar("Excluir");
    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        expect.stringContaining("nada foi alterado"),
      ),
    );
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });
});
