import { describe, expect, it, vi } from "vitest";

const setWorkerUrl = vi.hoisted(() => vi.fn());
vi.mock("maplibre-gl", () => ({ setWorkerUrl }));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));

describe("MapboxMap: worker do MapLibre", () => {
  it("informa a URL do worker empacotado pelo build", async () => {
    await import("./MapboxMap");

    expect(setWorkerUrl).toHaveBeenCalledWith(
      expect.stringContaining("maplibre-gl-worker"),
    );
  });
});
