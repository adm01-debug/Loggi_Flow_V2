import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => {
  // o store do Melhor Envio le o sessionStorage ao carregar o modulo
  window.sessionStorage.setItem("me-available", "true");
  return {
    invoke: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    flags: { flags: [] as unknown[], isLoading: false },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import { setMeAvailable } from "@/hooks/logistics/melhorEnvioStore";

function acoesChamadas(): string[] {
  return mocks.invoke.mock.calls.map((c) => c[1].body.action as string);
}

function chamadasDe(acao: string) {
  return mocks.invoke.mock.calls.filter((c) => c[1].body.action === acao);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.flags = { flags: [], isLoading: false };
  setMeAvailable(true);
  mocks.invoke.mockImplementation(
    async (_fn: string, opcoes: { body: { action: string } }) => ({
      data: { ok: true, action: opcoes.body.action },
      error: null,
    }),
  );
});

describe("useMelhorEnvio consultas automaticas", () => {
  it("dispara o health check e carrega as listas quando disponivel", async () => {
    const { result } = renderHookWithQuery(() => useMelhorEnvio());

    await waitFor(() =>
      expect(result.current.saldoUsuario.isSuccess).toBe(true),
    );
    await waitFor(() =>
      expect(result.current.listarTransportadoras.isSuccess).toBe(true),
    );

    expect(result.current.meAvailable).toBe(true);
    expect(result.current.integracaoAtiva).toBe(true);
    const acoes = acoesChamadas();
    for (const esperada of [
      "infoUsuario",
      "listarCarrinho",
      "listarEtiquetas",
      "listarTransportadoras",
      "listarServicos",
      "enderecosUsuario",
      "saldoUsuario",
      "listarLojas",
    ]) {
      expect(acoes).toContain(esperada);
    }
    expect(mocks.invoke).toHaveBeenCalledWith("melhor-envio-api", {
      body: { action: "listarEtiquetas", params: { per_page: "50" } },
    });
    expect(chamadasDe("infoUsuario")[0][1].body.params).toEqual({});
  });

  it("falha no health check marca a integracao como indisponivel e persiste na sessao", async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: { message: "edge fora do ar" },
    });
    const { result } = renderHookWithQuery(() => useMelhorEnvio());

    await waitFor(() => expect(result.current.meAvailable).toBe(false));
    expect(window.sessionStorage.getItem("me-available")).toBe("false");
    expect(chamadasDe("infoUsuario").length).toBeGreaterThanOrEqual(1);
  });

  it("token nao configurado no servidor desliga a integracao com mensagem clara", async () => {
    mocks.invoke.mockResolvedValue({
      data: { error: "MELHOR_ENVIO_TOKEN not configured" },
      error: null,
    });
    const { result } = renderHookWithQuery(() => useMelhorEnvio());

    await waitFor(() => expect(result.current.meAvailable).toBe(false));
    await expect(
      result.current.exibirItemCarrinho.mutateAsync("x"),
    ).rejects.toThrow("Melhor Envio indisponível: token não configurado");
  });

  it("flag desligada impede health check e consultas", async () => {
    mocks.flags = {
      flags: [{ key: "melhor_envio_enabled", is_enabled: false }],
      isLoading: false,
    };
    const { result } = renderHookWithQuery(() => useMelhorEnvio());
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.integracaoAtiva).toBe(false);
    expect(result.current.meAvailable).toBe(false);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});

type Caso = {
  nome: keyof ReturnType<typeof useMelhorEnvio>;
  entrada: unknown;
  acao: string;
  params: Record<string, unknown>;
  sucesso?: string;
  erro?: string;
};

