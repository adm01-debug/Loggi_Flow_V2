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

describe("useQRScanner - leitura de frames", () => {
  async function iniciar(options: Parameters<typeof useQRScanner>[0] = {}) {
    const hook = renderHook(() => useQRScanner(options));
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    const refs = attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });
    return { hook, ...refs };
  }

  it("lê um código, chama onScan, guarda o resultado e para (modo simples)", async () => {
    const onScan = vi.fn();
    detect.mockResolvedValue([{ rawValue: "ABC123", format: "qr_code" }]);
    const { hook, canvas, video } = await iniciar({ onScan });

    await runFrame();

    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(480);
    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan.mock.calls[0][0]).toMatchObject({
      text: "ABC123",
      format: "qr_code",
    });
    expect(onScan.mock.calls[0][0].timestamp).toBeInstanceOf(Date);
    expect(hook.result.current.lastResult?.text).toBe("ABC123");
    expect(hook.result.current.isScanning).toBe(false);
    expect(video.srcObject).toBeNull();
  });

  it("frame sem código reagenda o próximo quadro sem chamar onScan", async () => {
    const onScan = vi.fn();
    const { hook } = await iniciar({ onScan });
    const antes = rafQueue.length;

    await runFrame();

    expect(onScan).not.toHaveBeenCalled();
    expect(hook.result.current.isScanning).toBe(true);
    expect(rafQueue).toHaveLength(antes);
  });

  it("vídeo ainda sem dados suficientes só reagenda", async () => {
    const { hook, video } = await iniciar();
    video.readyState = 0;
    await runFrame();
    expect(detect).not.toHaveBeenCalled();
    expect(hook.result.current.isScanning).toBe(true);
    expect(rafQueue.length).toBeGreaterThan(0);
  });

  it("canvas sem contexto 2d só reagenda", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    attach(hook, makeVideo(), makeCanvas(null));
    await act(async () => {
      await hook.result.current.startScanning();
    });
    await runFrame();
    expect(detect).not.toHaveBeenCalled();
    expect(rafQueue.length).toBeGreaterThan(0);
  });

  it("erro do BarcodeDetector é silencioso e o loop continua", async () => {
    detect.mockRejectedValue(new Error("falha"));
    const onScan = vi.fn();
    const { hook } = await iniciar({ onScan });
    await runFrame();
    expect(onScan).not.toHaveBeenCalled();
    expect(hook.result.current.isScanning).toBe(true);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("modo contínuo ignora repetição e só relê o mesmo código após 2s", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onScan = vi.fn();
    detect.mockResolvedValue([{ rawValue: "X1", format: "ean_13" }]);
    const hook = renderHook(() => useQRScanner({ onScan, continuous: true }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });

    await runFrame();
    expect(onScan).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isScanning).toBe(true);

    await runFrame();
    expect(onScan).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await runFrame();
    expect(onScan).toHaveBeenCalledTimes(2);
  });
});

describe("useQRScanner - switchCamera", () => {
  it("fora da leitura só troca a câmera selecionada", async () => {
    const { result } = renderHook(() => useQRScanner());
    await flush();
    act(() => result.current.switchCamera("outra"));
    expect(result.current.selectedCamera).toBe("outra");
    expect(result.current.isScanning).toBe(false);
  });

  it("durante a leitura para e reinicia com a nova câmera após 100ms", async () => {
    const hook = renderHook(() => useQRScanner());
    await waitFor(() => expect(hook.result.current.hasPermission).toBe(true));
    attach(hook);
    await act(async () => {
      await hook.result.current.startScanning();
    });
    expect(hook.result.current.isScanning).toBe(true);

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => hook.result.current.switchCamera("nova"));
    expect(hook.result.current.selectedCamera).toBe("nova");
    expect(hook.result.current.isScanning).toBe(false);

    mediaDevices.getUserMedia.mockClear();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(mediaDevices.getUserMedia).toHaveBeenCalled();
  });
});
