import { StrictMode } from "react";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NewDeviceDetector } from "./NewDeviceDetector";

type Linha = Record<string, unknown> & { id: string };

const banco = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  proximoId: 1,
  falhar: false,
  escritas: 0,
}));
const toastErro = vi.hoisted(() => vi.fn());
const usuario = vi.hoisted(() => ({
  atual: { id: "u1" } as { id: string } | null,
}));

vi.mock("sonner", () => ({ toast: { error: toastErro, success: vi.fn() } }));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: usuario.atual }),
}));
vi.mock("@/hooks/auth/useNewDeviceDetection", () => ({
  useNewDeviceDetection: () => undefined,
}));
vi.mock("@/integrations/supabase/client", () => {
  function consulta() {
    let operacao = "select";
    let valores: Record<string, unknown> = {};
    const filtros: ((linha: Record<string, unknown>) => boolean)[] = [];

    const executar = () => {
      if (banco.falhar) return { data: null, error: new Error("sem rede") };
      banco.escritas += 1;
      if (operacao === "insert") {
        const linha = { ...valores, id: `linha-${banco.proximoId++}` };
        banco.linhas.push(linha);
        return { data: linha, error: null };
      }
      const casadas = banco.linhas.filter((l) => filtros.every((f) => f(l)));
      casadas.forEach((l) => Object.assign(l, valores));
      return { data: casadas[0] ?? null, error: null };
    };

    const q = {
      insert: (v: Record<string, unknown>) => {
        operacao = "insert";
        valores = v;
        return q;
      },
      update: (v: Record<string, unknown>) => {
        operacao = "update";
        valores = v;
        return q;
      },
      eq: (coluna: string, valor: unknown) => {
        filtros.push((l) => l[coluna] === valor);
        return q;
      },
      neq: (coluna: string, valor: unknown) => {
        filtros.push((l) => l[coluna] !== valor);
        return q;
      },
      select: () => q,
      single: () => Promise.resolve(executar()),
      maybeSingle: () => Promise.resolve(executar()),
      then: (ok: (r: unknown) => unknown, erro?: (e: unknown) => unknown) =>
        Promise.resolve(executar()).then(ok, erro),
    };
    return q;
  }
  return { supabase: { from: () => consulta() } };
});

const CHROME_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36";

const linhas = () => banco.linhas as Linha[];
const buscaExterna = vi.fn();

function montar(estrito = false) {
  const arvore = (
    <QueryClientProvider client={new QueryClient()}>
      <NewDeviceDetector />
    </QueryClientProvider>
  );
  return render(estrito ? <StrictMode>{arvore}</StrictMode> : arvore);
}

async function acessar() {
  const antes = banco.escritas;
  const tela = montar();
  // gravacao da linha deste navegador + rebaixamento das outras
  await waitFor(() => expect(banco.escritas).toBeGreaterThanOrEqual(antes + 2));
  tela.unmount();
}

describe("NewDeviceDetector — registro da sessão do dispositivo", () => {
  beforeEach(() => {
    banco.linhas = [];
    banco.proximoId = 1;
    banco.falhar = false;
    banco.escritas = 0;
    usuario.atual = { id: "u1" };
    localStorage.clear();
    toastErro.mockClear();
    buscaExterna.mockReset();
    vi.stubGlobal("fetch", buscaExterna);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(CHROME_WINDOWS);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("grava a sessão no primeiro acesso, sem consultar IP em terceiro", async () => {
    await acessar();

    expect(linhas()).toHaveLength(1);
    expect(linhas()[0]).toMatchObject({
      user_id: "u1",
      device_name: "Chrome on Windows",
      is_current: true,
    });
    expect(buscaExterna).not.toHaveBeenCalled();
  });

  it("recarregar reaproveita a linha deste navegador", async () => {
    await acessar();
    await acessar();

    expect(linhas()).toHaveLength(1);
  });

  it("outra máquina com mesmo navegador e sistema é outra sessão", async () => {
    await acessar();
    localStorage.clear();
    await acessar();

    expect(linhas().map((l) => l.is_current)).toEqual([false, true]);
  });

  it("linha removida da lista volta a ser criada no próximo acesso", async () => {
    await acessar();
    banco.linhas = [];
    await acessar();

    expect(linhas().map((l) => l.id)).toEqual(["linha-2"]);
  });

  it("alternar de usuário no mesmo navegador não duplica a sessão", async () => {
    await acessar();
    usuario.atual = { id: "u2" };
    await acessar();
    usuario.atual = { id: "u1" };
    await acessar();

    expect(linhas().map((l) => l.user_id)).toEqual(["u1", "u2"]);
  });

  it("registros simultâneos passam pelo lock e criam uma linha só", async () => {
    let fila: Promise<unknown> = Promise.resolve();
    vi.stubGlobal("navigator", {
      userAgent: CHROME_WINDOWS,
      locks: {
        request: (_nome: string, tarefa: () => Promise<unknown>) => {
          fila = fila.then(tarefa);
          return fila;
        },
      },
    });

    montar(true);
    await waitFor(() => expect(banco.escritas).toBeGreaterThanOrEqual(4));

    expect(linhas()).toHaveLength(1);
  });

  it("sem usuário logado nada é gravado", async () => {
    usuario.atual = null;
    montar();
    await Promise.resolve();

    expect(banco.escritas).toBe(0);
  });

  it("falha no registro automático não mostra aviso", async () => {
    banco.falhar = true;
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    montar();
    await waitFor(() => expect(aviso).toHaveBeenCalled());

    expect(toastErro).not.toHaveBeenCalled();
  });
});
