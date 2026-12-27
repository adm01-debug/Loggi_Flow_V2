/**
 * Popup do navegador para notificacao nova (ocorrencia, coleta, entrega, conquista).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const banco = vi.hoisted(() => ({
  preferencias: {} as Record<string, boolean>,
  tabelasLidas: [] as string[],
  filtros: [] as string[],
  entregar: null as null | ((payload: { new: unknown }) => void),
  canais: 0,
  removidos: 0,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      banco.tabelasLidas.push(tabela);
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: banco.preferencias,
              error: null,
            }),
          }),
        }),
      };
    },
    channel: () => {
      const canal = {
        on: (
          _tipo: string,
          config: { event: string; table: string; filter: string },
          aoReceber: (payload: { new: unknown }) => void,
        ) => {
          banco.filtros.push(
            `${config.event} ${config.table} ${config.filter}`,
          );
          banco.entregar = aoReceber;
          return canal;
        },
        subscribe: () => {
          banco.canais += 1;
          return canal;
        },
      };
      return canal;
    },
    removeChannel: () => {
      banco.removidos += 1;
    },
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

import { AvisosDoNavegador } from "./AvisosDoNavegador";

const popups: { titulo: string; opcoes: NotificationOptions }[] = [];
let construtorFalha = false;
let permissao: NotificationPermission = "granted";

class NotificacaoFalsa {
  static get permission() {
    return permissao;
  }
  onclick: (() => void) | null = null;
  constructor(titulo: string, opcoes: NotificationOptions) {
    if (construtorFalha) throw new TypeError("Illegal constructor");
    popups.push({ titulo, opcoes });
  }
  close() {}
}

const aviso = (id: string, event?: string, extra: object = {}) => ({
  id,
  user_id: "u1",
  title: `Titulo ${id}`,
  message: `Mensagem ${id}`,
  type: "error",
  read: false,
  action_url: "/ocorrencias",
  metadata: event ? { event, ...extra } : null,
});

const chegar = (...avisos: ReturnType<typeof aviso>[]) =>
  act(async () => {
    avisos.forEach((linha) => banco.entregar?.({ new: linha }));
    await vi.advanceTimersByTimeAsync(2000);
  });

async function montar() {
  const client = new QueryClient();
  const arvore = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AvisosDoNavegador />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const tela = render(arvore());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(50);
  });
  return { ...tela, redesenhar: () => tela.rerender(arvore()) };
}

beforeEach(() => {
  vi.useFakeTimers();
  popups.length = 0;
  construtorFalha = false;
  permissao = "granted";
  Object.assign(banco, {
    tabelasLidas: [],
    filtros: [],
    entregar: null,
    canais: 0,
    removidos: 0,
    preferencias: {
      notifications_push: true,
      notifications_ocorrencias: true,
      notifications_coletas: true,
      notifications_entregas: true,
      notifications_achievements: true,
    },
  });
  vi.stubGlobal("Notification", NotificacaoFalsa);
  vi.stubGlobal("navigator", { serviceWorker: {} });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AvisosDoNavegador", () => {
  it("escuta so INSERT do proprio usuario e nao le o que ja estava no banco", async () => {
    await montar();

    expect(banco.filtros).toEqual(["INSERT notifications user_id=eq.u1"]);
    expect(banco.tabelasLidas).not.toContain("notifications");
    expect(popups).toEqual([]);
  });

  it("abre o popup de um evento de negocio com o id como tag", async () => {
    await montar();
    await chegar(aviso("n1", "ocorrencia_registrada"));

    expect(popups).toHaveLength(1);
    expect(popups[0].titulo).toBe("Titulo n1");
    expect(popups[0].opcoes).toMatchObject({
      body: "Mensagem n1",
      tag: "n1",
      requireInteraction: false,
    });
  });

  it("ignora alerta de banco e notificacao sem evento", async () => {
    await montar();
    await chegar(
      aviso("a", "db_regression"),
      aviso("b", "db_rollback_rate"),
      aviso("c", "db_wal_ratio"),
      aviso("d", "health_score_regression"),
      aviso("e"),
    );

    expect(popups).toEqual([]);
  });

  it("respeita a categoria desligada nas preferencias", async () => {
    banco.preferencias.notifications_coletas = false;
    await montar();
    await chegar(
      aviso("c1", "coleta_atrasada", { numero_coleta: "C-1" }),
      aviso("o1", "ocorrencia_registrada"),
    );

    expect(popups.map((p) => p.titulo)).toEqual(["Titulo o1"]);
  });

  it("nao avisa com o push desligado nas preferencias", async () => {
    banco.preferencias.notifications_push = false;
    await montar();
    await chegar(aviso("n1", "entrega_concluida"));

    expect(popups).toEqual([]);
  });

  it("nao avisa sem permissao do navegador", async () => {
    permissao = "denied";
    await montar();
    await chegar(aviso("n1", "entrega_concluida"));

    expect(popups).toEqual([]);
  });

  it("agrupa a rajada em um popup so", async () => {
    await montar();
    await chegar(
      ...["1", "2", "3", "4", "5"].map((id) =>
        aviso(id, "conquista_desbloqueada"),
      ),
    );

    expect(popups).toHaveLength(1);
    expect(popups[0].titulo).toBe("5 novos avisos");
    expect(popups[0].opcoes.body).toBe(
      "Titulo 1\nTitulo 2\nTitulo 3\ne mais 2",
    );
  });

  it("nao repete o mesmo aviso nem reassina o canal ao redesenhar", async () => {
    const tela = await montar();
    await chegar(aviso("n1", "entrega_concluida"));
    tela.redesenhar();
    await chegar(aviso("n1", "entrega_concluida"));

    expect(popups).toHaveLength(1);
    expect(banco.canais).toBe(1);
  });

  it("usa a tag do monitor de SLA no atraso", async () => {
    await montar();
    await chegar(aviso("n1", "entrega_atrasada", { numero_entrega: "E-9" }));

    expect(popups[0].opcoes.tag).toBe("entrega-E-9");
  });

  it("nao derruba a tela quando o navegador recusa o construtor", async () => {
    construtorFalha = true;
    await montar();

    await expect(
      chegar(aviso("n1", "entrega_concluida")),
    ).resolves.toBeUndefined();
    expect(popups).toEqual([]);
  });

  it("ao desmontar remove o canal e descarta o que estava na fila", async () => {
    const tela = await montar();
    banco.entregar?.({ new: aviso("n1", "entrega_concluida") });
    tela.unmount();
    await vi.advanceTimersByTimeAsync(5000);

    expect(popups).toEqual([]);
    expect(banco.removidos).toBe(1);
  });
});
