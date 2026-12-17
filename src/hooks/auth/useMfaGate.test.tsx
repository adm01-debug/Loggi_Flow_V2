import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Grupo E: antes disto o hook que DECIDE o portao nao tinha teste nenhum —
// trocar o corpo de `avaliarGate` por `return { decisao: "liberado" }` matava a
// feature com o contrato de fonte verde.
const mocks = vi.hoisted(() => ({
  nivel: vi.fn(),
  fatores: vi.fn(),
  auth: {
    user: null as { id: string } | null,
    session: null as { access_token: string } | null,
    isLoading: false,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      mfa: {
        getAuthenticatorAssuranceLevel: () => mocks.nivel(),
        listFactors: () => mocks.fatores(),
      },
    },
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => mocks.auth,
}));

import { MfaGateProvider, useMfaGate } from "@/hooks/auth/useMfaGate";

const nivelOk = (currentLevel: string, nextLevel: string) =>
  Promise.resolve({ data: { currentLevel, nextLevel }, error: null });

const fator = (id: string, factor_type: string, status = "verified") => ({
  id,
  factor_type,
  status,
});

const comTotp = (id = "t1") => ({
  data: { all: [fator(id, "totp")], totp: [fator(id, "totp")] },
  error: null,
});

/**
 * Access token falso no formato do Supabase: o portao se identifica pelo claim
 * `session_id` + `aal` (ver `idDaSessaoDoToken`). `ruido` muda o texto do token
 * sem mudar a sessao — e o que o refresh de token faz a cada ~1h.
 */
const token = (sessionId: string, aal: string, ruido = "") =>
  `cabecalho.${btoa(JSON.stringify({ session_id: sessionId, aal, ruido }))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")}.assinatura`;

const entra = (id: string, sessionId: string, aal = "aal1", ruido = "") => {
  mocks.auth = {
    user: { id },
    session: { access_token: token(sessionId, aal, ruido) },
    isLoading: false,
  };
};
const sai = () => {
  mocks.auth = { user: null, session: null, isLoading: false };
};

function Sonda() {
  const { decisao, fatorId, revalidar } = useMfaGate();
  return (
    <button data-testid="portao" data-fator={fatorId ?? ""} onClick={revalidar}>
      {decisao}
    </button>
  );
}

/** `rota` imita src/App.tsx:117 (`key={location.pathname}`): a navegacao
 * remonta a arvore abaixo do provider, nunca o provider. */
function Arvore({ rota = "/" }: { rota?: string }) {
  return (
    <MfaGateProvider>
      <div key={rota}>
        <Sonda />
      </div>
    </MfaGateProvider>
  );
}

const lido = () => screen.getByTestId("portao").textContent;
const esperaDecisao = (esperada: string) =>
  waitFor(() => expect(lido()).toBe(esperada));

beforeEach(() => {
  mocks.nivel.mockReset();
  mocks.fatores.mockReset();
  sai();
});

