import { describe, expect, it } from "vitest";
import {
  assertAtualizou,
  assertGravou,
  EscritaSemEfeitoError,
  MENSAGEM_CONFLITO_VERSAO,
  versaoMudou,
} from "./conflitoVersao";

describe("assertAtualizou", () => {
  it("lanca quando nenhuma linha foi afetada", () => {
    expect(() => assertAtualizou(0)).toThrow(MENSAGEM_CONFLITO_VERSAO);
    expect(() => assertAtualizou(0)).toThrow(/registro alterado por outro usu/);
  });

  it("nao lanca quando a linha foi afetada", () => {
    expect(() => assertAtualizou(1)).not.toThrow();
  });

  it("nao lanca quando o update nao pediu count", () => {
    expect(() => assertAtualizou(null)).not.toThrow();
    expect(() => assertAtualizou(undefined)).not.toThrow();
  });
});

/**
 * `assertGravou` cobre a escrita sem travamento otimista: zero linha ali vem do RLS
 * que esconde a linha (UPDATE/DELETE so para admin em 51 tabelas) ou do registro que
 * nao existe mais. Culpar "outro usuario", como a mensagem de conflito faz, seria
 * mentir sobre a causa.
 */
describe("assertGravou", () => {
  it("lanca EscritaSemEfeitoError quando nenhuma linha foi afetada", () => {
    expect(() => assertGravou(0, "Salvar a ocorrência")).toThrow(
      EscritaSemEfeitoError,
    );
  });

  it("diz a acao, a causa provavel e o que fazer", () => {
    expect(() => assertGravou(0, "Remover o alerta")).toThrow(
      /Remover o alerta.*permissão.*Recarregue a tela/s,
    );
  });

  it("nao usa a mensagem de conflito de versao", () => {
    expect(() => assertGravou(0, "Salvar")).not.toThrow(
      MENSAGEM_CONFLITO_VERSAO,
    );
  });

  it("nao lanca quando a linha foi afetada", () => {
    expect(() => assertGravou(1, "Salvar")).not.toThrow();
    expect(() => assertGravou(3, "Salvar")).not.toThrow();
  });

  it("nao lanca quando a escrita nao pediu count", () => {
    expect(() => assertGravou(null, "Salvar")).not.toThrow();
    expect(() => assertGravou(undefined, "Salvar")).not.toThrow();
  });
});

/**
 * `clientes` e `fornecedores` nao tem coluna `version`: a versao vem de
 * `updated_at`, estampado pelo gatilho a cada escrita.
 */
describe("versaoMudou", () => {
  it("acusa mudanca quando o updated_at e outro", () => {
    expect(
      versaoMudou("2026-12-07T10:00:00.000Z", "2026-12-07T10:05:00.000Z"),
    ).toBe(true);
  });

  it("nao acusa nada quando o updated_at e o mesmo", () => {
    expect(
      versaoMudou("2026-12-07T10:00:00.000Z", "2026-12-07T10:00:00.000Z"),
    ).toBe(false);
  });

  it("sem versao carregada nao ha o que comparar", () => {
    expect(versaoMudou(null, "2026-12-07T10:00:00.000Z")).toBe(false);
    expect(versaoMudou(undefined, null)).toBe(false);
  });

  it("linha sem updated_at (anterior ao gatilho) nao vira conflito", () => {
    expect(versaoMudou("2026-12-07T10:00:00.000Z", null)).toBe(false);
  });
});
