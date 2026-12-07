import type { NormalizationConfig } from "@/components/transportadoras/NormalizationMapping";

/** Canal de integracao usado quando a transportadora nao tem API propria. */
export type NonApiChannel = "whatsapp" | "email" | "portal";

export const emptyForm = {
  razao_social: "",
  nome_fantasia: "",
  cnpj: "",
  contato_comercial: "",
  email_comercial: "",
  whatsapp_operacional: "",
  url_rastreamento: "",
  observacoes: "",
  // RB-092: transportadora nova nasce "a validar". A homologacao (checklist e
  // avaliador da Logistica) e feita no Singu V2 e chega aqui pela sincronizacao;
  // o banco recusa ligar por esta tela.
  homologada: false,
  // Os tres campos abaixo decidem negocio e nenhuma tela os gravava: ficavam no
  // valor de semente para sempre. `score_performance` e o desempenho usado na
  // recomendacao quando a transportadora ainda nao tem historico de entregas
  // (smart-carrier-selection/index.ts:193); `prazo_medio_dias` entra na nota de
  // prazo e no corte de SLA da mesma recomendacao (:201 e :211); `api_disponivel`
  // escolhe o canal da cotacao — API, WhatsApp ou e-mail
  // (src/pages/CotacaoMultiCanal.tsx:220). Texto vazio = deixar como o banco
  // decide (score 0, prazo nulo).
  score_performance: "",
  prazo_medio_dias: "",
  api_disponivel: false,
  credentials: { api_key: "", api_user: "", api_password: "", endpoint: "" },
  non_api_config: {
    type: "whatsapp" as "whatsapp" | "email" | "portal",
    template: "",
    recipient: "",
    portal_url: "",
    portal_user: "",
    normalization: {
      price_pattern: "",
      term_pattern: "",
      fallback_strategy: "ai_extraction",
      ai_prompt: "",
    } as NormalizationConfig,
  },
  coverage_details: { states: [] as string[], cities: [] as string[] },
};
export type FormState = typeof emptyForm;