const casos: Caso[] = [
  {
    nome: "calcularFrete",
    entrada: { from: { postal_code: "1" }, to: { postal_code: "2" } },
    acao: "calcularFrete",
    params: { from: { postal_code: "1" }, to: { postal_code: "2" } },
    erro: "Erro na cotação: ",
  },
  {
    nome: "inserirCarrinho",
    entrada: { servico: 1 },
    acao: "inserirCarrinho",
    params: { servico: 1 },
    sucesso: "Frete adicionado ao carrinho!",
    erro: "Erro ao inserir no carrinho: ",
  },
  {
    nome: "inserirLogisticaReversa",
    entrada: { r: 1 },
    acao: "inserirLogisticaReversa",
    params: { r: 1 },
    sucesso: "Logística reversa adicionada!",
    erro: "Erro: ",
  },
  {
    nome: "exibirItemCarrinho",
    entrada: "i1",
    acao: "exibirItemCarrinho",
    params: { id: "i1" },
  },
  {
    nome: "removerItemCarrinho",
    entrada: "i1",
    acao: "removerItemCarrinho",
    params: { id: "i1" },
    sucesso: "Item removido do carrinho!",
    erro: "Erro: ",
  },
  {
    nome: "comprarFretes",
    entrada: { orders: ["o1", "o2"], valor: 80.5 },
    acao: "comprarFretes",
    params: { orders: ["o1", "o2"], valor: 80.5 },
    sucesso: "Fretes comprados com sucesso!",
    erro: "Erro na compra: ",
  },
  {
    nome: "gerarEtiquetas",
    entrada: ["o1"],
    acao: "gerarEtiquetas",
    params: { orders: ["o1"] },
    sucesso: "Etiquetas geradas!",
    erro: "Erro: ",
  },
  {
    nome: "imprimirEtiquetas",
    entrada: { orders: ["o1"], mode: "private" },
    acao: "imprimirEtiquetas",
    params: { orders: ["o1"], mode: "private" },
    erro: "Erro: ",
  },
  {
    nome: "imprimirEtiquetasArquivo",
    entrada: "e1",
    acao: "imprimirEtiquetasArquivo",
    params: { id: "e1" },
  },
  {
    nome: "preVisualizarEtiquetas",
    entrada: ["o1"],
    acao: "preVisualizarEtiquetas",
    params: { orders: ["o1"] },
  },
  {
    nome: "pesquisarEtiqueta",
    entrada: { q: "abc", status: "posted" },
    acao: "pesquisarEtiqueta",
    params: { q: "abc", status: "posted" },
  },
  {
    nome: "infoEtiqueta",
    entrada: "e1",
    acao: "infoEtiqueta",
    params: { id: "e1" },
  },
  {
    nome: "verificarCancelamento",
    entrada: ["o1"],
    acao: "verificarCancelamento",
    params: { orders: ["o1"] },
  },
  {
    nome: "cancelarEtiquetas",
    entrada: { orders: ["o1"], description: "erro de endereco" },
    acao: "cancelarEtiquetas",
    params: { orders: ["o1"], description: "erro de endereco" },
    sucesso: "Etiqueta(s) cancelada(s)!",
    erro: "Erro: ",
  },
  {
    nome: "rastrearEnvios",
    entrada: ["o1"],
    acao: "rastrearEnvios",
    params: { orders: ["o1"] },
    erro: "Erro: ",
  },
  {
    nome: "infoTransportadora",
    entrada: "t1",
    acao: "infoTransportadora",
    params: { id: "t1" },
  },
  {
    nome: "infoServico",
    entrada: "s1",
    acao: "infoServico",
    params: { id: "s1" },
  },
  {
    nome: "listarAgencias",
    entrada: { company: "1", state: "SP" },
    acao: "listarAgencias",
    params: { company: "1", state: "SP" },
  },
  {
    nome: "infoAgencia",
    entrada: "a1",
    acao: "infoAgencia",
    params: { id: "a1" },
  },
  {
    nome: "inserirSaldo",
    entrada: { value: 50 },
    acao: "inserirSaldo",
    params: { value: 50 },
    sucesso: "Saldo adicionado!",
    erro: "Erro: ",
  },
  {
    nome: "cadastrarLoja",
    entrada: { name: "Loja" },
    acao: "cadastrarLoja",
    params: { name: "Loja" },
    sucesso: "Loja cadastrada!",
    erro: "Erro: ",
  },
  {
    nome: "visualizarLoja",
    entrada: "l1",
    acao: "visualizarLoja",
    params: { id: "l1" },
  },
  {
    nome: "cadastrarEnderecoLoja",
    entrada: { company_id: "l1", address: { cep: "1" } },
    acao: "cadastrarEnderecoLoja",
    params: { company_id: "l1", address: { cep: "1" } },
    sucesso: "Endereço cadastrado!",
    erro: "Erro: ",
  },
  {
    nome: "listarEnderecosLoja",
    entrada: "l1",
    acao: "listarEnderecosLoja",
    params: { company_id: "l1" },
  },
  {
    nome: "cadastrarTelefonesLoja",
    entrada: { company_id: "l1", phones: { n: "1" } },
    acao: "cadastrarTelefonesLoja",
    params: { company_id: "l1", phones: { n: "1" } },
    sucesso: "Telefones cadastrados!",
    erro: "Erro: ",
  },
  {
    nome: "listarTelefonesLoja",
    entrada: "l1",
    acao: "listarTelefonesLoja",
    params: { company_id: "l1" },
  },
];

type Mutacao = { mutateAsync: (v: unknown) => Promise<unknown> };

describe("useMelhorEnvio mutacoes", () => {
  it.each(casos)("$nome envia a acao e os parametros certos", async (caso) => {
    const { result } = renderHookWithQuery(() => useMelhorEnvio());
    const mutacao = result.current[caso.nome] as unknown as Mutacao;
    mocks.invoke.mockClear();

    await act(async () => {
      await mutacao.mutateAsync(caso.entrada);
    });

    const chamadas = chamadasDe(caso.acao);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0][0]).toBe("melhor-envio-api");
    expect(chamadas[0][1].body.params).toEqual(caso.params);
    if (caso.sucesso) {
      expect(mocks.toastSuccess).toHaveBeenCalledWith(caso.sucesso);
    } else {
      expect(mocks.toastSuccess).not.toHaveBeenCalled();
    }
  });

  it.each(casos.filter((c) => c.erro))(
    "$nome mostra toast de erro quando a API recusa",
    async (caso) => {
      const { result } = renderHookWithQuery(() => useMelhorEnvio());
      const mutacao = result.current[caso.nome] as unknown as Mutacao;
      await waitFor(() =>
        expect(result.current.listarLojas.isSuccess).toBe(true),
      );
      mocks.invoke.mockResolvedValue({
        data: { error: "saldo insuficiente" },
        error: null,
      });

      await act(async () => {
        await mutacao.mutateAsync(caso.entrada).catch(() => undefined);
      });

      expect(mocks.toastError).toHaveBeenCalledWith(
        `${caso.erro}saldo insuficiente`,
      );
      expect(mocks.toastSuccess).not.toHaveBeenCalled();
    },
  );
});
