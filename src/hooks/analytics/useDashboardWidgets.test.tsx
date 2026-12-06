import { describe, expect, it, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { AVAILABLE_WIDGETS, useDashboardWidgets } from "./useDashboardWidgets";

// O hook guarda o layout em localStorage (useLocalStorage); cada teste comeca
// do zero para nao herdar o layout do anterior.
beforeEach(() => {
  window.localStorage.clear();
});

describe("useDashboardWidgets", () => {
  it("comeca no layout padrao, com os mesmos widgets ativos", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    expect(result.current.layout.length).toBeGreaterThan(0);
    expect(result.current.activeWidgets).toEqual(
      result.current.layout.map((w) => w.i),
    );
    expect(result.current.isEditMode).toBe(false);
    expect(result.current.availableWidgets).toBe(AVAILABLE_WIDGETS);
  });

  it("adicionar widget grava no layout, abaixo do ultimo, e some da lista de disponiveis", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    const candidato = result.current.getAvailableWidgetsToAdd()[0];
    expect(candidato).toBeDefined();
    const alturaMaxima = result.current.layout.reduce(
      (max, item) => Math.max(max, item.y + item.h),
      0,
    );

    act(() => result.current.addWidget(candidato.id));

    const novo = result.current.layout.find((w) => w.i === candidato.id);
    expect(novo).toMatchObject({
      x: 0,
      y: alturaMaxima,
      w: candidato.defaultSize.w,
      h: candidato.defaultSize.h,
    });
    expect(result.current.activeWidgets).toContain(candidato.id);
    expect(
      result.current.getAvailableWidgetsToAdd().map((w) => w.id),
    ).not.toContain(candidato.id);
    expect(
      JSON.parse(
        window.localStorage.getItem("dashboard-active-widgets") || "[]",
      ),
    ).toContain(candidato.id);
  });

  it("widget ja ativo ou id desconhecido nao mexem no layout", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    const antes = result.current.layout;

    act(() => result.current.addWidget(antes[0].i));
    act(() => result.current.addWidget("widget-que-nao-existe"));

    expect(result.current.layout).toBe(antes);
  });

  it("remover widget tira do layout e dos ativos", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    const alvo = result.current.layout[0].i;

    act(() => result.current.removeWidget(alvo));

    expect(result.current.layout.map((w) => w.i)).not.toContain(alvo);
    expect(result.current.activeWidgets).not.toContain(alvo);
    expect(
      result.current.getAvailableWidgetsToAdd().map((w) => w.id),
    ).toContain(alvo);
  });

  it("restaurar volta ao padrao depois de mexer no layout", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    const padrao = result.current.layout.map((w) => w.i);

    act(() => result.current.removeWidget(padrao[0]));
    act(() => result.current.resetLayout());

    expect(result.current.layout.map((w) => w.i)).toEqual(padrao);
    expect(result.current.activeWidgets).toEqual(padrao);
  });

  it("layout arrastado pelo usuario e persistido", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    const novo = [{ i: "kpi-pendentes", x: 1, y: 2, w: 3, h: 2 }];

    act(() => result.current.handleLayoutChange(novo));

    expect(result.current.layout).toEqual(novo);
    expect(
      JSON.parse(window.localStorage.getItem("dashboard-layout") || "[]"),
    ).toEqual(novo);
  });

  it("modo de edicao alterna", () => {
    const { result } = renderHook(() => useDashboardWidgets());
    act(() => result.current.toggleEditMode());
    expect(result.current.isEditMode).toBe(true);
    act(() => result.current.toggleEditMode());
    expect(result.current.isEditMode).toBe(false);
  });
});
