import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { toast } from "sonner";

const h = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  listFactors: vi.fn(),
  enroll: vi.fn(),
  challenge: vi.fn(),
  verify: vi.fn(),
  unenroll: vi.fn(),
  getAAL: vi.fn(),
  insert: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: h.user }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      mfa: {
        listFactors: h.listFactors,
        enroll: h.enroll,
        challenge: h.challenge,
        verify: h.verify,
        unenroll: h.unenroll,
        getAuthenticatorAssuranceLevel: h.getAAL,
      },
    },
    from: h.from,
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { useMFA } from "./useMFA";

beforeEach(() => {
  vi.clearAllMocks();
  h.user = { id: "user-1" };
  h.insert.mockResolvedValue({ error: null });
  h.from.mockReturnValue({ insert: h.insert });
  h.challenge.mockResolvedValue({ data: { id: "ch-1" }, error: null });
  h.verify.mockResolvedValue({ data: { access_token: "x" }, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useMFA - checkMFAStatus", () => {
  it("sem usuário devolve false e não consulta fatores", async () => {
    h.user = null;
    const { result } = renderHook(() => useMFA());
    let out: boolean | undefined;
    await act(async () => {
      out = await result.current.checkMFAStatus();
    });
    expect(out).toBe(false);
    expect(h.listFactors).not.toHaveBeenCalled();
  });

  it("guarda só os fatores TOTP verificados e marca como inscrito", async () => {
    const verified = { id: "f1", status: "verified", factor_type: "totp" };
    h.listFactors.mockResolvedValue({
      data: {
        totp: [
          verified,
          { id: "f2", status: "unverified", factor_type: "totp" },
        ],
      },
      error: null,
    });
    const { result } = renderHook(() => useMFA());

    let out: boolean | undefined;
    await act(async () => {
      out = await result.current.checkMFAStatus();
    });

    expect(out).toBe(true);
    expect(result.current.factors).toEqual([verified]);
    expect(result.current.isEnrolled).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it("sem fatores verificados fica não inscrito", async () => {
    h.listFactors.mockResolvedValue({
      data: { totp: [{ id: "f2", status: "unverified" }] },
      error: null,
    });
    const { result } = renderHook(() => useMFA());
    let out: boolean | undefined;
    await act(async () => {
      out = await result.current.checkMFAStatus();
    });
    expect(out).toBe(false);
    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.factors).toEqual([]);
  });

  it("erro do Supabase devolve false sem alterar o estado", async () => {
    h.listFactors.mockResolvedValue({ data: null, error: new Error("x") });
    const { result } = renderHook(() => useMFA());
    let out: boolean | undefined;
    await act(async () => {
      out = await result.current.checkMFAStatus();
    });
    expect(out).toBe(false);
    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  it("exceção na consulta devolve false e desliga o loading", async () => {
    h.listFactors.mockRejectedValue(new Error("rede"));
    const { result } = renderHook(() => useMFA());
    let out: boolean | undefined;
    await act(async () => {
      out = await result.current.checkMFAStatus();
    });
    expect(out).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });
});

describe("useMFA - startEnrollment", () => {
  it("inscreve TOTP com o nome informado e guarda os dados do QR", async () => {
    const data = {
      id: "f1",
      type: "totp",
      totp: { qr_code: "qr", secret: "s", uri: "u" },
    };
    h.enroll.mockResolvedValue({ data, error: null });
    const { result } = renderHook(() => useMFA());

    let out: unknown;
    await act(async () => {
      out = await result.current.startEnrollment("Meu celular");
    });

    expect(h.enroll).toHaveBeenCalledWith({
      factorType: "totp",
      friendlyName: "Meu celular",
    });
    expect(out).toEqual(data);
    expect(result.current.enrollmentData).toEqual(data);
    expect(result.current.isLoading).toBe(false);
  });

  it("usa 'Authenticator App' como nome padrão", async () => {
    h.enroll.mockResolvedValue({ data: { id: "f1" }, error: null });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await result.current.startEnrollment();
    });
    expect(h.enroll).toHaveBeenCalledWith({
      factorType: "totp",
      friendlyName: "Authenticator App",
    });
  });

  it("erro mostra toast, relança e não guarda dados", async () => {
    const err = new Error("falhou");
    h.enroll.mockResolvedValue({ data: null, error: err });
    const { result } = renderHook(() => useMFA());

    await act(async () => {
      await expect(result.current.startEnrollment()).rejects.toBe(err);
    });

    expect(toast.error).toHaveBeenCalledWith(
      "Erro ao iniciar configuração do 2FA",
    );
    expect(result.current.enrollmentData).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });
});

describe("useMFA - verifyEnrollment", () => {
  it("cria desafio, verifica o código, ativa o 2FA e registra o evento", async () => {
    const { result } = renderHook(() => useMFA());

    let out: unknown;
    await act(async () => {
      out = await result.current.verifyEnrollment("f1", "123456");
    });

    expect(h.challenge).toHaveBeenCalledWith({ factorId: "f1" });
    expect(h.verify).toHaveBeenCalledWith({
      factorId: "f1",
      challengeId: "ch-1",
      code: "123456",
    });
    expect(out).toEqual({ access_token: "x" });
    expect(result.current.isEnrolled).toBe(true);
    expect(result.current.enrollmentData).toBeNull();
    expect(toast.success).toHaveBeenCalledWith("2FA ativado com sucesso!");
    expect(h.from).toHaveBeenCalledWith("security_events");
    expect(h.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      event_type: "mfa_enabled",
      description: "2FA foi ativado para a conta",
      severity: "info",
    });
  });

  it("falha ao registrar o evento de segurança não impede a ativação", async () => {
    h.insert.mockRejectedValue(new Error("db fora"));
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await result.current.verifyEnrollment("f1", "123456");
    });
    expect(result.current.isEnrolled).toBe(true);
    expect(toast.success).toHaveBeenCalledWith("2FA ativado com sucesso!");
  });

  it("erro ao criar desafio mostra toast e relança", async () => {
    const err = new Error("desafio");
    h.challenge.mockResolvedValue({ data: null, error: err });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await expect(result.current.verifyEnrollment("f1", "1")).rejects.toBe(
        err,
      );
    });
    expect(toast.error).toHaveBeenCalledWith(
      "Erro ao criar desafio de verificação",
    );
    expect(h.verify).not.toHaveBeenCalled();
    expect(result.current.isEnrolled).toBe(false);
  });

  it("código inválido mostra toast, relança e não ativa", async () => {
    const err = new Error("invalid");
    h.verify.mockResolvedValue({ data: null, error: err });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await expect(result.current.verifyEnrollment("f1", "000")).rejects.toBe(
        err,
      );
    });
    expect(toast.error).toHaveBeenCalledWith(
      "Código inválido. Tente novamente.",
    );
    expect(result.current.isEnrolled).toBe(false);
    expect(h.insert).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });
});

