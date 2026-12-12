import { describe, expect, it } from "vitest";
import {
  passosDetalhados,
  passosParaLinhas,
  precisaDosPassos,
} from "./passosDetalhados";

describe("passosDetalhados", () => {
  it("lê envelope do edge com steps em camelCase", () => {
    const passos = passosDetalhados({
      success: true,
      data: {
        steps: [
          {
            stepCode: "204",
            typeUnity: "CTC",
            unity: "SAO",
            city: "São Paulo",
            state: "SP",
            date: "2026-12-10T08:35:00",
            description: "Coleta realizada",
          },
        ],
      },
    });
    expect(passos).toHaveLength(1);
    expect(passos[0]).toMatchObject({
      codigo: "204",
      fase: "coletado",
      tipoUnidade: "CTC",
      tipoUnidadeRotulo: "Centro de Triagem Centralizada",
      unidade: "SAO",
      cidade: "São Paulo",
      uf: "SP",
      data: "2026-12-10",
      hora: "08:35",
      descricao: "Coleta realizada",
    });
  });

  it("aceita lista solta e PascalCase", () => {
    const passos = passosDetalhados([
      { StepCode: 206, TypeUnity: "FRQ", Unity: "CWB", Date: "2026-12-11T14:00:00" },
      { StepCode: 205, Date: "2026-12-11" },
    ]);
    expect(passos.map((p) => p.codigo)).toEqual(["206", "205"]);
    expect(passos[0].tipoUnidadeRotulo).toBe("Frequência (rota fixa entre hubs)");
    expect(passos[1].hora).toBe("");
    expect(passos[1].descricao).toBe("Passo 205");
  });

  it("descarta passo sem StepCode e não confunde com EventCode", () => {
    const passos = passosDetalhados({
      steps: [{ eventCode: "1" }, { stepCode: "209" }],
    });
    expect(passos.map((p) => p.codigo)).toEqual(["209"]);
    expect(passos[0].fase).toBe("no_destino");
  });

  it("payload vazio ou inválido devolve lista vazia", () => {
    expect(passosDetalhados(null)).toEqual([]);
    expect(passosDetalhados("texto")).toEqual([]);
    expect(passosDetalhados({})).toEqual([]);
  });
});

describe("precisaDosPassos", () => {
  it("pede passos em exceção ou com mudança de fase", () => {
    expect(precisaDosPassos({ emExcecao: true, houveMudanca: false })).toBe(true);
    expect(precisaDosPassos({ emExcecao: false, houveMudanca: true })).toBe(true);
  });

  it("poupa cota quando nada mudou", () => {
    expect(precisaDosPassos({ emExcecao: false, houveMudanca: false })).toBe(false);
  });
});

describe("passosParaLinhas", () => {
  it("grava o StepCode como fonte própria, sem misturar com EventCode", () => {
    const linhas = passosParaLinhas("envio-1", {
      steps: [
        {
          stepCode: "209",
          typeUnity: "CTC",
          unity: "SAO",
          date: "2026-12-11T09:10:00",
          description: "Chegou ao destino",
        },
        { eventCode: "1", date: "2026-12-11T10:00:00" },
        { stepCode: "205", date: "" },
      ],
    });
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      envio_id: "envio-1",
      codigo_original: "209",
      codigo_normalizado: "209",
      fase: "no_destino",
      fonte: "rodonaves-steps",
      descricao: "Chegou ao destino · SAO",
    });
    expect(linhas[0].ocorrido_em).toBe("2026-12-11T12:10:00.000Z");
  });
});
