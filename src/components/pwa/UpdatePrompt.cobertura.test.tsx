import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { marcarEdicao } from "@/lib/momentoSeguro";
import { UpdatePrompt } from "./UpdatePrompt";

type Ouvinte = () => void;

function criarEmissor() {
  const ouvintes = new Map<string, Ouvinte[]>();
  return {
    addEventListener: vi.fn((tipo: string, fn: Ouvinte) => {
      ouvintes.set(tipo, [...(ouvintes.get(tipo) ?? []), fn]);
    }),
    removeEventListener: vi.fn((tipo: string, fn: Ouvinte) => {
      ouvintes.set(
        tipo,
        (ouvintes.get(tipo) ?? []).filter((o) => o !== fn),
      );
    }),
    emitir(tipo: string) {
      (ouvintes.get(tipo) ?? []).forEach((fn) => fn());
    },
    quantos: (tipo: string) => (ouvintes.get(tipo) ?? []).length,
  };
}

interface Ambiente {
  container: ReturnType<typeof criarEmissor> & { controller: unknown };
  registration: ReturnType<typeof criarEmissor> & {
    installing: unknown;
    update: ReturnType<typeof vi.fn>;
  };
  worker: ReturnType<typeof criarEmissor> & {
    state: string;
    postMessage: ReturnType<typeof vi.fn>;
  };
}

function instalarServiceWorker(comController = true): Ambiente {
  const worker = Object.assign(criarEmissor(), {
    state: "installing",
    postMessage: vi.fn(),
  });
  const registration = Object.assign(criarEmissor(), {
    installing: worker as unknown,
    update: vi.fn(),
  });
  const container = Object.assign(criarEmissor(), {
    controller: (comController ? {} : null) as unknown,
    ready: Promise.resolve(registration),
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: container,
  });
  return { container, registration, worker };
}

async function prepararComAtualizacao(amb: Ambiente) {
  render(<UpdatePrompt />);
  await act(async () => {
    await Promise.resolve();
  });
  act(() => {
    amb.registration.emitir("updatefound");
  });
  amb.worker.state = "installed";
  act(() => {
    amb.worker.emitir("statechange");
  });
}

describe("UpdatePrompt (cobertura)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    marcarEdicao(false);
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("sem suporte a service worker não renderiza nada", () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    const { container } = render(<UpdatePrompt />);
    expect(container).toBeEmptyDOMElement();
  });

  it("sem atualização encontrada o aviso não aparece", async () => {
    instalarServiceWorker();
    render(<UpdatePrompt />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByText("Nova versão disponível!")).toBeNull();
  });

  it("nova versão instalada com app controlado mostra o aviso", async () => {
    await prepararComAtualizacao(instalarServiceWorker());
    expect(screen.getByText("Nova versão disponível!")).toBeInTheDocument();
  });

  it("primeira instalação (sem controller) não mostra o aviso", async () => {
    await prepararComAtualizacao(instalarServiceWorker(false));
    expect(screen.queryByText("Nova versão disponível!")).toBeNull();
  });

  it("updatefound sem worker instalando é ignorado", async () => {
    const amb = instalarServiceWorker();
    amb.registration.installing = null;
    render(<UpdatePrompt />);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      amb.registration.emitir("updatefound");
    });
    expect(amb.worker.addEventListener).not.toHaveBeenCalled();
  });

  it("estado diferente de installed não mostra o aviso", async () => {
    const amb = instalarServiceWorker();
    render(<UpdatePrompt />);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      amb.registration.emitir("updatefound");
    });
    amb.worker.state = "activating";
    act(() => {
      amb.worker.emitir("statechange");
    });
    expect(screen.queryByText("Nova versão disponível!")).toBeNull();
  });

  it("Fechar esconde o aviso", async () => {
    await prepararComAtualizacao(instalarServiceWorker());
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("Nova versão disponível!")).toBeNull();
  });

  it("Atualizar sem nada em edição envia SKIP_WAITING ao worker novo", async () => {
    const amb = await (async () => {
      const a = instalarServiceWorker();
      await prepararComAtualizacao(a);
      return a;
    })();
    fireEvent.click(screen.getByRole("button", { name: /Atualizar/ }));
    expect(amb.worker.postMessage).toHaveBeenCalledWith({
      type: "SKIP_WAITING",
    });
  });

  it("Atualizar espera enquanto há edição em andamento e aplica depois", async () => {
    const amb = instalarServiceWorker();
    await prepararComAtualizacao(amb);
    marcarEdicao(true);
    fireEvent.click(screen.getByRole("button", { name: /Atualizar/ }));
    expect(amb.worker.postMessage).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(amb.worker.postMessage).not.toHaveBeenCalled();

    marcarEdicao(false);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(amb.worker.postMessage).toHaveBeenCalledTimes(1);
    expect(amb.worker.postMessage).toHaveBeenCalledWith({
      type: "SKIP_WAITING",
    });
  });

  describe("controllerchange (outra aba aplicou a versão nova)", () => {
    const recarregar = vi.fn();

    beforeEach(() => {
      recarregar.mockClear();
      vi.stubGlobal("location", { ...window.location, reload: recarregar });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("sem trabalho em andamento recarrega na hora", async () => {
      const amb = instalarServiceWorker();
      render(<UpdatePrompt />);
      await act(async () => {
        await Promise.resolve();
      });
      act(() => {
        amb.container.emitir("controllerchange");
      });
      expect(recarregar).toHaveBeenCalledTimes(1);
    });

    it("com edição em andamento espera e só recarrega depois que termina", async () => {
      const amb = instalarServiceWorker();
      render(<UpdatePrompt />);
      await act(async () => {
        await Promise.resolve();
      });
      marcarEdicao(true);
      act(() => {
        amb.container.emitir("controllerchange");
      });
      expect(recarregar).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(recarregar).not.toHaveBeenCalled();

      marcarEdicao(false);
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(recarregar).toHaveBeenCalledTimes(1);
    });

    it("ao desmontar cancela a recarga pendente", async () => {
      const amb = instalarServiceWorker();
      const { unmount } = render(<UpdatePrompt />);
      await act(async () => {
        await Promise.resolve();
      });
      marcarEdicao(true);
      act(() => {
        amb.container.emitir("controllerchange");
      });
      unmount();
      marcarEdicao(false);
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(recarregar).not.toHaveBeenCalled();
    });
  });

  it("verifica atualizações de hora em hora", async () => {
    const amb = instalarServiceWorker();
    render(<UpdatePrompt />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(amb.registration.update).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(60 * 60 * 1000);
    });
    expect(amb.registration.update).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(60 * 60 * 1000);
    });
    expect(amb.registration.update).toHaveBeenCalledTimes(2);
  });

  it("ao desmontar remove o ouvinte controllerchange e para o intervalo", async () => {
    const amb = instalarServiceWorker();
    const { unmount } = render(<UpdatePrompt />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(amb.container.quantos("controllerchange")).toBe(1);
    unmount();
    expect(amb.container.quantos("controllerchange")).toBe(0);
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    });
    expect(amb.registration.update).not.toHaveBeenCalled();
  });
});
