// Dicionário de códigos de rastreio aplicado ao normalizador — etapa 027 do
// PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// O que se mede: com o dicionário vazio nada muda (é aditivo); o que está em
// `codigos_rastreio` (etapa 016) manda na fase, na categoria, na severidade e no
// rótulo; código visto e não classificado aparece como pendência em vez de
// virar "em trânsito"; e o rastreio da Rodonaves usa o dicionário quando ele é
// passado.
import { describe, expect, it } from "vitest";
import {
  DICIONARIO_VAZIO,
  classificarEvento,
  codigosPendentes,
  consultarCodigo,
  criarDicionario,
  type LinhaCodigoRastreio,
} from "../../supabase/functions/_shared/carrierDicionarioCodigos.ts";
import {
  normalizeRTEEvent,
  type RTERawEvent,
} from "../../supabase/functions/_shared/rodonaves-events.ts";
import {
  codigosDesconhecidos,
  eventosOrdenados,
  statusDoEvento,
  ultimoEvento,
} from "../../supabase/functions/_shared/rodonaves-tracking.ts";

function linha(
  parcial: Partial<LinhaCodigoRastreio> & Pick<LinhaCodigoRastreio, "sistema" | "codigo">,
): LinhaCodigoRastreio {
  return { transportadora: "rodonaves", ...parcial };
}

const eventoEntregue: RTERawEvent = {
  system: "event",
  eventCode: 6,
  procedaCode: null,
  description: null,
  date: "2026-12-01T10:00:00Z",
};

describe("dicionário de códigos — etapa 016/027", () => {
  it("com dicionário vazio o evento é idêntico ao normalizador estático", () => {
    const classificado = classificarEvento(DICIONARIO_VAZIO, eventoEntregue);
    expect(classificado.evento).toEqual(normalizeRTEEvent(eventoEntregue));
    expect(classificado.fonte).toBe("estatico");
    expect(classificado.conhecido).toBe(true);
  });

  it("código que nem o banco nem o mapa estático conhecem fica pendente", () => {
    const classificado = classificarEvento(DICIONARIO_VAZIO, {
      system: "event",
      eventCode: 77,
      procedaCode: null,
      description: null,
      date: null,
    });
    expect(classificado.evento.phase).toBe("desconhecido");
    expect(classificado.conhecido).toBe(false);
    expect(classificado.fonte).toBe("desconhecido");
  });

  it("fase cadastrada no banco manda sobre o mapa estático", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "77", fase: "em_rota" }),
    ]);
    const classificado = classificarEvento(dicionario, {
      system: "event",
      eventCode: 77,
      procedaCode: null,
      description: null,
      date: null,
    });
    expect(classificado.evento.phase).toBe("em_rota");
    expect(classificado.conhecido).toBe(true);
    expect(classificado.fonte).toBe("dicionario");
  });

  it("linha marcada como desconhecida continua pendente mesmo com fase", () => {
    const dicionario = criarDicionario([
      linha({
        sistema: "event",
        codigo: "77",
        fase: "em_rota",
        conhecido: false,
      }),
    ]);
    const classificado = classificarEvento(dicionario, {
      system: "event",
      eventCode: 77,
      procedaCode: null,
      description: null,
      date: null,
    });
    expect(classificado.evento.phase).toBe("em_rota");
    expect(classificado.conhecido).toBe(false);
    expect(classificado.fonte).toBe("desconhecido");
  });

  it("categoria e severidade do banco vencem a exceção do mapa estático", () => {
    const dicionario = criarDicionario([
      linha({
        sistema: "proceda",
        codigo: "2",
        categoria: "avaria",
        severidade: "critico",
        rotulo: "Caixa amassada",
      }),
    ]);
    const classificado = classificarEvento(dicionario, {
      system: "event",
      eventCode: 3,
      procedaCode: 2,
      description: null,
      date: null,
    });
    expect(classificado.evento.exception).toBe("avaria");
    expect(classificado.evento.severity).toBe("critico");
    expect(classificado.evento.label).toBe("Caixa amassada");
  });

  it("proceda cadastrado sem categoria neutraliza a exceção do estático", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "proceda", codigo: "8", categoria: null }),
    ]);
    const classificado = classificarEvento(dicionario, {
      system: "event",
      eventCode: 3,
      procedaCode: 8,
      description: null,
      date: null,
    });
    expect(classificado.evento.exception).toBeNull();
    expect(classificado.evento.phase).toBe("em_rota");
  });

  it("descrição enviada pela transportadora vence o rótulo do banco", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "6", rotulo: "Rótulo do banco" }),
    ]);
    const classificado = classificarEvento(dicionario, {
      ...eventoEntregue,
      description: "Entregue ao destinatário",
    });
    expect(classificado.evento.label).toBe("Entregue ao destinatário");
  });

  it("rótulo do banco é usado quando a API não manda descrição", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "6", rotulo: "Rótulo do banco" }),
    ]);
    const classificado = classificarEvento(dicionario, eventoEntregue);
    expect(classificado.evento.label).toBe("Rótulo do banco");
  });

  it("banco decide fase de StepCode e isFinal acompanha", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "step", codigo: "302", fase: "entregue" }),
    ]);
    const classificado = classificarEvento(dicionario, {
      system: "step",
      stepCode: 302,
      description: null,
      date: null,
    });
    expect(classificado.evento.phase).toBe("entregue");
    expect(classificado.evento.isFinal).toBe(true);
  });

  it("linha com sistema inválido ou código vazio é descartada", () => {
    const dicionario = criarDicionario([
      // @ts-expect-error sistema fora do enum do banco
      linha({ sistema: "outro", codigo: "1", fase: "coletado" }),
      linha({ sistema: "event", codigo: "   ", fase: "coletado" }),
      linha({ sistema: "event", codigo: "5", fase: "coletado" }),
    ]);
    expect(dicionario.tamanho).toBe(1);
  });

  it("dicionário carregado para uma transportadora ignora as outras", () => {
    const dicionario = criarDicionario(
      [
        linha({ sistema: "event", codigo: "9", fase: "em_rota" }),
        linha({
          transportadora: "lalamove",
          sistema: "event",
          codigo: "9",
          fase: "entregue",
        }),
      ],
      "rodonaves",
    );
    expect(dicionario.tamanho).toBe(1);
    expect(
      consultarCodigo(dicionario, "event", 9)?.fase,
    ).toBe("em_rota");
  });

  it("consulta normaliza o código como o normalizador ('06' = '6')", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "6", fase: "entregue" }),
    ]);
    expect(consultarCodigo(dicionario, "event", "06")?.fase).toBe("entregue");
    expect(consultarCodigo(dicionario, "event", null)).toBeNull();
  });

  it("lista de pendências traz só conhecido = false, ordenado", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "9", fase: "em_rota" }),
      linha({ sistema: "step", codigo: "302", conhecido: false }),
      linha({ sistema: "event", codigo: "77", conhecido: false }),
    ]);
    expect(codigosPendentes(dicionario).map((l) => `${l.sistema}:${l.codigo}`))
      .toEqual(["event:77", "step:302"]);
  });
});

