/**
 * Etapa 125: consulta ou mutacao sem `onError` local nao pode falhar calada.
 *
 * Renderiza o `App` real (com as rotas substituidas) e derruba uma consulta e
 * uma mutacao pelo `useQueryClient`. O que se prova: o aviso aparece, e um
 * segundo erro identico na mesma janela nao vira um segundo aviso.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const avisos = vi.hoisted(() => [] as Array<{ titulo: string; texto: string }>);

vi.mock("sonner", () => ({
  toast: {
    error: (titulo: string, opcoes?: { description?: string }) =>
      avisos.push({ titulo, texto: opcoes?.description ?? "" }),
    success: () => undefined,
    message: () => undefined,
  },
  Toaster: () => null,
}));

vi.mock("@/components/common/RotasDoRegistro", () => ({
  RotasDoRegistro: () => null,
}));
vi.mock("@/components/LazyProviders", () => ({ default: () => null }));

function Sonda() {
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: ["sonda-global", Math.random()],
    queryFn: () => Promise.reject(new Error("Failed to fetch")),
    retry: false,
  });
  const mutacao = useMutation({
    mutationFn: () => Promise.reject(new Error("permission denied")),
    retry: false,
  });
  void consulta;
  void mutacao;
  return (
    <button
      type="button"
      onClick={() => {
        void cliente.refetchQueries({ queryKey: ["sonda-global"] });
        cliente.getMutationCache().build(cliente, {
          mutationFn: () => Promise.reject(new Error("permission denied")),
          retry: false,
        }).execute(undefined);
      }}
    >
      forcar
    </button>
  );
}

describe("aviso global de falha (etapa 125)", () => {
  beforeEach(() => {
    avisos.length = 0;
  });

  it("mostra aviso quando a consulta falha sem onError proprio", async () => {
    const { default: App } = await import("@/App");
    const { findByText } = render(<App />);
    await findByText("forcar");
    await vi.waitFor(() => expect(avisos.length).toBeGreaterThan(0), { timeout: 3000 });
    const aviso = avisos[0];
    expect(aviso.titulo.length).toBeGreaterThan(0);
    expect(aviso.texto.length).toBeGreaterThan(0);
    // Nao repassa o texto tecnico cru no titulo.
    expect(aviso.titulo).not.toContain("Failed to fetch");
  });

  it("nao repete o mesmo aviso dentro da janela de deduplicacao", async () => {
    const { default: App } = await import("@/App");
    const { findByText } = render(<App />);
    const botao = await findByText("forcar");
    await vi.waitFor(() => expect(avisos.length).toBeGreaterThan(0), { timeout: 3000 });
    const primeiraRodada = avisos.length;
    botao.click();
    await new Promise((r) => setTimeout(r, 500));
    expect(avisos.length).toBe(primeiraRodada);
  });
});
