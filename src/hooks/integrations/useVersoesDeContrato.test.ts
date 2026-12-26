import { describe, expect, it } from "vitest";
import { aindaUsaV1, resumirVersoes } from "./useVersoesDeContrato";

const entrega = (
  transportadora_id: string | null,
  contract_version: string | null,
  created_at: string,
) => ({ transportadora_id, contract_version, created_at });

describe("resumirVersoes", () => {
  it("conta versoes por parceiro e marca a mais recente", () => {
    const r = resumirVersoes(
      [
        entrega("RTE", "v1", "2026-12-01T10:00:00Z"),
        entrega("RTE", "v2", "2026-12-02T10:00:00Z"),
        entrega("RTE", "v1", "2026-12-01T11:00:00Z"),
      ],
      [],
    );
    expect(r).toHaveLength(1);
    expect(r[0].versoes).toEqual({ v1: 2, v2: 1 });
    expect(r[0].ultima).toBe("v2");
  });

  it("entrega antiga sem versao gravada conta como v1", () => {
    const r = resumirVersoes([entrega("LOG", null, "2026-12-01T10:00:00Z")], []);
    expect(r[0].versoes).toEqual({ v1: 1 });
  });

  it("ignora entrega sem parceiro identificado", () => {
    expect(resumirVersoes([entrega(null, "v1", "2026-12-01T10:00:00Z")], []))
      .toEqual([]);
  });

  it("agrupa campos recusados por total e inclui parceiro sem entrega", () => {
    const recusa = (parceiro: string, campo: string | null, codigo = "required") => ({
      id: 1,
      parceiro,
      versao: "v1",
      codigo,
      campo,
      mensagem: "x",
      criado_em: "2026-12-01T10:00:00Z",
    });
    const r = resumirVersoes(
      [],
      [
        recusa("nexus", "occurred_at"),
        recusa("nexus", "occurred_at"),
        recusa("nexus", "event_id"),
        recusa("lalamove", null, "INVALID_SIGNATURE"),
      ],
    );
    const nexus = r.find((l) => l.parceiro === "nexus");
    expect(nexus?.camposRecusados).toEqual([
      { campo: "occurred_at", total: 2 },
      { campo: "event_id", total: 1 },
    ]);
    // Sem campo, a linha cai no codigo — nao some do painel.
    expect(r.find((l) => l.parceiro === "lalamove")?.camposRecusados).toEqual([
      { campo: "INVALID_SIGNATURE", total: 1 },
    ]);
  });
});

describe("aindaUsaV1", () => {
  it("lista so quem tem entrega em v1", () => {
    const r = resumirVersoes(
      [
        entrega("A", "v1", "2026-12-01T10:00:00Z"),
        entrega("B", "v2", "2026-12-01T10:00:00Z"),
      ],
      [],
    );
    expect(aindaUsaV1(r)).toEqual(["A"]);
  });
});
