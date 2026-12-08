import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { useQRScanner } from "./useQRScanner";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const track = { stop: vi.fn() };
const stream = { getTracks: () => [track] } as unknown as MediaStream;

const mediaDevices = {
  getUserMedia: vi.fn(),
  enumerateDevices: vi.fn(),
};
const permissions = { query: vi.fn() };

let rafQueue: FrameRequestCallback[] = [];
const cancelRaf = vi.fn();
const detect = vi.fn();

function cam(deviceId: string, label: string): MediaDeviceInfo {
  return { deviceId, label, kind: "videoinput" } as MediaDeviceInfo;
}

function makeVideo(readyState = 4) {
  return {
    readyState,
    HAVE_ENOUGH_DATA: 4,
    videoWidth: 640,
    videoHeight: 480,
    srcObject: null as unknown,
    play: vi.fn().mockResolvedValue(undefined),
  };
}

function makeCanvas(ctx: unknown = { drawImage: vi.fn() }) {
  return { width: 0, height: 0, getContext: vi.fn(() => ctx) };
}

type Hook = ReturnType<
  typeof renderHook<ReturnType<typeof useQRScanner>, unknown>
>;

function attach(hook: Hook, video = makeVideo(), canvas = makeCanvas()) {
  hook.result.current.videoRef.current = video as unknown as HTMLVideoElement;
  hook.result.current.canvasRef.current =
    canvas as unknown as HTMLCanvasElement;
  return { video, canvas };
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

async function runFrame() {
  const cb = rafQueue.shift();
  expect(cb).toBeDefined();
  // Só microtarefas: funciona também com timers falsos.
  await act(async () => {
    cb?.(0);
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  });
}

beforeEach(() => {
  rafQueue = [];
  vi.clearAllMocks();
  mediaDevices.getUserMedia.mockResolvedValue(stream);
  mediaDevices.enumerateDevices.mockResolvedValue([]);
  permissions.query.mockResolvedValue({ state: "granted" });
  detect.mockResolvedValue([]);
  Object.defineProperty(navigator, "mediaDevices", {
    value: mediaDevices,
    configurable: true,
  });
  Object.defineProperty(navigator, "permissions", {
    value: permissions,
    configurable: true,
  });
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((cb: FrameRequestCallback) => rafQueue.push(cb)),
  );
  vi.stubGlobal("cancelAnimationFrame", cancelRaf);
  (window as unknown as Record<string, unknown>).BarcodeDetector = class {
    detect = detect;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>).BarcodeDetector;
  Reflect.deleteProperty(navigator, "mediaDevices");
  Reflect.deleteProperty(navigator, "permissions");
});

describe("useQRScanner - suporte e câmeras", () => {
  it("isSupported reflete a existência de BarcodeDetector", () => {
    const com = renderHook(() => useQRScanner());
    expect(com.result.current.isSupported).toBe(true);
    com.unmount();
    delete (window as unknown as Record<string, unknown>).BarcodeDetector;
    const sem = renderHook(() => useQRScanner());
    expect(sem.result.current.isSupported).toBe(false);
  });

  it("ao montar lista as câmeras e prefere a traseira", async () => {
    mediaDevices.enumerateDevices.mockResolvedValue([
      cam("front", "Front Camera"),
      cam("rear", "Rear Camera"),
      { deviceId: "mic", label: "Mic", kind: "audioinput" },
    ]);
    const { result } = renderHook(() => useQRScanner());
    await waitFor(() =>
      expect(result.current.availableCameras).toHaveLength(2),
    );
    expect(result.current.selectedCamera).toBe("rear");
  });

  it("sem câmera traseira escolhe a primeira", async () => {
    mediaDevices.enumerateDevices.mockResolvedValue([
      cam("c1", "USB"),
      cam("c2", "Outra"),
    ]);
    const { result } = renderHook(() => useQRScanner());
    await waitFor(() => expect(result.current.selectedCamera).toBe("c1"));
  });

  it("falha ao listar câmeras é silenciosa", async () => {
    mediaDevices.enumerateDevices.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useQRScanner());
    await flush();
    expect(result.current.availableCameras).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("ao montar consulta a permissão de câmera", async () => {
    const { result } = renderHook(() => useQRScanner());
    await waitFor(() => expect(result.current.hasPermission).toBe(true));
    expect(permissions.query).toHaveBeenCalledWith({ name: "camera" });
  });

  it("permissão 'prompt' deixa hasPermission falso", async () => {
    permissions.query.mockResolvedValue({ state: "prompt" });
    const { result } = renderHook(() => useQRScanner());
    await waitFor(() => expect(result.current.hasPermission).toBe(false));
  });

  it("Permissions API indisponível mantém hasPermission nulo", async () => {
    permissions.query.mockRejectedValue(new Error("unsupported"));
    const { result } = renderHook(() => useQRScanner());
    await flush();
    expect(result.current.hasPermission).toBeNull();
  });
});

describe("useQRScanner - requestPermission", () => {
  it("concede, libera as trilhas do teste e recarrega câmeras", async () => {
    permissions.query.mockResolvedValue({ state: "prompt" });
    const { result } = renderHook(() => useQRScanner());
    await flush();
    mediaDevices.enumerateDevices.mockClear();

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.requestPermission();
    });

    expect(ok).toBe(true);
    expect(mediaDevices.getUserMedia).toHaveBeenCalledWith({ video: true });
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(result.current.hasPermission).toBe(true);
    expect(mediaDevices.enumerateDevices).toHaveBeenCalled();
  });

  it("negada: marca falso, chama onError e avisa o usuário", async () => {
    const onError = vi.fn();
    const err = new Error("NotAllowed");
    mediaDevices.getUserMedia.mockRejectedValue(err);
    const { result } = renderHook(() => useQRScanner({ onError }));
    await flush();

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.requestPermission();
    });

    expect(ok).toBe(false);
    expect(result.current.hasPermission).toBe(false);
    expect(onError).toHaveBeenCalledWith(err);
    expect(toast.error).toHaveBeenCalledWith("Permissão de câmera negada");
  });

  it("rejeição que não é Error vira Error padrão", async () => {
    const onError = vi.fn();
    mediaDevices.getUserMedia.mockRejectedValue("negado");
    const { result } = renderHook(() => useQRScanner({ onError }));
    await flush();
    await act(async () => {
      await result.current.requestPermission();
    });
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(onError.mock.calls[0][0].message).toBe("Camera permission denied");
  });
});

