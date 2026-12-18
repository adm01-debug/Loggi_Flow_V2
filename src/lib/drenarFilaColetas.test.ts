import { beforeEach, describe, expect, it } from "vitest";
import { drenarFila, type ClienteDaFila } from "./drenarFila";
import { enfileirar, lerFila } from "./filaPendencias";

/**
 * A fila sem conexão só aceitava `ocorrencias`: uma conferência de coleta
 * guardada no aparelho ficaria presa para sempre, contada como falha a cada
 * reconexão. Aqui a tabela entra na lista — e com ela o travamento otimista,
 * porque reenviar uma conferência sobre manifesto que mudou é pior que não
 * reenviar.
 */
function clienteFalso(
  resposta: { error: { message?: string } | null; count?: number | null } = {
    error: null,
    count: 1,
  },
) {
  const chamadas: string[] = [];
  type FiltroFake = PromiseLike<typeof resposta> & {
    eq(coluna: string, valor: string | number): FiltroFake;
  };
  const filtro: FiltroFake = {
    then: (onfulfilled, onrejected) =>
      Promise.resolve(resposta).then(onfulfilled, onrejected),
    eq: (coluna: string, valor: string | number) => {
      chamadas.push(`eq:${coluna}=${valor}`);
      return filtro;
    },
  };
  const cliente: ClienteDaFila = {
    from: (tabela: string) => ({
      insert: (dados: Record<string, unknown>) => {
        chamadas.push(`insert:${tabela}:${JSON.stringify(dados)}`);
        return Promise.resolve(resposta);
      },
      update: (dados: Record<string, unknown>, opcoes?: { count: "exact" }) => {
        chamadas.push(
          `update:${tabela}:${JSON.stringify(dados)}:${opcoes?.count ?? "sem-count"}`,
        );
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

const CONFERENCIA = {
  id: "c-1",
  qtd_recebida: 4,
  peso_efetivo: 10,
  status: "conferencia_ok",
};

describe("reenvio da conferência de coleta feita sem sinal", () => {
  beforeEach(() => localStorage.clear());

  it("coletas entrou na lista de tabelas reenviáveis", async () => {
    enfileirar("update", "coletas", CONFERENCIA);
    const { cliente, chamadas } = clienteFalso();

    const resumo = await drenarFila(cliente);

    expect(resumo).toEqual({ enviadas: 1, falhas: 0, restantes: 0 });
    expect(chamadas[0]).toContain("update:coletas:");
    expect(lerFila()).toEqual([]);
  });

  it("com guarda de versão, filtra pela versão lida e exige linha afetada", async () => {
    enfileirar("update", "coletas", CONFERENCIA, {
      coluna: "version",
      valor: 3,
    });
    const { cliente, chamadas } = clienteFalso({ error: null, count: 1 });

    const resumo = await drenarFila(cliente);

    expect(resumo.enviadas).toBe(1);
    expect(chamadas[0]).toContain(":exact");
    expect(chamadas).toContain("eq:id=c-1");
    expect(chamadas).toContain("eq:version=3");
  });

  it("manifesto alterado (zero linhas) falha de propósito e fica em /pendencias", async () => {
    enfileirar("update", "coletas", CONFERENCIA, {
      coluna: "version",
      valor: 3,
    });
    // Servidor devolve sucesso sem ter gravado: o filtro da versão não casou.
    const { cliente } = clienteFalso({ error: null, count: 0 });

    const resumo = await drenarFila(cliente);

    expect(resumo).toEqual({ enviadas: 0, falhas: 1, restantes: 1 });
    expect(lerFila()).toHaveLength(1);
  });

  it("o id não vai no corpo do update, só no filtro", async () => {
    enfileirar("update", "coletas", CONFERENCIA, {
      coluna: "version",
      valor: 7,
    });
    const { cliente, chamadas } = clienteFalso();

    await drenarFila(cliente);

    expect(chamadas[0]).not.toContain('"id"');
    expect(chamadas[0]).toContain('"qtd_recebida":4');
  });

  it("sem guarda, o caminho antigo (ocorrências) segue sem count", async () => {
    enfileirar("update", "ocorrencias", { id: "o-1", resolvida: true });
    const { cliente, chamadas } = clienteFalso({ error: null, count: null });

    const resumo = await drenarFila(cliente);

    expect(resumo.enviadas).toBe(1);
    expect(chamadas[0]).toContain("sem-count");
    expect(chamadas).not.toContain("eq:version=3");
  });
});
