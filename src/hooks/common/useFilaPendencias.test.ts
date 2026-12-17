import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useFilaPendencias } from "./useFilaPendencias";
import { gravarFila } from "@/lib/filaPendencias";

const op = (id: string) => ({
  id,
  type: "create" as const,
  entity: "coleta",
  data: {},
  timestamp: 1,
});

describe("useFilaPendencias (etapas 123/124)", () => {
  beforeEach(() => localStorage.clear());

  it("reflete a fila gravada e o descarte", () => {
    gravarFila([op("1"), op("2")]);
    const { result } = renderHook(() => useFilaPendencias());
    expect(result.current.total).toBe(2);

    act(() => result.current.descartar("1"));
    expect(result.current.total).toBe(1);
  });

  it("acompanha mudancas feitas fora do componente", () => {
    const { result } = renderHook(() => useFilaPendencias());
    expect(result.current.total).toBe(0);
    act(() => gravarFila([op("3")]));
    expect(result.current.total).toBe(1);
  });
});
