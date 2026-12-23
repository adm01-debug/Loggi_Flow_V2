// `entregaSchema` (src/lib/validations.ts) existia sem nenhum consumidor de
// producao: a tela de Envios so conferia se o endereco estava vazio, entao
// "Rua A" virava entrega e o problema so aparecia para o motorista. Estes casos
// provam que o envio agora passa pelo schema antes de gravar.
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

const { estado, toastMock } = vi.hoisted(() => ({
  estado: {
    resultado: { error: null, count: 1 },
    chamadas: [],
  } as ReturnType<typeof novoEstadoEscrita>,
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

/** As mesmas chaves do arquivo real: o dialogo le `icon` de cada tipo. */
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
  // A tela ouve mudancas em tempo real (`useRealtime`), entao o duble precisa de
  // um canal encadeavel alem do `from` de leitura e escrita.
  const canal = {
    on: () => canal,
    subscribe: () => canal,
    unsubscribe: () => {},
  };
  return {
    supabase: Object.assign(
      criarSupabaseEscrita(
        { entregas: [], clientes: [], transportadoras: [] },
        estado,
      ),
      { channel: () => canal, removeChannel: () => {} },
    ),
  };
});

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("react-confetti", () => ({ default: () => null }));
// jsdom nao tem AudioContext; o som do sucesso nao e o que este teste mede.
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

function renderComDialogoAberto() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/envios?envio=novo"]}>
        <Provedores>
          <Envios />
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** O rotulo "Endereço *" nao esta ligado ao campo, entao vai pela ordem. */
async function preencherEndereco(valor: string) {
  const dialogo = await screen.findByRole("dialog");
  const endereco = dialogo.querySelector("textarea");
  expect(endereco).not.toBeNull();
  fireEvent.change(endereco as HTMLTextAreaElement, {
    target: { value: valor },
  });
}

async function criar() {
  const dialogo = within(await screen.findByRole("dialog"));
  fireEvent.click(dialogo.getByRole("button", { name: "Criar" }));
}

describe("Envios: validacao do schema antes de gravar", () => {
  beforeEach(() => {
    estado.resultado = { error: null, count: 1 };
    estado.chamadas.length = 0;
    toastMock.success.mockClear();
    toastMock.error.mockClear();
  });

  it("endereco curto bloqueia o insert e mostra o motivo", async () => {
    renderComDialogoAberto();
    await preencherEndereco("Rua A");
    await criar();

    const aviso = await within(await screen.findByRole("dialog")).findByRole(
      "alert",
    );
    expect(aviso.textContent).toContain("Endereço de entrega");
    expect(aviso.textContent).toContain("no mínimo 10 caracteres");
    expect(estado.chamadas).toHaveLength(0);
  });

  it("endereco completo segue para o insert, sem cliente nem transportadora", async () => {
    renderComDialogoAberto();
    await preencherEndereco("Rua das Flores, 100");
    await criar();

    await waitFor(() => expect(estado.chamadas).toHaveLength(1));
    expect(estado.chamadas[0]).toMatchObject({
      tabela: "entregas",
      operacao: "insert",
    });
    await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
