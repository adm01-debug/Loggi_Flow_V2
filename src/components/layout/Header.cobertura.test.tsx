import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

type Pagina = { path: string; label: string };

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(),
  goBack: vi.fn(),
  haptic: vi.fn(),
  getUser: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
  cfg: {
    profile: null as null | {
      full_name: string | null;
      avatar_url: string | null;
      cargo: string | null;
    },
    isAdmin: false,
    userLevel: undefined as
      undefined | { total_xp: number; coins: number; streak_days: number },
    pathname: "/entregas",
    currentLabel: "Entregas",
    recentPages: [] as Pagina[],
    canGoBack: false,
    backTargetLabel: null as string | null,
  },
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: mocks.cfg.pathname }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    profile: mocks.cfg.profile,
    isAdmin: mocks.cfg.isAdmin,
    signOut: mocks.signOut,
  }),
}));

vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: mocks.cfg.userLevel }),
}));

vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({
    currentLabel: mocks.cfg.currentLabel,
    recentPages: mocks.cfg.recentPages,
    goBack: mocks.goBack,
    canGoBack: mocks.cfg.canGoBack,
    backTargetLabel: mocks.cfg.backTargetLabel,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  },
}));

vi.mock("@/utils/haptics", () => ({ hapticFeedback: mocks.haptic }));

vi.mock("@/components/common/RealtimeStatus", () => ({
  RealtimeStatus: () => createElement("div", null, "realtime-status"),
}));
vi.mock("./SystemPulse", () => ({
  SystemPulse: () => createElement("div", null, "system-pulse"),
}));
vi.mock("@/components/notifications/NotificationCenter", () => ({
  NotificationCenter: () => createElement("div", null, "central-notificacoes"),
}));
vi.mock("@/components/notifications/UserNotificationCenter", () => ({
  UserNotificationCenter: () =>
    createElement("div", null, "notificacoes-usuario"),
}));
vi.mock("@/components/notifications/SLANotificationSettings", () => ({
  SLANotificationSettings: () => createElement("div", null, "config-sla"),
}));
vi.mock("@/components/search/GlobalSearch", () => ({
  GlobalSearch: () => createElement("div", null, "busca-global"),
}));

import { Header } from "./Header";

beforeEach(() => {
  mocks.navigate.mockReset();
  mocks.signOut.mockReset();
  mocks.signOut.mockResolvedValue(undefined);
  mocks.goBack.mockReset();
  mocks.haptic.mockReset();
  mocks.getUser.mockReset();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "u-1" } } });
  mocks.insert.mockReset();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.from.mockReset();
  mocks.from.mockReturnValue({ insert: mocks.insert });
  mocks.cfg.profile = null;
  mocks.cfg.isAdmin = false;
  mocks.cfg.userLevel = undefined;
  mocks.cfg.pathname = "/entregas";
  mocks.cfg.currentLabel = "Entregas";
  mocks.cfg.recentPages = [];
  mocks.cfg.canGoBack = false;
  mocks.cfg.backTargetLabel = null;
});

// Radix abre o menu por teclado em jsdom (pointerdown nao carrega button/ctrlKey).
function abrirMenu(gatilho: HTMLElement) {
  fireEvent.keyDown(gatilho, { key: "Enter" });
}

describe("Header — conteudo", () => {
  it("mostra o titulo da pagina e os blocos laterais", async () => {
    render(<Header />);
    expect(screen.getByText("Entregas")).toBeTruthy();
    expect(screen.getByText("realtime-status")).toBeTruthy();
    expect(screen.getByText("system-pulse")).toBeTruthy();
    expect(await screen.findByText("busca-global")).toBeTruthy();
    expect(await screen.findByText("central-notificacoes")).toBeTruthy();
    expect(await screen.findByText("notificacoes-usuario")).toBeTruthy();
    expect(await screen.findByText("config-sla")).toBeTruthy();
  });

  it("sem perfil mostra Usuario, iniciais U e cargo Operador", () => {
    render(<Header />);
    expect(screen.getByText("Usuário")).toBeTruthy();
    expect(screen.getByText("U")).toBeTruthy();
    expect(screen.getByText("Operador")).toBeTruthy();
  });

  it("com perfil mostra nome, iniciais e cargo", () => {
    mocks.cfg.profile = {
      full_name: "Maria da Silva",
      avatar_url: null,
      cargo: "Gerente",
    };
    render(<Header />);
    expect(screen.getByText("Maria da Silva")).toBeTruthy();
    expect(screen.getByText("MD")).toBeTruthy();
    expect(screen.getByText("Gerente")).toBeTruthy();
  });

  it("administrador aparece como Admin", () => {
    mocks.cfg.isAdmin = true;
    mocks.cfg.profile = {
      full_name: "Ana",
      avatar_url: null,
      cargo: "Gerente",
    };
    render(<Header />);
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(screen.queryByText("Gerente")).toBeNull();
  });

  it("sem dados de gamificacao mostra zeros", () => {
    render(<Header />);
    expect(screen.getByText("0 dias")).toBeTruthy();
    expect(screen.getAllByText("0")).toHaveLength(2);
  });

  it("com dados de gamificacao mostra XP, moedas e sequencia", () => {
    mocks.cfg.userLevel = { total_xp: 12500, coins: 340, streak_days: 7 };
    render(<Header />);
    expect(screen.getByText((12500).toLocaleString())).toBeTruthy();
    expect(screen.getByText("340")).toBeTruthy();
    expect(screen.getByText("7 dias")).toBeTruthy();
  });
});

