import { describe, expect, it } from "vitest";
import {
  MOTIVOS_COMPROVANTE,
  motivoDoBloqueioHq,
  permiteComprovanteHq,
  rotuloDoMotivo,
} from "./comprovanteHq";

describe("comprovante em alta qualidade (etapa 069)", () => {
  it("rotina nao usa a rota sem compressao", () => {
    expect(permiteComprovanteHq("rotina")).toBe(false);
    expect(motivoDoBloqueioHq("rotina")).toMatch(/disputa ou auditoria/);
  });

  it("disputa e auditoria liberam a rota", () => {
    expect(permiteComprovanteHq("disputa")).toBe(true);
    expect(permiteComprovanteHq("auditoria")).toBe(true);
    expect(motivoDoBloqueioHq("disputa")).toBeNull();
    expect(motivoDoBloqueioHq("auditoria")).toBeNull();
  });

  it("todo motivo tem rotulo legivel e a rotina vem primeiro", () => {
    expect(MOTIVOS_COMPROVANTE[0].valor).toBe("rotina");
    for (const opcao of MOTIVOS_COMPROVANTE) {
      expect(opcao.rotulo.length).toBeGreaterThan(3);
    }
    expect(rotuloDoMotivo("auditoria")).toMatch(/Auditoria/);
  });
});