describe("useQRScanner - startScanning / stopScanning", () => {
  it("com permissão e câmera escolhida pede o vídeo com deviceId exato e inicia", async () => {
    mediaDevices.enumerateDevices.mockResolvedValue([cam("rear", "Back")]);
    const hook = renderHook(() => useQRScanner());
    await waitFor(() =>
      expect(hook.result.current.selectedCamera).toBe("rear"),
    );
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    const { video } = attach(hook);

    await act(async () => {
      await hook.result.current.startScanning();
    });

    expect(mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      video: {
        deviceId: { exact: "rear" },
        facingMode: undefined,
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    expect(video.srcObject).toBe(stream);
    expect(video.play).toHaveBeenCalled();
    expect(hook.result.current.isScanning).toBe(true);
    expect(rafQueue.length).toBeGreaterThan(0);
  });

  it("sem câmera escolhida usa facingMode 'environment'", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });
    expect(mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
      video: {
        deviceId: undefined,
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
  });

  it("sem permissão pede primeiro e aborta se for negada", async () => {
    permissions.query.mockResolvedValue({ state: "prompt" });
    mediaDevices.getUserMedia.mockRejectedValue(new Error("no"));
    const hook = renderHook(() => useQRScanner());
    await flush();
    await act(async () => {
      await hook.result.current.startScanning();
    });
    expect(hook.result.current.isScanning).toBe(false);
    expect(mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("erro ao abrir a câmera chama onError e mostra toast", async () => {
    const onError = vi.fn();
    const hook = renderHook(() => useQRScanner({ onError }));
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    const err = new Error("ocupada");
    mediaDevices.getUserMedia.mockRejectedValue(err);

    await act(async () => {
      await hook.result.current.startScanning();
    });

    expect(onError).toHaveBeenCalledWith(err);
    expect(toast.error).toHaveBeenCalledWith("Erro ao iniciar câmera");
    expect(hook.result.current.isScanning).toBe(false);
  });

  it("stopScanning cancela o frame, libera a câmera e limpa o vídeo", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    const { video } = attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });
    track.stop.mockClear();

    act(() => hook.result.current.stopScanning());

    expect(hook.result.current.isScanning).toBe(false);
    expect(cancelRaf).toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(video.srcObject).toBeNull();
  });

  it("toggleScanning alterna entre iniciar e parar", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    attach(hook);

    await act(async () => {
      hook.result.current.toggleScanning();
    });
    await waitFor(() => expect(hook.result.current.isScanning).toBe(true));

    act(() => hook.result.current.toggleScanning());
    expect(hook.result.current.isScanning).toBe(false);
  });

  it("desmontar libera a câmera em uso", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });
    track.stop.mockClear();

    hook.unmount();

    expect(track.stop).toHaveBeenCalledTimes(1);
  });
});
