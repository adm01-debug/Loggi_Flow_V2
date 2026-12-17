import { describe, expect, it, vi, afterEach } from "vitest";
import { classificarFalha } from "@/components/common/ErrorState";
import {
  descreverFalha,
  mensagemDeFalha,
  textoDeFalha,
} from "./mensagensErro";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("mensagemDeFalha (etapas 108-110)", () => {
  it("sem conexão manda verificar a rede", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const m = mensagemDeFalha("salvar a transportadora", new Error("qualquer"));

    expect(m.titulo).toBe("Não foi possível salvar a transportadora");
    expect(m.acao).toBe("conectar");
    expect(m.oQueFazer).toMatch(/Wi-Fi|cabo/i);
  });

  it("tempo esgotado pede para aguardar", () => {
    const m = mensagemDeFalha("carregar os despachos", { status: 504 });

    expect(m.acao).toBe("aguardar");
    expect(m.explicacao).toMatch(/demorou/i);
  });

  it("falha do servidor e do sistema, não da conexão do usuário", () => {
    const m = mensagemDeFalha("gerar o PDF", new Error("HTTP 502 Bad Gateway"));

    expect(m.acao).toBe("suporte");
    expect(m.explicacao).toMatch(/lado do sistema/i);
  });

  it("registro duplicado explica que o certo é editar o existente", () => {
    const m = mensagemDeFalha("cadastrar o cliente", {
      message: 'duplicate key value violates unique constraint "clientes_cnpj_key"',
      code: "23505",
    });

    expect(m.explicacao).toMatch(/Já existe/i);
    expect(m.oQueFazer).toMatch(/edite/i);
    expect(m.detalhe).toContain("clientes_cnpj_key");
  });

  it("sem permissão pede liberar o acesso com um administrador", () => {
    const m = mensagemDeFalha("excluir a regra", {
      message: "new row violates row-level security policy",
    });

    expect(m.acao).toBe("suporte");
    expect(m.oQueFazer).toMatch(/administrador/i);
  });

  it("mensagem de negócio já escrita em português vira a explicação", () => {
    const m = mensagemDeFalha("salvar", new Error("Informe o peso da carga"));

    expect(m.explicacao).toBe("Informe o peso da carga");
    expect(m.acao).toBe("repetir");
  });

  it("texto técnico não vai para o título: vai para o detalhe", () => {
    const m = mensagemDeFalha("salvar", new Error('syntax error at or near "FROM"'));

    expect(m.explicacao).not.toContain("syntax error");
    expect(m.detalhe).toContain("syntax error");
    expect(m.acao).toBe("suporte");
  });

  it("textoDeFalha junta o que falhou, o porquê e o que fazer", () => {
    const txt = textoDeFalha("atualizar o status", { status: 500 });

    expect(txt.startsWith("Não foi possível atualizar o status.")).toBe(true);
    expect(txt).toMatch(/Tente de novo em instantes/);
  });

  it("descreverFalha monta só a explicação para um título da tela", () => {
    const txt = descreverFalha(new TypeError("Failed to fetch"));

    expect(txt).toMatch(/A comunicação com o servidor foi interrompida/);
    expect(txt).not.toMatch(/Não foi possível/);
  });

  it("o catálogo e o ErrorState concordam sobre o tipo da falha", () => {
    expect(classificarFalha({ status: 500 })).toBe("servidor");
    expect(mensagemDeFalha("x", { status: 500 }).acao).toBe("suporte");
    expect(classificarFalha({ status: 504 })).toBe("timeout");
    expect(mensagemDeFalha("x", { status: 504 }).acao).toBe("aguardar");
  });
});

describe("etapa 075 item 3: 403 no reagendamento da coleta", () => {
  it("aponta as datas disponiveis em vez de mandar pedir acesso", () => {
    const m = mensagemDeFalha("erro ao reagendar a coleta", { status: 403 });

    expect(m.explicacao).toMatch(/não liberou o reagendamento/i);
    expect(m.oQueFazer).toMatch(/Datas disponíveis/);
    expect(m.oQueFazer).not.toMatch(/administrador/i);
  });

  it("403 em outra acao continua pedindo liberacao de acesso", () => {
    const m = mensagemDeFalha("salvar a transportadora", { status: 403 });

    expect(m.oQueFazer).toMatch(/administrador/i);
  });
});

describe("etapa 044: cotacao vencida na transportadora", () => {
  it("explica que precisa recotar antes de repetir", () => {
    const m = mensagemDeFalha(
      "atualizar o contato",
      new Error("Cotação expirada na Rodonaves"),
    );

    expect(m.explicacao).toBe("A cotação na transportadora já venceu.");
    expect(m.oQueFazer).toMatch(/Recotar/);
    expect(m.acao).toBe("repetir");
    expect(m.detalhe).toContain("expirada");
  });

  it("reconhece o texto em ingles da API", () => {
    const m = mensagemDeFalha(
      "vincular a NF-e",
      new Error("Quotation expired: validity 2026-12-01"),
    );

    expect(m.explicacao).toBe("A cotação na transportadora já venceu.");
  });

  it("prazo vencido de outro assunto nao vira cotacao", () => {
    const m = mensagemDeFalha(
      "salvar o contrato",
      new Error("Contrato vencido em 2025"),
    );

    expect(m.explicacao).not.toBe("A cotação na transportadora já venceu.");
  });
});