describe("Header — botao Voltar", () => {
  it("desabilitado sem historico e com rotulo Inicio", () => {
    render(<Header />);
    const voltar = screen.getByRole("button", { name: "Voltar para Início" });
    expect((voltar as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(voltar);
    expect(mocks.goBack).not.toHaveBeenCalled();
  });

  it("habilitado chama goBack e o haptic leve", () => {
    mocks.cfg.canGoBack = true;
    mocks.cfg.backTargetLabel = "Clientes";
    render(<Header />);
    const voltar = screen.getByRole("button", { name: "Voltar para Clientes" });
    expect((voltar as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(voltar);
    expect(mocks.haptic).toHaveBeenCalledWith("light");
    expect(mocks.goBack).toHaveBeenCalledTimes(1);
  });
});

describe("Header — historico de navegacao", () => {
  it("sem paginas recentes mostra a mensagem de vazio", () => {
    render(<Header />);
    abrirMenu(screen.getByText("Entregas").closest("button") as HTMLElement);
    expect(screen.getByText("Histórico de Navegação")).toBeTruthy();
    expect(
      screen.getByText("Nenhuma página visitada recentemente"),
    ).toBeTruthy();
  });

  it("lista as paginas, destaca a atual e navega ao clicar em outra", () => {
    mocks.cfg.recentPages = [
      { path: "/entregas", label: "Entregas" },
      { path: "/clientes", label: "Clientes" },
    ];
    render(<Header />);
    abrirMenu(screen.getByText("Entregas").closest("button") as HTMLElement);
    const atual = screen.getByRole("menuitem", { name: /\/entregas/ });
    expect(atual.className).toContain("text-primary");
    const outra = screen.getByRole("menuitem", { name: /\/clientes/ });
    expect(outra.className).not.toContain("bg-primary/10");
    fireEvent.click(outra);
    expect(mocks.navigate).toHaveBeenCalledWith("/clientes");
  });
});

describe("Header — menu do usuario", () => {
  function abrirMenuUsuario() {
    render(<Header />);
    abrirMenu(screen.getByText("Usuário").closest("button") as HTMLElement);
  }

  it("Perfil e Minhas Conquistas navegam", () => {
    abrirMenuUsuario();
    expect(screen.getByText("Minha Conta")).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Perfil/ }));
    expect(mocks.navigate).toHaveBeenLastCalledWith("/perfil");
  });

  it("Minhas Conquistas navega para /conquistas", () => {
    abrirMenuUsuario();
    fireEvent.click(
      screen.getByRole("menuitem", { name: /Minhas Conquistas/ }),
    );
    expect(mocks.navigate).toHaveBeenLastCalledWith("/conquistas");
  });

  it("Sair registra o evento de logout, encerra a sessao e vai para /auth", async () => {
    abrirMenuUsuario();
    fireEvent.click(screen.getByRole("menuitem", { name: /Sair do Sistema/ }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/auth"));
    expect(mocks.from).toHaveBeenCalledWith("security_events");
    const payload = mocks.insert.mock.calls[0][0];
    expect(payload).toMatchObject({
      user_id: "u-1",
      event_type: "logout",
      severity: "low",
      ip_address: "client-side",
    });
    expect(typeof payload.metadata.timestamp).toBe("string");
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });

  it("Sair ainda encerra a sessao quando o registro do evento falha", async () => {
    mocks.getUser.mockRejectedValue(new Error("sem rede"));
    abrirMenuUsuario();
    fireEvent.click(screen.getByRole("menuitem", { name: /Sair do Sistema/ }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/auth"));
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});
