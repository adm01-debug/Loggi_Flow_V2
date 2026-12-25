import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Coleta } from "./types";

// Etapa 087: a conferencia de recebimento tem dois passos e nao mostrava em qual
// deles o operador estava. Este teste prova que o progresso aparece e que o
// clique na primeira etapa volta para a leitura de etiquetas.

const { fromMock, toastMock, onStatusChangeMock, playActionMock } = vi.hoisted(
  () => ({
    fromMock: vi.fn(),
    toastMock: vi.fn(),
    onStatusChangeMock: vi.fn(),
    playActionMock: vi.fn(),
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
    playAction: playActionMock,
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    profile: { full_name: "Maria Operadora" },
    user: { email: "maria@exemplo.com" },
  }),
}));

vi.mock("./NfAnexoUpload", () => ({
  NfAnexoUpload: () => <div />,
}));

// Button e Input deste repo usam motion.span/motion.path internamente.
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
  endereco_coleta: "Rua da Conferencia, 10",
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

describe("PickupConference - etapas do fluxo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("abre na etapa 1 de 2 e avanca para a etapa 2", () => {
    render(<PickupConference pickup={pickup} onSuccess={vi.fn()} />);
    expect(screen.getByText("Etapa 1 de 2 · Ler etiquetas")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /pular para entrada manual/i }),
    );
    expect(screen.getByText("Etapa 2 de 2 · Volumes e peso")).toBeTruthy();
  });

  it("a etapa ja vista volta para a leitura de etiquetas", () => {
    render(<PickupConference pickup={pickup} onSuccess={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /pular para entrada manual/i }),
    );
    // O nome acessivel do passo passou a ser `Etapa N: <status>` na etapa 160
    // (o `aria-label` sozinho nao continha o numero visivel e o axe reprovava
    // `label-content-name-mismatch`). A busca por texto quebrada aqui protegia
    // o nome antigo, nao o comportamento: `Concluído` continua no nome.
    fireEvent.click(
      screen.getByRole("button", { name: /^Etapa \d+: Concluído$/ }),
    );
    expect(screen.getByText("Etapa 1 de 2 · Ler etiquetas")).toBeTruthy();
  });
});
