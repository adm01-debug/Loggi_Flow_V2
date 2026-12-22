import * as React from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Coleta } from "./types";
import { lerFila } from "@/lib/filaPendencias";

/**
 * Ficha PWA-06: a fila sem conexão foi ligada em Ocorrências
 * (`Ocorrencias.tsx:338`) e deixada de fora da conferência de coleta — logo a
 * tela de doca, onde o celular costuma ficar sem rede, perdia quantidade, peso,
 * NF do fornecedor, anexo, divergência e responsável num toast de erro.
 */

const { updateMock, fromMock, toastMock, onStatusChangeMock } = vi.hoisted(
  () => ({
    updateMock: vi.fn(),
    fromMock: vi.fn(),
    toastMock: vi.fn(),
    onStatusChangeMock: vi.fn(),
  }),
);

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

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    profile: { full_name: "Maria Operadora" },
    user: { email: "maria@exemplo.com" },
  }),
}));

vi.mock("./NfAnexoUpload", () => ({
  NfAnexoUpload: ({ onUploaded }: { onUploaded: (url: string) => void }) => (
    <button type="button" onClick={() => onUploaded("https://exemplo/nf.pdf")}>
      anexar nf stub
    </button>
  ),
}));

// `AnimatePresence mode="wait"` nao troca de passo em jsdom, entao o formulario
// de conferencia nunca apareceria. Mesmo stub de PickupConferenceResponsavel.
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

function definirRede(online: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    value: online,
    configurable: true,
  });
}

const criaConsulta = () => {
  const consulta = {
    eq: () => consulta,
    then: (ok: (r: { error: null; count: number }) => unknown) =>
      Promise.resolve({ error: null, count: 1 }).then(ok),
  };
  return consulta;
};

async function conferir(coleta: Coleta = pickup, onSuccess = vi.fn()) {
  render(<PickupConference pickup={coleta} onSuccess={onSuccess} />);
  fireEvent.click(
    screen.getByRole("button", { name: /pular para entrada manual/i }),
  );
  fireEvent.change(screen.getByPlaceholderText("00"), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByPlaceholderText("0.00"), {
    target: { value: "10" },
  });
  fireEvent.change(screen.getByPlaceholderText("Número da nota"), {
    target: { value: "NF-9" },
  });
  fireEvent.click(screen.getByRole("button", { name: /anexar nf stub/i }));
  fireEvent.click(screen.getByRole("button", { name: /finalizar_confer/i }));
  return onSuccess;
}

describe("PickupConference sem conexão", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    fromMock.mockImplementation(() => ({
      update: (corpo: unknown, opts: unknown) => {
        updateMock(corpo, opts);
        return criaConsulta();
      },
    }));
  });

  afterEach(() => definirRede(true));

  it("guarda a conferência inteira no aparelho em vez de perder no erro", async () => {
    definirRede(false);
    await conferir();

    await waitFor(() => expect(lerFila()).toHaveLength(1));
    expect(updateMock).not.toHaveBeenCalled();

    const [operacao] = lerFila();
    expect(operacao.type).toBe("update");
    expect(operacao.entity).toBe("coletas");
    expect(operacao.data).toMatchObject({
      id: pickup.id,
      qtd_recebida: 4,
      peso_efetivo: 10,
      status: "conferencia_ok",
      responsavel_recebimento: "Maria Operadora",
      nf_fornecedor: "NF-9",
      nf_anexo_url: "https://exemplo/nf.pdf",
    });
  });

  it("leva a versão lida como guarda, para não gravar sobre manifesto alterado", async () => {
    definirRede(false);
    await conferir();

    await waitFor(() => expect(lerFila()).toHaveLength(1));
    expect(lerFila()[0].guarda).toEqual({ coluna: "version", valor: 3 });
  });

  it("linha sem versão entra sem guarda (coluna não existia na época)", async () => {
    definirRede(false);
    await conferir({ ...pickup, version: undefined });

    await waitFor(() => expect(lerFila()).toHaveLength(1));
    expect(lerFila()[0].guarda).toBeUndefined();
  });

  it("avisa que ficou no aparelho e devolve a tela ao dono do estado", async () => {
    definirRede(false);
    const onSuccess = vi.fn();
    await conferir(pickup, onSuccess);

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Conferência salva no aparelho" }),
    );
    // Regras de negócio rodam sobre mudança confirmada no banco.
    expect(onStatusChangeMock).not.toHaveBeenCalled();
  });

  it("com rede, segue gravando direto no banco (caminho normal intacto)", async () => {
    definirRede(true);
    await conferir();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(lerFila()).toEqual([]);
    expect(onStatusChangeMock).toHaveBeenCalledTimes(1);
  });
});
