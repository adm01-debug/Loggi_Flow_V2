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
  homologada: true,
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