describe("rastreio da Rodonaves com dicionário", () => {
  const payload = {
    events: [
      {
        eventCode: 9,
        procedaCode: null,
        date: "2026-12-01T10:00:00Z",
        description: null,
      },
    ],
  };

  it("sem dicionário, código novo continua desconhecido e não mexe no status", () => {
    const ordenados = eventosOrdenados(payload);
    expect(ordenados[0].evento.phase).toBe("desconhecido");
    expect(statusDoEvento(ordenados[0])).toBeNull();
  });

  it("com dicionário, o mesmo código vira fase e mexe no status", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "9", fase: "em_rota" }),
    ]);
    const ordenados = eventosOrdenados(payload, dicionario);
    expect(ordenados[0].evento.phase).toBe("em_rota");
    expect(statusDoEvento(ordenados[0])).toBe("saiu_entrega");
  });

  it("código novo vira pendência em vez de sumir do rastreio", () => {
    expect(codigosDesconhecidos(payload)).toEqual([
      { sistema: "event", codigo: "9" },
    ]);
  });

  it("código já classificado não vira pendência", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "9", fase: "em_rota" }),
    ]);
    expect(codigosDesconhecidos(payload, dicionario)).toEqual([]);
    const comProceda = {
      events: [{ eventCode: 3, procedaCode: 55, date: null, description: null }],
    };
    expect(codigosDesconhecidos(comProceda)).toEqual([
      { sistema: "proceda", codigo: "55" },
    ]);
  });

  it("último evento também aceita o dicionário", () => {
    const dicionario = criarDicionario([
      linha({ sistema: "event", codigo: "9", fase: "entregue" }),
    ]);
    expect(ultimoEvento(payload, dicionario)?.evento.phase).toBe("entregue");
  });
});