describe("useMfaGate", () => {
  it("libera conta sem 2FA sem consultar a lista de fatores", async () => {
    entra("u-sem-2fa", "s1", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal1"));

    render(<Arvore />);
    await esperaDecisao("liberado");
    expect(mocks.fatores).not.toHaveBeenCalled();
  });

  it("exige o codigo quando ha TOTP verificado e a sessao esta em aal1", async () => {
    entra("u-totp", "s1", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue(comTotp("t1"));

    render(<Arvore />);
    await esperaDecisao("exigir_segundo_fator");
    expect(screen.getByTestId("portao").dataset.fator).toBe("t1");
  });

  // Achado 1: src/App.tsx:117 usa key={location.pathname}, logo toda navegacao
  // remonta o ProtectedRoute. Com a decisao dentro dele, cada rota reavaliava o
  // portao e voltava para "carregando" (= spinner de tela cheia).
  it("navegar entre rotas nao volta para carregando nem reconsulta o servidor", async () => {
    entra("u-remonte", "s1", "aal2");
    mocks.nivel.mockImplementation(() => nivelOk("aal2", "aal2"));

    const { rerender } = render(<Arvore rota="/" />);
    await esperaDecisao("liberado");
    expect(mocks.nivel).toHaveBeenCalledTimes(1);

    rerender(<Arvore rota="/coletas" />);
    // Sincrono, sem await: nenhuma janela de "carregando" na navegacao.
    expect(lido()).toBe("liberado");
    rerender(<Arvore rota="/envios" />);
    expect(lido()).toBe("liberado");
    expect(mocks.nivel).toHaveBeenCalledTimes(1);
  });

  // REGRESSAO da rodada 1: a decisao vivia num Map de modulo chaveado por
  // `user.id`, nunca invalidado, e o logout nao recarrega a pagina (SPA). O
  // login seguinte, AAL1, herdava o "liberado" da sessao anterior e entrava sem
  // digitar codigo nenhum. A chave agora e a SESSAO (session_id + aal).
  it("logout e login na mesma aba: a sessao nova exige o codigo de novo", async () => {
    entra("u-1", "sessao-A", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue(comTotp("t1"));

    const { rerender } = render(<Arvore />);
    await esperaDecisao("exigir_segundo_fator");

    // Digita o codigo: a sessao e elevada no lugar (mesmo session_id, aal2).
    mocks.nivel.mockImplementation(() => nivelOk("aal2", "aal2"));
    entra("u-1", "sessao-A", "aal2");
    rerender(<Arvore />);
    await esperaDecisao("liberado");

    // Logout pelo Header: navigate("/auth"), sem reload.
    sai();
    rerender(<Arvore />);
    expect(lido()).toBe("liberado"); // sem sessao nao ha 2FA a exigir

    // Entra de novo SO COM A SENHA: sessao nova (session_id novo) em aal1.
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    entra("u-1", "sessao-B", "aal1");
    rerender(<Arvore />);
    expect(lido()).not.toBe("liberado");
    await esperaDecisao("exigir_segundo_fator");
  });

  // O revisor mediu que a mutacao "chave = user.id + aal, sem session_id"
  // passava por todos os testes: nos casos acima o `aal` muda junto (aal2 ->
  // aal1), e isso sozinho ja invalidava a chave. Este caso NAO mexe no aal —
  // ativou o 2FA, saiu e entrou de novo so com a senha: mesmo user.id, mesmo
  // aal1, sessao nova. Sem o `session_id` na chave, a sessao nova herda o
  // "liberado" da anterior e entra sem digitar codigo.
  it("ativou o 2FA e entrou de novo: sessao nova com o MESMO aal exige o codigo", async () => {
    entra("u-ativou", "sessao-A", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal1"));

    const { rerender } = render(<Arvore />);
    await esperaDecisao("liberado");

    // Ativou o TOTP no painel e saiu (logout e SPA, sem reload).
    sai();
    rerender(<Arvore />);

    // Entra de novo SO COM A SENHA: sessao nova, ainda aal1, agora com fator.
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue(comTotp("t1"));
    entra("u-ativou", "sessao-B", "aal1");
    rerender(<Arvore />);
    expect(lido()).not.toBe("liberado");
    await esperaDecisao("exigir_segundo_fator");
    expect(screen.getByTestId("portao").dataset.fator).toBe("t1");
  });

  it("troca de usuario na mesma aba: a decisao de A nao vale para B", async () => {
    entra("u-a", "sessao-A", "aal2");
    mocks.nivel.mockImplementation(() => nivelOk("aal2", "aal2"));

    const { rerender } = render(<Arvore />);
    await esperaDecisao("liberado");

    sai();
    rerender(<Arvore />);

    // B tem TOTP e entra em aal1.
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue(comTotp("t-b"));
    entra("u-b", "sessao-B", "aal1");
    rerender(<Arvore />);
    expect(lido()).not.toBe("liberado");
    await esperaDecisao("exigir_segundo_fator");
    expect(screen.getByTestId("portao").dataset.fator).toBe("t-b");
  });

  it("refresh do token (mesma sessao) nao reavalia o portao", async () => {
    entra("u-refresh", "sessao-A", "aal2", "token-1");
    mocks.nivel.mockImplementation(() => nivelOk("aal2", "aal2"));

    const { rerender } = render(<Arvore />);
    await esperaDecisao("liberado");
    expect(mocks.nivel).toHaveBeenCalledTimes(1);

    // Token novo, mesma linha de auth.sessions e mesmo aal.
    entra("u-refresh", "sessao-A", "aal2", "token-2");
    rerender(<Arvore />);
    expect(lido()).toBe("liberado");
    expect(mocks.nivel).toHaveBeenCalledTimes(1);
  });

  // Achado 2: com auth.mfa_factors vazio para todos os usuarios, o unico efeito
  // que o portao produzia era trancar quem NAO tem 2FA quando a rede oscilava.
  it("falha de rede em quem ja esta autenticado nao vira bloqueio", async () => {
    entra("u-rede", "sessao-A", "aal1");
    mocks.nivel.mockRejectedValue(new Error("network"));
    mocks.fatores.mockRejectedValue(new Error("network"));

    render(<Arvore />);
    await esperaDecisao("falha_transitoria");
    expect(lido()).not.toBe("indeterminado");
  });

  // Achado 3: getAuthenticatorAssuranceLevel eleva nextLevel por QUALQUER fator
  // verificado, mas so o balde `totp` tem UI de codigo. Olhar so `totp` fazia o
  // portao concluir "nao tem fator" e trancar a conta para sempre.
  it("fator verificado que nao e TOTP nao tranca a conta", async () => {
    entra("u-phone", "sessao-A", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue({
      data: {
        all: [fator("p1", "phone")],
        totp: [],
        phone: [fator("p1", "phone")],
      },
      error: null,
    });

    render(<Arvore />);
    await esperaDecisao("liberado");
    expect(lido()).not.toBe("indeterminado");
  });

  it("nivel afirma 2FA e a lista nao responde: bloqueia com nova tentativa, e a nova tentativa resolve", async () => {
    entra("u-bloqueio", "sessao-A", "aal1");
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValueOnce({
      data: null,
      error: { message: "falhou" },
    });

    render(<Arvore />);
    await esperaDecisao("indeterminado");

    mocks.fatores.mockResolvedValue(comTotp("t9"));
    await act(async () => {
      screen.getByTestId("portao").click();
    });
    await esperaDecisao("exigir_segundo_fator");
    expect(screen.getByTestId("portao").dataset.fator).toBe("t9");
  });

  it("sem sessao nao ha 2FA a exigir", () => {
    sai();
    render(<Arvore />);
    expect(lido()).toBe("liberado");
    expect(mocks.nivel).not.toHaveBeenCalled();
  });

  it("useMfaGate fora do provider falha em vez de liberar por omissao", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Sonda />)).toThrow(/MfaGateProvider/);
    erro.mockRestore();
  });
});

describe("useMfaGate — prazo da avaliacao", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // Rede pendurada nao pode virar spinner de tela cheia permanente para quem ja
  // esta autenticado: getSession() dentro de getAuthenticatorAssuranceLevel()
  // pode nao voltar (5s+ documentado em useAuth.tsx:15-24).
  it("consulta que nao responde vira falha transitoria, nao spinner eterno", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    entra("u-pendurado", "sessao-A", "aal1");
    mocks.nivel.mockImplementation(() => new Promise(() => {}));
    mocks.fatores.mockImplementation(() => new Promise(() => {}));

    render(<Arvore />);
    expect(lido()).toBe("carregando");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(lido()).toBe("falha_transitoria");
  });

  // Reprovado pelo revisor na rodada 2: o prazo de 4s virava fail-open GRUDADO
  // na sessao — uma janela de rede ruim no inicio da sessao fazia "nao consegui
  // confirmar o 2FA" virar "entra, e entra pelo resto da sessao, sem nunca mais
  // tentar". A duvida libera AGORA (o portao e de experiencia), mas nao e
  // veredito: a avaliacao seguinte que responder "exigir_segundo_fator" tem de
  // passar a valer e pedir o codigo.
  it("duvida por rede nao fica decidida: avaliacao posterior passa a valer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    entra("u-duvida", "sessao-A", "aal1");
    mocks.nivel.mockRejectedValue(new Error("network"));
    mocks.fatores.mockRejectedValue(new Error("network"));

    render(<Arvore />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    // Nao trancou e nao deixou spinner de tela cheia: a navegacao segue.
    expect(lido()).toBe("falha_transitoria");
    const naDuvida = mocks.nivel.mock.calls.length;

    // A rede volta e o servidor afirma que esta sessao precisa elevar.
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal2"));
    mocks.fatores.mockResolvedValue(comTotp("t1"));

    for (let i = 0; i < 10 && lido() !== "exigir_segundo_fator"; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    expect(mocks.nivel.mock.calls.length).toBeGreaterThan(naDuvida);
    expect(lido()).toBe("exigir_segundo_fator");
    expect(screen.getByTestId("portao").dataset.fator).toBe("t1");
  });

  const avanca = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });

  // REPARO 1: os testes acima passavam com `RECUO_MS = [0]`, que faz a rede
  // caida virar laco quente (medido: 60002 consultas em 60s simulados).
  it("rede caida: o recuo limita as consultas em 60s simulados", async () => {
    vi.useFakeTimers();
    entra("u-custo", "sessao-A", "aal1");
    mocks.nivel.mockRejectedValue(new Error("network"));
    mocks.fatores.mockRejectedValue(new Error("network"));

    render(<Arvore />);
    await avanca(60_000);

    // RECUO_MS = [1s, 3s, 8s, 20s, 60s] => consultas em 0, 1s, 4s, 12s, 32s.
    expect(mocks.nivel.mock.calls.length).toBeLessThanOrEqual(6);
    expect(mocks.nivel.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(lido()).toBe("falha_transitoria");
  });

  // REPARO 1, 2a mutacao verde: sem o `if (r.decisao !== "falha_transitoria")
  // return;` o retry nunca para — poll eterno em toda sessao autenticada.
  it("resposta conclusiva encerra o retry: a contagem para de crescer", async () => {
    vi.useFakeTimers();
    entra("u-para", "sessao-A", "aal1");
    mocks.nivel.mockRejectedValueOnce(new Error("network"));
    mocks.fatores.mockRejectedValueOnce(new Error("network"));
    mocks.nivel.mockImplementation(() => nivelOk("aal1", "aal1"));

    render(<Arvore />);
    await avanca(0);
    expect(lido()).toBe("falha_transitoria");

    // Primeiro recuo (1s): a rede responde e o veredito e conclusivo.
    await avanca(1_000);
    expect(lido()).toBe("liberado");
    const aposConclusiva = mocks.nivel.mock.calls.length;

    await avanca(300_000);
    expect(mocks.nivel.mock.calls).toHaveLength(aposConclusiva);
    expect(lido()).toBe("liberado");
  });
});
