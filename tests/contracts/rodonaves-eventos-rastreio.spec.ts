/**
 * Etapa 051 — trilha persistida do rastreio Rodonaves.
 *
 * A tabela `eventos_rastreio` (etapa 015) existia particionada e sem nenhum
 * escritor: o sync só mudava `entregas.status`. Estes testes fixam a conversão
 * evento -> linha (data, código, fase, exceção) e garantem que o
 * `sync-tracking` realmente escreve a tabela.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  eventoParaLinha,
  linhasDeEventos,
  type EventoRastreio,
} from "../../supabase/functions/_shared/rodonaves-tracking";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

function blocoSyncTracking(): string {
  const inicio = EDGE.indexOf('case "sync-tracking":');
  return EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
}

const evento = (extra: Partial<EventoRastreio["evento"]> = {}): EventoRastreio => ({
  evento: {
    system: "event",
    phase: "em_rota",
    exception: null,
    severity: "info",
    isFinal: false,
    label: "Em rota de entrega",
    rawCode: "12",
    date: "2026-12-10T08:00:00",
    ...extra,
  },
  descricao: "Saiu para entrega",
  data: "2026-12-10T08:00:00",
  codigoOriginal: "12",
});

describe("eventoParaLinha", () => {
  it("converte o evento em linha com codigo, fase e descricao", () => {
    const linha = eventoParaLinha("envio-1", evento());
    expect(linha).toMatchObject({
      envio_id: "envio-1",
      codigo_original: "12",
      codigo_normalizado: "12",
      fase: "em_rota",
      descricao: "Saiu para entrega",
      motivo: null,
      fonte: "rodonaves-tracking",
    });
    // 08:00 em Brasília = 11:00 UTC.
    expect(linha?.ocorrido_em).toBe("2026-12-10T11:00:00.000Z");
  });

  it("aceita a data do portal em dd/mm/aaaa hh:mm", () => {
    const linha = eventoParaLinha(
      "envio-1",
      evento({ date: "19/06/2026 08:00" }),
    );
    expect(linha?.ocorrido_em).toBe("2026-06-19T11:00:00.000Z");
  });

  it("preserva zeros a esquerda no codigo original", () => {
    const linha = eventoParaLinha(
      "envio-1",
      { ...evento({ rawCode: "1" }), codigoOriginal: "01" },
    );
    expect(linha?.codigo_original).toBe("01");
    expect(linha?.codigo_normalizado).toBe("1");
  });

  it("descarta evento sem data: a particao depende dela", () => {
    expect(
      eventoParaLinha("envio-1", { ...evento({ date: null }), data: null }),
    ).toBeNull();
  });

  it("descarta evento sem codigo: a unicidade depende dele", () => {
    const linha = eventoParaLinha("envio-1", {
      ...evento({ rawCode: "  " }),
      codigoOriginal: "  ",
    });
    expect(linha).toBeNull();
  });

  it("preserva a excecao como motivo e usa o rotulo quando nao ha descricao", () => {
    const linha = eventoParaLinha("envio-1", {
      ...evento({ phase: "desconhecido", exception: "extravio" }),
      descricao: null,
    });
    expect(linha?.motivo).toBe("extravio");
    expect(linha?.descricao).toBe("Em rota de entrega");
  });

  it("permite trocar a fonte do evento", () => {
    expect(eventoParaLinha("envio-1", evento(), "rodonaves-webhook")?.fonte).toBe(
      "rodonaves-webhook",
    );
  });
});

describe("linhasDeEventos", () => {
  const payload = {
    Data: [
      {
        events: [
          {
            eventCode: "12",
            description: "Saiu para entrega",
            date: "2026-12-10T08:00:00",
          },
          {
            eventCode: "01",
            description: "Coletado",
            date: "2026-12-09T10:30:00",
          },
          { eventCode: "99", description: "Sem data", date: "" },
        ],
      },
    ],
  };

  it("converte todos os eventos e descarta os sem data", () => {
    const linhas = linhasDeEventos("envio-9", payload);
    expect(linhas.map((linha) => linha.codigo_original)).toEqual(["12", "01"]);
    expect(linhas.every((linha) => linha.envio_id === "envio-9")).toBe(true);
  });

  it("mantem a ordem do mais recente para o mais antigo", () => {
    const linhas = linhasDeEventos("envio-9", payload);
    expect(Date.parse(linhas[0].ocorrido_em)).toBeGreaterThan(
      Date.parse(linhas[1].ocorrido_em),
    );
  });
});

describe("contrato do sync-tracking", () => {
  it("grava a trilha em eventos_rastreio", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("linhasDeEventos(");
    expect(bloco).toContain('from("eventos_rastreio")');
    expect(bloco).toContain("onConflict");
  });

  it("passa o envio antes do payload (trocados, a trilha sai sempre vazia)", () => {
    expect(blocoSyncTracking()).toMatch(/linhasDeEventos\(\s*envioId,\s*trackingData,/);
  });

  it("garante o envio em envios_transportadora", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("garantirEnvioDaEntrega(");
    expect(bloco).toContain('from("envios_transportadora")');
  });

  it("uma falha na trilha nao interrompe o restante do sync", () => {
    expect(blocoSyncTracking()).toContain("Falha ao gravar a trilha");
  });
});
