import { describe, expect, it } from "vitest";
import {
  assertAtualizou,
  assertGravou,
  EscritaSemEfeitoError,
  MENSAGEM_CONFLITO_VERSAO,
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
