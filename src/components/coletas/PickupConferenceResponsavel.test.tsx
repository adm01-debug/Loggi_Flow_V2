import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Coleta } from "./types";

// A conferência de recebimento gravava quantidade, peso, status e data, mas não
// quem recebeu: `coletas.responsavel_recebimento` existe (text, nullable) e não
// tinha nenhum escritor em src/ nem em supabase/functions/. Este teste prova que
// o nome do usuário logado entra no corpo do UPDATE.

const { updateMock, eqMock, fromMock, toastMock, onStatusChangeMock } =
  vi.hoisted(() => ({
    updateMock: vi.fn(),
    eqMock: vi.fn(),
    fromMock: vi.fn(),
    toastMock: vi.fn(),
    onStatusChangeMock: vi.fn(),
  }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("@/hooks/logistics/useRuleTriggers", () => ({
  useRuleTriggers: () => ({ onStatusChange: onStatusChangeMock }),
}));

vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playError: vi.fn(),
    playWhoosh: vi.fn(),
    playAction: vi.fn(),
  }),
}));

const { authMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => authMock(),
}));

// O anexo da NF e testado em NfAnexoUpload.test.tsx; aqui o stub so dispara o
// callback, para provar que a URL entra no corpo do UPDATE.
vi.mock("./NfAnexoUpload", () => ({
  NfAnexoUpload: ({ onUploaded }: { onUploaded: (url: string) => void }) => (
    <button type="button" onClick={() => onUploaded("https://exemplo/nf.pdf")}>
      anexar nf stub
    </button>
  ),
}));

// `AnimatePresence mode="wait"` nao troca de passo em jsdom (a animacao de saida
// nunca termina), entao o formulario de conferencia nunca aparece. Button e Input
// deste repo tambem usam motion.span/motion.path internamente, por isso o Proxy
// atende qualquer tag. O alvo do teste e o corpo do UPDATE, nao a animacao.
const PROPS_DE_ANIMACAO = new Set([
  "initial",
  "animate",
  "exit",
  "transition",
  "whileHover",
  "whileTap",
  "variants",
  "layout",
  "layoutId",
]);

vi.mock("framer-motion", () => {
  const passaDireto = (tag: string) => {
    const Componente = ({
      children,
      ...props
    }: Record<string, unknown> & { children?: React.ReactNode }) => {
      const limpas = Object.fromEntries(
        Object.entries(props).filter(([k]) => !PROPS_DE_ANIMACAO.has(k)),
      );
      return React.createElement(tag, limpas, children);
    };
    Componente.displayName = `motion.${tag}`;
    return Componente;
  };
  const passaProxy = new Proxy(
    {},
    { get: (_alvo, tag: string) => passaDireto(tag) },
  ) as Record<string, unknown>;
  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => children,
    motion: passaProxy,
    m: passaProxy,
  };
});

import { PickupConference } from "./PickupConference";

const pickup: Coleta = {
  id: "22222222-2222-2222-2222-222222222222",
  numero_coleta: "COL-77",
  fornecedor_id: "f1",
  endereco_coleta: "Rua da Conferência, 10",
  contato_coleta: null,
  tipo_coleta: "transportadora",
  transportadora_id: "t1",
  data_prevista_coleta: null,
  data_efetiva_coleta: null,
  qtd_volumes: 4,
  peso_estimado_kg: 10,
  codigo_rastreamento: null,
  status: "chegou_expedicao",
  observacoes: null,
  created_at: "2026-11-01T00:00:00.000Z",
  version: 3,
};

/** O UPDATE sempre casa: o alvo aqui é o corpo, não o travamento otimista. */
const criaConsulta = () => {
  const consulta = {
    eq: (coluna: string, valor: unknown) => {
      eqMock(coluna, valor);
      return consulta;
    },
    then: (ok: (r: { error: null; count: number }) => unknown) =>
      Promise.resolve({ error: null, count: 1 }).then(ok),
  };
  return consulta;
};

const corpoDoUpdate = () =>
  updateMock.mock.calls[0][0] as Record<string, unknown>;

async function conferir(nf?: string, anexar = false) {
  render(<PickupConference pickup={pickup} onSuccess={vi.fn()} />);
  fireEvent.click(
    screen.getByRole("button", { name: /pular para entrada manual/i }),
  );
  fireEvent.change(screen.getByPlaceholderText("00"), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByPlaceholderText("0.00"), {
    target: { value: "10" },
  });
  if (nf !== undefined) {
    fireEvent.change(screen.getByPlaceholderText("Número da nota"), {
      target: { value: nf },
    });
  }
  if (anexar) {
    fireEvent.click(screen.getByRole("button", { name: /anexar nf stub/i }));
  }
  fireEvent.click(screen.getByRole("button", { name: /finalizar_confer/i }));
  await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
}

const configuraMocks = () => {
  vi.clearAllMocks();
  fromMock.mockImplementation(() => ({
    update: (corpo: unknown, opts: unknown) => {
      updateMock(corpo, opts);
      return criaConsulta();
    },
  }));
  authMock.mockReturnValue({
    profile: { full_name: "Maria Operadora", email: "maria@exemplo.com" },
    user: { email: "maria@exemplo.com" },
  });
};

describe("PickupConference — responsável pelo recebimento", () => {
  beforeEach(configuraMocks);

  it("grava o nome do perfil de quem fechou a conferência", async () => {
    await conferir();
    expect(corpoDoUpdate()).toMatchObject({
      qtd_recebida: 4,
      peso_efetivo: 10,
      responsavel_recebimento: "Maria Operadora",
    });
  });

  it("sem nome no perfil, cai para o e-mail do usuário", async () => {
    authMock.mockReturnValue({
      profile: { full_name: null, email: "maria@exemplo.com" },
      user: { email: "maria@exemplo.com" },
    });
    await conferir();
    expect(corpoDoUpdate().responsavel_recebimento).toBe("maria@exemplo.com");
  });

  it("sem perfil e sem usuário, grava nulo em vez de string vazia", async () => {
    authMock.mockReturnValue({ profile: null, user: null });
    await conferir();
    expect(corpoDoUpdate().responsavel_recebimento).toBeNull();
  });
});

// `coletas.nf_fornecedor` (text, nullable) tambem existia sem nenhum escritor:
// a carga era recebida sem ligacao com a nota do fornecedor.
describe("PickupConference — NF do fornecedor", () => {
  beforeEach(configuraMocks);

  it("grava o número da nota digitado na conferência", async () => {
    await conferir(" 123456 ");
    expect(corpoDoUpdate().nf_fornecedor).toBe("123456");
  });

  it("campo em branco grava nulo, não string vazia", async () => {
    await conferir("   ");
    expect(corpoDoUpdate().nf_fornecedor).toBeNull();
  });

  it("sem tocar no campo, segue nulo (campo é opcional)", async () => {
    await conferir();
    expect(corpoDoUpdate().nf_fornecedor).toBeNull();
  });
});

// `coletas.nf_anexo_url` (text, nullable, migration 20251215123841) nao tinha
// nenhum escritor: o arquivo da nota ficava fora do sistema.
describe("PickupConference — anexo da NF", () => {
  beforeEach(configuraMocks);

  it("grava a URL do arquivo anexado", async () => {
    await conferir(undefined, true);
    expect(corpoDoUpdate().nf_anexo_url).toBe("https://exemplo/nf.pdf");
  });

  it("sem anexar, grava nulo (anexo é opcional)", async () => {
    await conferir();
    expect(corpoDoUpdate().nf_anexo_url).toBeNull();
  });
});
