import { describe, expect, it } from "vitest";

// Testa o contrato que estava quebrado (ficha 07-05): toda linha de
// user_sessions era gravada com is_current: true, então "outras sessões" ficava
// sempre vazio e o botão de desconectar não tinha o que apagar — e nada chamava
// signOut({ scope: "others" }), ou seja, nenhuma sessão era revogada de fato.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const fonte = readFileSync(
  join(process.cwd(), "src/hooks/auth/useDeviceSessions.ts"),
  "utf8",
);

// O prettier do lint-staged quebra chamada longa em varias linhas, entao as
// asserções de cadeia comparam a fonte sem espaço nenhum.
const semEspaco = fonte.replace(/\s+/g, "");

describe("useDeviceSessions — contrato de revogação", () => {
  it('desconectar outras usa signOut({ scope: "others" })', () => {
    expect(semEspaco).toContain('supabase.auth.signOut({scope:"others",})');
  });

  it("a sessão deste navegador é identificada por id guardado localmente", () => {
    expect(fonte).toContain(
      'const CHAVE_SESSAO_LOCAL = "loggi-flow.session-row-id"',
    );
    expect(fonte).toContain("guardarIdSessaoLocal(");
    expect(fonte).toContain("lerIdSessaoLocal(");
  });

  it("o insert devolve o id da linha (select/single) para poder guardá-lo", () => {
    expect(semEspaco).toContain('.select("id").single()');
  });

  it("as outras linhas do usuário deixam de ser is_current", () => {
    expect(fonte).toMatch(/update\(\{ is_current: false \}\)/);
    expect(fonte).toContain('.neq("id", idDesteNavegador)');
  });

  it("otherSessions sai da comparação com a sessão atual, não do booleano do banco", () => {
    expect(fonte).toContain(
      "sessions.filter((s) => s.id !== currentSession?.id)",
    );
  });

  it("remover outro aparelho não promete revogação que o cliente não faz", () => {
    expect(fonte).toContain("Aparelho removido da lista");
    expect(fonte).toContain("Desconectar todas as outras sessões");
  });
});

describe("chave do localStorage", () => {
  it("leitura e escrita sao protegidas por try/catch (aba privada bloqueia)", () => {
    // Sem o try/catch, localStorage bloqueado derrubaria o hook inteiro.
    expect(fonte).toContain(
      "return window.localStorage.getItem(`${CHAVE_SESSAO_LOCAL}.${userId}`)",
    );
    expect(fonte).toContain(
      "window.localStorage.setItem(`${CHAVE_SESSAO_LOCAL}.${userId}`, id)",
    );
    const trechoLeitura = fonte.slice(
      fonte.indexOf("function lerIdSessaoLocal"),
      fonte.indexOf("function guardarIdSessaoLocal"),
    );
    expect(trechoLeitura).toContain("try {");
    expect(trechoLeitura).toContain("} catch {");
  });
});
