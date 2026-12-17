import { beforeEach, describe, expect, it } from "vitest";
import { drenarFila, type ClienteDaFila } from "./drenarFila";
import { enfileirar, gravarFila, lerFila } from "./filaPendencias";

/** Cliente falso: registra as chamadas e devolve o erro que o teste mandar. */
function clienteFalso(erro: { message?: string } | null = null) {
  const chamadas: string[] = [];
  type FiltroFake = PromiseLike<{ error: { message?: string } | null }> & {
    eq(coluna: string, valor: string): FiltroFake;
  };
  const filtro: FiltroFake = {
    then: (onfulfilled, onrejected) =>
      Promise.resolve({ error: erro }).then(onfulfilled, onrejected),
    eq: (coluna: string, valor: string) => {
      chamadas.push(`eq:${coluna}=${valor}`);
      return filtro;
    },
  };
  const cliente: ClienteDaFila = {
    from: (tabela: string) => ({
      insert: (dados: Record<string, unknown>) => {
        chamadas.push(`insert:${tabela}:${JSON.stringify(dados)}`);
        return Promise.resolve({ error: erro });
      },
      update: (dados: Record<string, unknown>) => {
        chamadas.push(`update:${tabela}:${JSON.stringify(dados)}`);
        return filtro;
      },
      delete: () => {
        chamadas.push(`delete:${tabela}`);
        return filtro;
      },
    }),
  };
  return { cliente, chamadas };
}

describe("reenvio da fila sem conexao (REG-06/PWA-06)", () => {
  beforeEach(() => localStorage.clear());

  it("envia a ocorrencia criada offline e limpa o aparelho", async () => {
    enfileirar("create", "ocorrencias", {
      tipo_ocorrencia: "avaria",
      descricao: "caixa amassada",
    });
    const { cliente, chamadas } = clienteFalso();

    const resumo = await drenarFila(cliente);

    expect(resumo).toEqual({ enviadas: 1, falhas: 0, restantes: 0 });
    expect(chamadas[0]).toContain("insert:ocorrencias:");
    expect(lerFila()).toEqual([]);
  });

  it("mantem na fila quando o servidor recusa", async () => {
    enfileirar("create", "ocorrencias", { tipo_ocorrencia: "extravio" });
    const { cliente } = clienteFalso({ message: "sem permissao" });

    const resumo = await drenarFila(cliente);

    expect(resumo).toEqual({ enviadas: 0, falhas: 1, restantes: 1 });
    expect(lerFila()).toHaveLength(1);
  });

  it("nao escreve em tabela fora da lista fechada", async () => {
    gravarFila([
      {
        id: "x",
        type: "create",
        entity: "usuarios",
        data: { nome: "invasor" },
        timestamp: Date.now(),
      },
    ]);
    const { cliente, chamadas } = clienteFalso();

    const resumo = await drenarFila(cliente);

    expect(resumo.falhas).toBe(1);
    expect(chamadas).toEqual([]);
    expect(lerFila()).toHaveLength(1);
  });

  it("altera pelo id e nao manda o id no corpo", async () => {
    gravarFila([
      {
        id: "u1",
        type: "update",
        entity: "ocorrencias",
        data: { id: "oc-9", resolvida: true },
        timestamp: Date.now(),
      },
    ]);
    const { cliente, chamadas } = clienteFalso();

    const resumo = await drenarFila(cliente);

    expect(resumo.enviadas).toBe(1);
    expect(chamadas).toEqual([
      'update:ocorrencias:{"resolvida":true}',
      "eq:id=oc-9",
    ]);
  });
});