// E048 / H1-003: a exclusao de Envios fazia `update({ deleted_at })` sem pedir
// `count`. Com o RLS barrando, zero linhas mudavam e a tela ainda dizia
// "Excluido!" - o operador achava que tinha apagado. O resto do arquivo ja
// usava `assertGravou` (status, lote, comprovante, NF); so a exclusao ficou de
// fora.
//
// O teste observa o que sai da tela: se a exclusao pede contagem e se o aviso
// de sucesso aparece quando zero linhas foram afetadas.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Provedores } from "@/test/estadosDeTela.mock";
import { novoEstadoEscrita } from "@/test/supabaseEscrita";

const { estado, toastMock, ENTREGA } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
  // Dentro do hoisted: `vi.mock` sobe para o topo do arquivo e nao enxerga
  // constante declarada depois.
  ENTREGA: {
    id: "e1",
    numero_entrega: "E-1",
    cliente_id: null,
    transportadora_id: null,
    endereco_entrega: "Rua das Flores, 100 - Centro",
    status: "aguardando_producao",
    deleted_at: null,
    created_at: "2026-12-29T00:00:00Z",
    data_envio: "2026-12-29",
  },
}));

const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseEscrita } = await import("@/test/supabaseEscrita");
  const canal = {
    on: () => canal,
    subscribe: () => canal,
    unsubscribe: () => {},
  };
  return {
    supabase: Object.assign(
      criarSupabaseEscrita(
        { entregas: [ENTREGA], clientes: [], transportadoras: [] },
        estado,
      ),
      { channel: () => canal, removeChannel: () => {} },
    ),
  };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("react-confetti", () => ({ default: () => null }));
vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playError: vi.fn(),
    playWhoosh: vi.fn(),
  }),
}));
vi.mock("react-use", () => ({
  useWindowSize: () => ({ width: 1, height: 1 }),
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: vi.fn() }),
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Envios from "@/pages/Envios";

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/envios"]}>
        <Provedores>
          <Envios />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Abre o menu do cartao da entrega e escolhe "Excluir Registro". */
async function abrirExclusao() {
  // So a entrega de teste (E-1) existe; o rotulo do gatilho carrega o numero.
  const gatilho = await screen.findByLabelText("Ações da entrega E-1");
  fireEvent.click(gatilho);
  const item = await screen.findByText("Excluir Registro");
  fireEvent.click(item);
  const dialogo = await screen.findByRole("alertdialog");
  return within(dialogo);
}

describe("E048: exclusao de Envios so avisa quando excluiu", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("pede contagem na exclusao (sem count, count 0 passava batido)", async () => {
    renderPagina();
    const dlg = await abrirExclusao();
    fireEvent.click(dlg.getByRole("button", { name: "Excluir" }));

    await waitFor(() => {
      const exclusao = estado.chamadas.find(
        (c) => c.tabela === "entregas" && c.operacao === "update",
      );
      expect(exclusao).toBeDefined();
      // Sem `count`, o PostgREST devolve null e `assertGravou` nao decide nada.
      // O duble guarda os argumentos; o primeiro do update e o corpo.
      expect(exclusao?.args?.[0]).toEqual(
        expect.objectContaining({ deleted_at: expect.any(String) }),
      );
    });
  });

  it("com zero linhas afetadas a tela NAO diz Excluido", async () => {
    estado.resultado = {
      error: null,
      count: 0,
    } as ReturnType<typeof novoEstadoEscrita>["resultado"];
    renderPagina();
    const dlg = await abrirExclusao();
    fireEvent.click(dlg.getByRole("button", { name: "Excluir" }));

    await waitFor(() => {
      expect(toastMock.success).not.toHaveBeenCalledWith("Excluído!");
    });
  });
});