describe("useMFA - verifyCode (login)", () => {
  it("verifica o código do desafio e devolve os dados", async () => {
    const { result } = renderHook(() => useMFA());
    let out: unknown;
    await act(async () => {
      out = await result.current.verifyCode("f1", "654321");
    });
    expect(h.verify).toHaveBeenCalledWith({
      factorId: "f1",
      challengeId: "ch-1",
      code: "654321",
    });
    expect(out).toEqual({ access_token: "x" });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("erro no desafio relança sem toast", async () => {
    const err = new Error("desafio");
    h.challenge.mockResolvedValue({ data: null, error: err });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await expect(result.current.verifyCode("f1", "1")).rejects.toBe(err);
    });
    expect(toast.error).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it("código inválido mostra toast 'Código inválido' e relança", async () => {
    const err = new Error("invalid");
    h.verify.mockResolvedValue({ data: null, error: err });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await expect(result.current.verifyCode("f1", "0")).rejects.toBe(err);
    });
    expect(toast.error).toHaveBeenCalledWith("Código inválido");
  });
});

describe("useMFA - disableMFA", () => {
  it("desinscreve o fator, limpa estado e registra o evento", async () => {
    h.unenroll.mockResolvedValue({ error: null });
    h.listFactors.mockResolvedValue({
      data: { totp: [{ id: "f1", status: "verified" }] },
      error: null,
    });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await result.current.checkMFAStatus();
    });
    expect(result.current.isEnrolled).toBe(true);

    await act(async () => {
      await result.current.disableMFA("f1");
    });

    expect(h.unenroll).toHaveBeenCalledWith({ factorId: "f1" });
    expect(result.current.isEnrolled).toBe(false);
    expect(result.current.factors).toEqual([]);
    expect(toast.success).toHaveBeenCalledWith("2FA desativado com sucesso");
    expect(h.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      event_type: "mfa_disabled",
      description: "2FA foi desativado para a conta",
      severity: "info",
    });
  });

  it("erro mostra toast, relança e mantém o 2FA ativo", async () => {
    const err = new Error("nao");
    h.unenroll.mockResolvedValue({ error: err });
    h.verify.mockResolvedValue({ data: {}, error: null });
    const { result } = renderHook(() => useMFA());
    await act(async () => {
      await result.current.verifyEnrollment("f1", "123456");
    });
    expect(result.current.isEnrolled).toBe(true);

    await act(async () => {
      await expect(result.current.disableMFA("f1")).rejects.toBe(err);
    });

    expect(toast.error).toHaveBeenCalledWith("Erro ao desativar 2FA");
    expect(result.current.isEnrolled).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });
});

describe("useMFA - usuário que chega depois do primeiro render", () => {
  it("verifyEnrollment e disableMFA gravam o user_id atual, não o do 1º render", async () => {
    h.user = null;
    h.unenroll.mockResolvedValue({ error: null });
    const { result, rerender } = renderHook(() => useMFA());
    h.user = { id: "user-2" };
    rerender();

    await act(async () => {
      await result.current.verifyEnrollment("f1", "123456");
    });
    await act(async () => {
      await result.current.disableMFA("f1");
    });

    expect(h.insert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-2", event_type: "mfa_enabled" }),
    );
    expect(h.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-2",
        event_type: "mfa_disabled",
      }),
    );
  });
});

describe("useMFA - getAssuranceLevel", () => {
  it("devolve o nível de garantia atual", async () => {
    const data = { currentLevel: "aal1", nextLevel: "aal2" };
    h.getAAL.mockResolvedValue({ data, error: null });
    const { result } = renderHook(() => useMFA());
    let out: unknown;
    await act(async () => {
      out = await result.current.getAssuranceLevel();
    });
    expect(out).toEqual(data);
  });

  it("devolve null quando há erro", async () => {
    h.getAAL.mockResolvedValue({ data: null, error: new Error("x") });
    const { result } = renderHook(() => useMFA());
    let out: unknown = "nao-chamou";
    await act(async () => {
      out = await result.current.getAssuranceLevel();
    });
    expect(out).toBeNull();
  });
});
