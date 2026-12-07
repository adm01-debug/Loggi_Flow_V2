import { describe, expect, it, vi } from "vitest";
import { paraComentario, registrarConfusao } from "./canalConfuso";

const enviar = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/telemetria", () => ({ enviarTelemetria: (...args: unknown[]) => enviar(...args) }));

describe("registrarConfusao", () => {
  it("grava rota, titulo e comentario no canal de navegacao", async () => {
    enviar.mockClear();
    await registrarConfusao("/coletas", "Coletas", "Nao entendi o botao Expedir", "u-1");

    expect(enviar).toHaveBeenCalledTimes(1);
    const [log, userId] = enviar.mock.calls[0];
    expect(userId).toBe("u-1");
    expect(log.category).toBe("navegacao");
    expect(log.message).toBe("confuso");
    expect(log.url).toBe("/coletas");
    expect(log.metadata).toEqual({
      tipo: "confuso",
      rota: "/coletas",
      rotulo: "Coletas",
      comentario: "Nao entendi o botao Expedir",
    });
  });
});

describe("paraComentario", () => {
  it("le a linha da telemetria como comentario", () => {
    expect(
      paraComentario({
        id: "c1",
        created_at: "2026-12-07T18:00:00.000Z",
        user_id: "u-1",
        metadata: { rota: "/coletas", rotulo: "Coletas", comentario: "confuso" },
      }),
    ).toEqual({
      id: "c1",
      criadoEm: "2026-12-07T18:00:00.000Z",
      rota: "/coletas",
      rotulo: "Coletas",
      comentario: "confuso",
      usuario: "u-1",
    });
  });

  it("tolera metadata ausente sem quebrar", () => {
    const comentario = paraComentario({ id: "c2", created_at: null, metadata: null, user_id: null });
    expect(comentario.rota).toBe("");
    expect(comentario.comentario).toBe("");
    expect(comentario.criadoEm).toBe("");
  });
});
