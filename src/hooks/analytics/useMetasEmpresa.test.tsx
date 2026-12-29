import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { METAS_PADRAO, useMetasEmpresa } from "./useMetasEmpresa";

const banco = vi.hoisted(() => ({
  leitura: { data: [] as unknown, error: null as unknown },
  escrita: { error: null as unknown, count: 1 },
  chamadas: [] as { op: string; args: unknown[] }[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      let escrita = false;
      const cadeia: Record<string, unknown> = {
        then: (ok: (v: unknown) => unknown, falha: () => unknown) =>
          Promise.resolve(escrita ? banco.escrita : banco.leitura).then(
            ok,
            falha,
          ),
      };
      for (const op of [
        "select",
        "is",
        "eq",
        "order",
        "limit",
        "upsert",
        "update",
        "delete",
      ]) {
        cadeia[op] = (...args: unknown[]) => {
          if (["upsert", "update", "delete"].includes(op)) escrita = true;
          banco.chamadas.push({ op: `${tabela}.${op}`, args });
          return cadeia;
        };
      }
      return cadeia;
    },
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isAdmin: true }),
}));

const chamada = (op: string) => banco.chamadas.find((c) => c.op === op);

async function montar() {
  const { result } = renderHookWithQuery(() => useMetasEmpresa());
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  return result;
}

beforeEach(() => {
  banco.leitura = { data: [], error: null };
  banco.escrita = { error: null, count: 1 };
  banco.chamadas = [];
});

describe("useMetasEmpresa", () => {
  it("le so as metas ativas e completa o resto com o padrao", async () => {
    banco.leitura.data = [
      { indicador: "otif", valor: "97.5" },
      { indicador: "desconhecido", valor: 3 },
    ];
    const result = await montar();

    expect(result.current.metas).toEqual({ ...METAS_PADRAO, otif: 97.5 });
    expect(result.current.cadastradas).toEqual({ otif: 97.5 });
    expect(result.current.vazio).toBe(false);
    expect(result.current.podeEditar).toBe(true);
    expect(chamada("metas_empresa.is")?.args).toEqual(["deleted_at", null]);
  });

  it("sem meta cadastrada: vazio e valores padrao", async () => {
    const result = await montar();

    expect(result.current.vazio).toBe(true);
    expect(result.current.indisponivel).toBe(false);
    expect(result.current.metas).toEqual(METAS_PADRAO);
  });

  it.each(["PGRST205", "42P01"])(
    "tabela ausente (%s) vira indisponivel, sem erro",
    async (code) => {
      banco.leitura = { data: null, error: { code, message: "sem tabela" } };
      const result = await montar();

      expect(result.current.indisponivel).toBe(true);
      expect(result.current.isError).toBe(false);
      expect(result.current.metas).toEqual(METAS_PADRAO);
    },
  );

  it("outra falha de leitura aparece como erro", async () => {
    banco.leitura = { data: null, error: { code: "500", message: "caiu" } };
    const result = await montar();

    expect(result.current.isError).toBe(true);
    expect(result.current.indisponivel).toBe(false);
    expect(result.current.metas).toEqual(METAS_PADRAO);
  });

  it("falha ao atualizar mantem as metas carregadas, sem avisar padrao", async () => {
    banco.leitura.data = [{ indicador: "otif", valor: 97 }];
    const result = await montar();

    banco.leitura = { data: null, error: { code: "500", message: "caiu" } };
    await act(async () => {
      const releitura = await result.current.recarregar();
      expect(releitura.isError).toBe(true);
      // O react-query avisa a tela num macrotask posterior.
      await new Promise((pronto) => setTimeout(pronto, 10));
    });

    expect(result.current.isError).toBe(false);
    expect(result.current.metas.otif).toBe(97);
  });

  it("salvar faz upsert por indicador e reativa meta removida", async () => {
    const result = await montar();

    await act(() =>
      result.current.salvar.mutateAsync({ incidentes: 2, divergencia: 0 }),
    );

    expect(chamada("metas_empresa.upsert")?.args).toEqual([
      [
        { indicador: "incidentes", valor: 2, deleted_at: null },
        { indicador: "divergencia", valor: 0, deleted_at: null },
      ],
      { onConflict: "indicador" },
    ]);
  });

  it("salvar recusado pelo banco (nao admin) rejeita", async () => {
    banco.escrita.error = { code: "42501", message: "row-level security" };
    const result = await montar();

    await expect(
      act(() => result.current.salvar.mutateAsync({ otif: 99 })),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("remover e exclusao logica: update de deleted_at, nunca delete", async () => {
    const result = await montar();

    await act(() => result.current.remover.mutateAsync("otif"));

    const update = chamada("metas_empresa.update");
    expect(update?.args[0]).toEqual({ deleted_at: expect.any(String) });
    expect(update?.args[1]).toEqual({ count: "exact" });
    expect(chamada("metas_empresa.eq")?.args).toEqual(["indicador", "otif"]);
    expect(chamada("metas_empresa.delete")).toBeUndefined();
  });

  it("remover sem afetar linha (RLS) e falha, nao sucesso", async () => {
    banco.escrita.count = 0;
    const result = await montar();

    await expect(
      act(() => result.current.remover.mutateAsync("otif")),
    ).rejects.toThrow("nada foi alterado");
    // Rele o banco para a tela nao continuar mostrando a meta.
    expect(
      banco.chamadas.filter((c) => c.op === "metas_empresa.select"),
    ).toHaveLength(2);
  });
});
