import { describe, expect, it } from "vitest";
import {
  decidirGateMfa,
  decidirPorFatores,
  idDaSessaoDoToken,
} from "@/lib/gateMfa";

// Ficha 07-01: o 2FA era decorativo — nada consultava o nível da sessão depois
// do login, e falha na consulta era tratada como "conta sem 2FA".
describe("decidirGateMfa", () => {
  it("exige o segundo fator quando a conta tem fator e a sessão está em aal1", () => {
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: "aal2" })).toBe(
      "exigir_segundo_fator",
    );
  });

  it("libera quando a sessão já está em aal2", () => {
    expect(decidirGateMfa({ currentLevel: "aal2", nextLevel: "aal2" })).toBe(
      "liberado",
    );
  });

  it("libera conta sem 2FA configurado (nextLevel aal1)", () => {
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: "aal1" })).toBe(
      "liberado",
    );
  });

  // "não falei com o servidor" é falha transitória, não bloqueio: trancar aqui
  // tirava o acesso de quem nem tem 2FA só porque a rede oscilou. "indeterminado"
  // ficou reservado para o caso com evidência de 2FA (o nível afirmou que falta
  // elevar e a lista de fatores não respondeu) — ver useMfaGate.
  it("não libera nem tranca quando a consulta falhou", () => {
    expect(
      decidirGateMfa({
        currentLevel: "aal1",
        nextLevel: "aal2",
        erro: new Error("rede"),
      }),
    ).toBe("falha_transitoria");
    expect(decidirGateMfa({ currentLevel: null, nextLevel: null })).toBe(
      "falha_transitoria",
    );
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: undefined })).toBe(
      "falha_transitoria",
    );
  });

  it("erro tem precedência sobre níveis que pareceriam liberados", () => {
    // Senão um erro com corpo parcial viraria "liberado" — a saída silenciosa.
    expect(
      decidirGateMfa({
        currentLevel: "aal2",
        nextLevel: "aal2",
        erro: { message: "x" },
      }),
    ).toBe("falha_transitoria");
  });
});

describe("decidirPorFatores (desempate quando o nível não respondeu)", () => {
  it("exige o segundo fator se a conta tem fator verificado", () => {
    expect(decidirPorFatores({ temFatorVerificado: true })).toBe(
      "exigir_segundo_fator",
    );
  });

  it("libera se a conta não tem fator verificado", () => {
    expect(decidirPorFatores({ temFatorVerificado: false })).toBe("liberado");
  });

  it("sem resposta da lista de fatores segue sem evidência, não em bloqueio", () => {
    expect(decidirPorFatores({ temFatorVerificado: null })).toBe(
      "falha_transitoria",
    );
    expect(
      decidirPorFatores({ temFatorVerificado: false, erro: new Error("x") }),
    ).toBe("falha_transitoria");
  });
});

describe("idDaSessaoDoToken (a decisão é de uma sessão, não de um usuário)", () => {
  const token = (claims: Record<string, unknown>) =>
    `cabecalho.${btoa(JSON.stringify(claims))
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")}.assinatura`;

  it("dois logins do MESMO usuário têm identidades diferentes", () => {
    // Era a regressão: chave por `user.id` sobrevivia ao logout (SPA, sem
    // reload) e a sessão AAL1 do login seguinte herdava o "liberado".
    const a = idDaSessaoDoToken(token({ session_id: "s-a", aal: "aal1" }));
    const b = idDaSessaoDoToken(token({ session_id: "s-b", aal: "aal1" }));
    expect(a).not.toBe(b);
    expect(a).toBe("s-a:aal1");
  });

  it("o refresh do token mantém a identidade da sessão", () => {
    const antes = token({ session_id: "s-a", aal: "aal2", iat: 1 });
    const depois = token({ session_id: "s-a", aal: "aal2", iat: 2 });
    expect(antes).not.toBe(depois);
    expect(idDaSessaoDoToken(antes)).toBe(idDaSessaoDoToken(depois));
  });

  it("elevar a sessão para aal2 muda a identidade (o portão reavalia)", () => {
    expect(
      idDaSessaoDoToken(token({ session_id: "s-a", aal: "aal1" })),
    ).not.toBe(idDaSessaoDoToken(token({ session_id: "s-a", aal: "aal2" })));
  });

  it("token ilegível ou sem session_id cai no próprio token, nunca em identidade compartilhada", () => {
    expect(idDaSessaoDoToken("nao-e-jwt")).toBe("nao-e-jwt");
    expect(idDaSessaoDoToken("a.$$$.c")).toBe("a.$$$.c");
    const semId = token({ aal: "aal1" });
    expect(idDaSessaoDoToken(semId)).toBe(semId);
    expect(idDaSessaoDoToken(null)).toBe("");
    expect(idDaSessaoDoToken(undefined)).toBe("");
  });
});
