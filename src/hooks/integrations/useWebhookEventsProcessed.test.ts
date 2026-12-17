import { describe, it, expect, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  mapearEvento,
  useWebhookEventsProcessed,
} from "./useWebhookEventsProcessed";

const resposta = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const select = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: (...a: unknown[]) => {
        select(...a);
        return {
          order: () => ({ limit: () => Promise.resolve(resposta.value) }),
        };
      },
    }),
  },
}));

describe("mapearEvento", () => {
  it("devolve só identificadores, nunca o payload", () => {
    const e = mapearEvento({
      id: "1",
      event_id: "ev-9",
      provider: "lalamove",
      processed_at: "2026-12-07T00:00:00Z",
      payload: { recebedor: "Maria" },
    });
    expect(e).toEqual({
      id: "1",
      eventId: "ev-9",
      provedor: "lalamove",
      processadoEm: "2026-12-07T00:00:00Z",
    });
    expect(JSON.stringify(e)).not.toContain("Maria");
  });
});

describe("useWebhookEventsProcessed", () => {
  it("não pede a coluna payload e agrega por provedor", async () => {
    resposta.value = {
      data: [
        {
          id: "1",
          event_id: "a",
          provider: "lalamove",
          processed_at: "2026-12-07T00:00:00Z",
        },
        {
          id: "2",
          event_id: "b",
          provider: "lalamove",
          processed_at: "2026-12-06T00:00:00Z",
        },
        {
          id: "3",
          event_id: "c",
          provider: "rodonaves",
          processed_at: "2026-12-05T00:00:00Z",
        },
      ],
      count: 120,
      error: null,
    };
    const { result } = renderHookWithQuery(() => useWebhookEventsProcessed());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(select.mock.calls[0][0]).not.toContain("payload");
    expect(result.current.data?.total).toBe(120);
    expect(result.current.data?.porProvedor).toEqual({
      lalamove: 2,
      rodonaves: 1,
    });
  });

  it("erro do banco vira erro, não lista vazia", async () => {
    resposta.value = {
      data: null,
      count: null,
      error: new Error("permission denied"),
    };
    const { result } = renderHookWithQuery(() => useWebhookEventsProcessed());
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
