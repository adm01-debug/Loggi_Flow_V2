// E050 / UI-RastreamentoPublico-01: a tela publica de rastreio nao lia `isError`
// da consulta. Uma queda de rede ou falha da RPC caia no mesmo "Código não
// encontrado" de quem digitou errado, e o cliente desistia de buscar.
import { describe, expect, it } from "vitest";
import { avisoRastreioPublico } from "@/lib/rastreioPublico";

describe("avisoRastreioPublico", () => {
  it("falha ao carregar nao vira 'codigo nao encontrado'", () => {
    const aviso = avisoRastreioPublico(true, true);
    expect(aviso.titulo).not.toBe("Código não encontrado");
    expect(aviso.titulo).toBe("Não foi possível consultar agora");
  });

  it("falha ao carregar manda tentar de novo", () => {
    expect(avisoRastreioPublico(true, true).descricao).toMatch(/Tente de novo/i);
  });

  it("falha tem prioridade sobre 'consulta desativada' mal conhecida", () => {
    // Enquanto `consultaHabilitada` e undefined e a consulta falhou, o cliente
    // precisa saber que foi erro tecnico, nao que a busca sumiu.
    expect(avisoRastreioPublico(undefined, true).titulo).toBe(
      "Não foi possível consultar agora",
    );
  });

  it("codigo realmente inexistente continua com o texto de sempre", () => {
    const aviso = avisoRastreioPublico(true, false);
    expect(aviso.titulo).toBe("Código não encontrado");
    expect(aviso.permiteNovaBusca).toBe(true);
  });

  it("consulta desativada mantem o aviso e nao deixa nova busca", () => {
    const aviso = avisoRastreioPublico(false, false);
    expect(aviso.titulo).toBe("Consulta pública desativada");
    expect(aviso.permiteNovaBusca).toBe(false);
  });
});
